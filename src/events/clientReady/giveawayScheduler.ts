import { giveawayMessages } from '../../i18n/messages/giveaway';
import { getGuildLanguage } from '../../i18n/guildLanguage';
import { schedule } from 'node-cron';
import { CRON } from '../../config/constants/cron';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, Client, TextChannel } from 'discord.js';
import { finalizeExpiredGiveaways } from '../../services/giveawayService';
import { createBaseEmbed } from '../../utils/embedHelpers';
import { COLORS } from '../../config/constants/colors';
import { getBotConfig } from '../../config/bot';
import logger from '../../utils/logger';

export default async function run(client: Client): Promise<void> {
  schedule(
    CRON.GIVEAWAY_CHECK,
    async () => {
      try {
        const guildIds = [...client.guilds.cache.keys()];
        const result = await finalizeExpiredGiveaways(guildIds);
        if (!result.ok) return;

        for (const entry of result.data) {
          try {
            const guild = client.guilds.cache.get(entry.guildId);
            if (!guild) {
              logger.warn(
                `Nie znaleziono serwera o ID: ${entry.guildId} dla giveaway ${entry.giveawayId}`
              );
              continue;
            }

            const channel = guild.channels.cache.get(entry.channelId);
            if (!channel || !('messages' in channel)) {
              logger.warn(
                `Nie znaleziono kanału o ID: ${entry.channelId} lub nie jest to kanał tekstowy dla giveaway ${entry.giveawayId}`
              );
              continue;
            }

            const textChannel = channel as TextChannel;

            let giveawayMessage;
            try {
              giveawayMessage = await textChannel.messages.fetch(entry.messageId);
            } catch (error) {
              logger.error(
                `Nie można pobrać wiadomości giveaway ${entry.giveawayId} (messageId: ${entry.messageId}): ${error}`
              );
              continue;
            }

            const messages = giveawayMessages[await getGuildLanguage(guild.id)];
            const winnersText = entry.winnerIds.length
              ? entry.winnerIds.map((id) => `<@${id}>`).join(', ')
              : messages.noWinners;

            if (!entry.winnerIds.length && entry.participants.length > 0) {
              logger.warn(
                `Brak zwycięzców mimo uczestników (giveaway=${entry.giveawayId}) - uczest. w puli: ${entry.participants.length}`
              );
            }

            const participantsCount = entry.participants.length;
            const timestamp = getTimestamp(entry.endTime);

            const updatedEmbed = createBaseEmbed({
              description: messages.endedDescription(entry.prize, entry.description, timestamp, entry.hostId, participantsCount, winnersText),
              footerText: `Giveaway ID: ${entry.giveawayId}`,
              color: COLORS.GIVEAWAY_ENDED,
              image: entry.imageUrl,
            });

            try {
              const {
                emojis: {
                  giveaway: { list: listEmoji },
                },
              } = getBotConfig(client.user!.id);

              const participantsButton = new ButtonBuilder()
                .setCustomId(`giveaway_count_${entry.giveawayId}`)
                .setLabel(messages.participants(new Set(entry.participants).size))
                .setEmoji(listEmoji)
                .setStyle(ButtonStyle.Secondary);

              const endedRow = new ActionRowBuilder<ButtonBuilder>().addComponents(participantsButton);

              await giveawayMessage.edit({
                embeds: [updatedEmbed],
                components: [endedRow],
              });
            } catch (editError) {
              logger.error(
                `Błąd podczas edycji wiadomości giveaway ${entry.giveawayId}: ${editError}`
              );
            }

            const winnerContent = entry.winnerIds.length
              ? messages.congratulate(entry.winnerIds.map((id) => `<@${id}>`).join(', '), entry.prize)
              : messages.noEligibleWinner;

            // entry.prize to tekst wpisany przez admina - allow-list tylko realnych
            // zwycięzców, żeby "@everyone" wklejone w nazwę nagrody nie wywołało pingu.
            const winnerAllowedMentions = { parse: [] as const, users: entry.winnerIds };
            let sent = false;
            try {
              await giveawayMessage.reply({ content: winnerContent, allowedMentions: winnerAllowedMentions });
              sent = true;
            } catch (replyErr) {
              logger.warn(
                `Nie udało się wysłać reply (spróbuję channel.send) giveaway=${entry.giveawayId}: ${replyErr}`
              );
            }
            if (!sent) {
              try {
                await textChannel.send({
                  content: winnerContent,
                  reply: { messageReference: giveawayMessage.id },
                  allowedMentions: winnerAllowedMentions,
                });
              } catch (fallbackErr) {
                logger.error(
                  `Nie udało się wysłać wiadomości (reply ani channel.send) giveaway=${entry.giveawayId}: ${fallbackErr}`
                );
              }
            }
          } catch (error) {
            logger.error(`Błąd podczas kończenia giveaway ${entry.giveawayId}: ${error}`);
          }
        }
      } catch (error) {
        logger.error(`Błąd przy sprawdzaniu zakończonych giveawayów: ${error}`);
      }
    },
    {
      timezone: 'Europe/Warsaw',
    }
  );
}

function getTimestamp(date: Date): number {
  return Math.floor(date.getTime() / 1000);
}
