import { wrappedMessages } from '../../i18n/messages/wrapped';
import { getGuildLanguage } from '../../i18n/guildLanguage';
import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  TextChannel,
} from 'discord.js';
import type { ICommandOptions } from '../../interfaces/Command';
import { createErrorEmbed } from '../../utils/embedHelpers';
import { collectWrappedData, renderWrappedCanvas, resolveWrappedTheme } from '../../services/serverWrappedService';
import { WrappedConfigModel } from '../../models/WrappedConfig';
import logger from '../../utils/logger';

export const data = new SlashCommandBuilder()
  .setName('wrapped-test')
  .setDescription('Generate a test Server Wrapped').setDescriptionLocalizations({ pl: 'Wygeneruj testowy Server Wrapped' })
  .addBooleanOption((option) =>
    option
      .setName('public')
      .setDescription('Send to the configured Wrapped channel instead of a preview only for you (default: no)').setDescriptionLocalizations({ pl: 'Wyślij na skonfigurowany kanał Wrapped zamiast tylko podglądu dla Ciebie (domyślnie: nie)' })
      .setRequired(false)
  )
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .setDMPermission(false);

export const options = {
  userPermissions: [PermissionFlagsBits.Administrator],
  botPermissions: [PermissionFlagsBits.Administrator],
  cooldown: 30,
  guildOnly: true,
  ownerOnly: true,
};

export async function run({ interaction }: ICommandOptions): Promise<void> {
  if (!interaction.guild) return;

  const guild = interaction.guild;
  const postPublicly = interaction.options.getBoolean('public') ?? false;

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const lang = await getGuildLanguage(interaction.guild?.id);
  const messages = wrappedMessages[lang];

  try {
    const wrappedConfigForTheme = await WrappedConfigModel.findOne({ guildId: guild.id }).lean();
    const wrappedData = await collectWrappedData(guild);
    const imageBuffer = await renderWrappedCanvas(wrappedData, resolveWrappedTheme(wrappedConfigForTheme?.colorTheme), lang);
    const attachment = new AttachmentBuilder(imageBuffer, { name: 'server-wrapped-test.png' });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId('wrapped:personal')
        .setLabel(messages.personalButton)
        .setStyle(ButtonStyle.Primary)
    );

    if (!postPublicly) {
      await interaction.editReply({
        content: messages.privatePreview,
        files: [attachment],
        components: [row],
      });
      logger.info(`[WRAPPED-TEST] Podgląd wygenerowany przez ${interaction.user.id} w guild=${guild.id}.`);
      return;
    }

    const wrappedConfig = await WrappedConfigModel.findOne({ guildId: guild.id }).lean();
    if (!wrappedConfig?.channelId) {
      await interaction.editReply({
        embeds: [
          createErrorEmbed(
            messages.channelRequired
          ),
        ],
      });
      return;
    }

    const channel = guild.channels.cache.get(wrappedConfig.channelId) as TextChannel | undefined;
    if (!channel?.send) {
      await interaction.editReply({
        embeds: [createErrorEmbed(messages.channelUnavailable)],
      });
      return;
    }

    await channel.send({
      content: messages.testAnnouncement(guild.name, String(interaction.user)),
      files: [attachment],
      components: [row],
    });

    await interaction.editReply({ content: messages.testSent(String(channel)) });
    logger.info(`[WRAPPED-TEST] Publiczny test wysłany przez ${interaction.user.id} na #${channel.name} (guild=${guild.id}).`);
  } catch (error) {
    logger.error(`[WRAPPED-TEST] Błąd wykonania komendy w guild=${guild.id}: ${error}`);
    await interaction.editReply({
      embeds: [createErrorEmbed(messages.testError)],
    });
  }
}
