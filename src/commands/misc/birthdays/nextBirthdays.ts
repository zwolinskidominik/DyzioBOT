import { birthdayMessages } from '../../../i18n/messages/birthdays';
import { getGuildLanguage } from '../../../i18n/guildLanguage';
import { intlLocale } from '../../../i18n';
import { SlashCommandBuilder, EmbedBuilder, User } from 'discord.js';
import type { ICommandOptions } from '../../../interfaces/Command';
import { getUpcomingBirthdays, getDaysForm } from '../../../services/birthdayService';
import { getBotConfig } from '../../../config/bot';
import { COLORS } from '../../../config/constants/colors';
import { createBaseEmbed } from '../../../utils/embedHelpers';
import logger from '../../../utils/logger';

export const data = new SlashCommandBuilder()
  .setName('birthdays-next')
  .setDescription('See whose birthdays are coming up in the server 🎈').setDescriptionLocalizations({ pl: 'Sprawdź, czyje urodziny zbliżają się na serwerze 🎈' })
  .setDMPermission(false);

export const options = {};

export async function run({ interaction }: ICommandOptions): Promise<void> {
  const errorEmbed: EmbedBuilder = createBaseEmbed({ isError: true });
  const successEmbed: EmbedBuilder = createBaseEmbed({ color: COLORS.BIRTHDAY });

  await interaction.deferReply();
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = birthdayMessages[lang];

  try {
    const guildId = interaction.guild?.id;
    const botId = interaction.client.application!.id;

    if (!guildId) {
      await interaction.editReply({
        embeds: [errorEmbed.setDescription(messages.guildOnly)],
      });
      return;
    }

    const result = await getUpcomingBirthdays({ guildId, limit: 10 });
    if (!result.ok) {
      await interaction.editReply({
        embeds: [errorEmbed.setDescription(result.message)],
      });
      return;
    }

    const entries = result.data;
    if (entries.length === 0) {
      await interaction.editReply({
        embeds: [
          successEmbed.setDescription(
            messages.noBirthdays
          ),
        ],
      });
      return;
    }

    // Resolve Discord users for display
    const displayItems: { user: User; nextBirthday: Date; age: number | null; daysUntil: number }[] = [];
    for (const entry of entries) {
      try {
        const user = await interaction.client.users.fetch(entry.userId).catch(() => null);
        if (!user) continue;
        displayItems.push({
          user,
          nextBirthday: entry.nextBirthday,
          age: entry.age,
          daysUntil: entry.daysUntil,
        });
      } catch (err) {
        logger.warn(`Nie udało się przetworzyć urodzin użytkownika userId=${entry.userId}: ${err}`);
      }
    }

    if (displayItems.length === 0) {
      await interaction.editReply({
        embeds: [
          successEmbed.setDescription(messages.noUpcomingBirthdays),
        ],
      });
      return;
    }

    const {
      emojis: { birthday: emoji },
    } = getBotConfig(botId);

    successEmbed
      .setTitle(messages.upcomingTitle(emoji))
      .setDescription(
        displayItems
          .map(({ user, nextBirthday, age, daysUntil }) => {
            const formattedDate = nextBirthday.toLocaleDateString(intlLocale(lang), {
              day: '2-digit',
              month: 'long',
              year: 'numeric',
            });
            const info = `${user}${age != null ? ` (${age})` : ''}`;
            if (daysUntil === 0) {
              return messages.todayEntry(formattedDate, emoji, info);
            }
            return `**${formattedDate}** (${daysUntil} ${getDaysForm(daysUntil, lang)})\n${info}`;
          })
          .join('\n\n')
      )
      .setFooter({
        text: messages.totalSaved(entries.length),
      });

    await interaction.editReply({ embeds: [successEmbed] });
  } catch (error) {
    logger.error(`Błąd podczas pobierania nadchodzących urodzin: ${error}`);
    await interaction.editReply({
      embeds: [
        errorEmbed.setDescription(messages.upcomingError),
      ],
    });
  }
}
