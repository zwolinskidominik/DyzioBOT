import { birthdayMessages } from '../../../i18n/messages/birthdays';
import { getGuildLanguage } from '../../../i18n/guildLanguage';
import type { Lang } from '../../../i18n';
import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  MessageFlags,
  ChatInputCommandInteraction,
} from 'discord.js';
import type { ICommandOptions } from '../../../interfaces/Command';
import { setBirthday, formatBirthdayConfirmation } from '../../../services/birthdayService';
import { getBotConfig } from '../../../config/bot';
import { COLORS } from '../../../config/constants/colors';
import { createBaseEmbed } from '../../../utils/embedHelpers';
import logger from '../../../utils/logger';

export const data = new SlashCommandBuilder()
  .setName('birthday-set-user')
  .setDescription('Set another user\'s birthday').setDescriptionLocalizations({ pl: 'Ustaw datę urodzin innego użytkownika' })
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .setDMPermission(false)
  .addUserOption((option) =>
    option
      .setName('user')
      .setDescription('User whose birthday you want to set.').setDescriptionLocalizations({ pl: 'Użytkownik, którego datę urodzin chcesz ustawić.' })
      .setRequired(true)
  )
  .addStringOption((option) =>
    option
      .setName('date')
      .setDescription('Birthday in DD-MM-YYYY or DD-MM format.').setDescriptionLocalizations({ pl: 'Data urodzin w formacie DD-MM-YYYY lub DD-MM.' })
      .setRequired(true)
  );

export const options = {
  userPermissions: [PermissionFlagsBits.Administrator],
  botPermissions: [PermissionFlagsBits.Administrator],
};

export async function run({ interaction }: ICommandOptions): Promise<void> {
  const errorEmbed = createBaseEmbed({ isError: true });
  const successEmbed = createBaseEmbed({ color: COLORS.BIRTHDAY });

  const dateString = interaction.options.getString('date', true);
  const userOption = interaction.options.getUser('user', true);
  const guildId = interaction.guild?.id;
  const lang = await getGuildLanguage(guildId);
  const messages = birthdayMessages[lang];
  const botId = interaction.client.application!.id;

  if (!dateString || !userOption) {
    await replyWithError(
      interaction,
      errorEmbed,
      messages.missingArguments
    );
    return;
  }

  if (!guildId) {
    return replyWithError(interaction, errorEmbed, messages.guildOnly);
  }

  const userId = userOption.id;

  if (userId === interaction.user.id) {
    await replyWithError(
      interaction,
      errorEmbed,
      messages.useRemember
    );
    return;
  }

  try {
    await interaction.deferReply();

    const result = await setBirthday({ guildId, userId, dateString, lang });

    if (!result.ok) {
      await replyWithError(interaction, errorEmbed, result.message);
      return;
    }

    const { date, yearSpecified } = result.data;
    const { emojis: { birthday: EMOJI } } = getBotConfig(botId);
    const birthdayMessage = formatBirthdayConfirmation(EMOJI, userId, date, yearSpecified, lang);

    await interaction.editReply({
      embeds: [successEmbed.setDescription(birthdayMessage)],
    });
  } catch (error) {
    await handleError(interaction, errorEmbed, userId, error, lang);
  }
}

async function replyWithError(
  interaction: ChatInputCommandInteraction,
  errorEmbed: EmbedBuilder,
  message: string
): Promise<void> {
  if (interaction.deferred) {
    await interaction.editReply({ embeds: [errorEmbed.setDescription(message)] });
    return;
  }

  await interaction.reply({
    embeds: [errorEmbed.setDescription(message)],
    flags: MessageFlags.Ephemeral,
  });
}

async function handleError(
  interaction: ChatInputCommandInteraction,
  errorEmbed: EmbedBuilder,
  userId: string,
  error: unknown,
  lang: Lang
): Promise<void> {
  const messages = birthdayMessages[lang];
  logger.error(`Błąd podczas zapisywania daty urodzin (userId=${userId}): ${error}`);
  await interaction.editReply({
    embeds: [errorEmbed.setDescription(messages.saveError)],
  });
}
