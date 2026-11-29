import { intlLocale, type Lang } from '../../i18n';
import { getGuildLanguage } from '../../i18n/guildLanguage';
import { moderationMessages } from '../../i18n/messages/moderation';
import {
  SlashCommandBuilder,
  User,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  ChatInputCommandInteraction,
} from 'discord.js';
import type { ICommandOptions } from '../../interfaces/Command';
import { createBaseEmbed, createErrorEmbed } from '../../utils/embedHelpers';
import { getWarnings, GetWarningsData } from '../../services/warnService';
import { COLORS } from '../../config/constants/colors';
import logger from '../../utils/logger';

export const data = new SlashCommandBuilder()
  .setName('warnings')
  .setDescription('Check a user\'s warnings').setDescriptionLocalizations({ pl: 'Sprawdź ostrzeżenia użytkownika' })
  .setDMPermission(false)
  .addUserOption((option) =>
    option
      .setName('user')
      .setDescription('User whose warnings you want to check.').setDescriptionLocalizations({ pl: 'Użytkownik, którego liczba ostrzeżeń ma zostać sprawdzona.' })
      .setRequired(false)
  );

export const options = {
  guildOnly: true,
};

export async function run({ interaction }: ICommandOptions): Promise<void> {
  const targetUser: User = interaction.options.getUser('user') || interaction.user;
  const userId = targetUser.id;
  const guildId = interaction.guild!.id;

  const lang = await getGuildLanguage(guildId);
  const messages = moderationMessages[lang];

  if (!hasPermissionToCheckOthers(interaction, userId)) {
    await interaction.reply({
      embeds: [createErrorEmbed(messages.cannotCheckOthers)],
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const result = await getWarnings({ guildId, userId });

    if (!result.ok) {
      await interaction.editReply({ embeds: [createErrorEmbed(result.message)] });
      return;
    }

    const { warnings, count } = result.data;

    const embed = createWarningsEmbed(
      targetUser,
      count,
      warnings,
      interaction.user.tag,
      interaction.user.displayAvatarURL(),
      lang
    );
    await interaction.editReply({ embeds: [embed] });
  } catch (error) {
    logger.error(`Błąd /warnings: ${error}`);
    await interaction.editReply({
      embeds: [createErrorEmbed(messages.checkWarningsError)],
    });
  }
}

const WarnHelpers = {
  formatWarningList: (warnings: GetWarningsData['warnings'], lang: Lang): string => {
    const messages = moderationMessages[lang];
    return warnings
      .map(
        (warning, index) => {
          const moderator = warning.moderatorId 
            ? `<@${warning.moderatorId}>` 
            : warning.moderator || messages.unknownModerator;
          return messages.warningListEntry(warning.date.toLocaleString(lang === 'en' ? intlLocale(lang) : undefined), index + 1, moderator, warning.reason);
        }
      )
      .join('\n\n');
  },
};

function hasPermissionToCheckOthers(
  interaction: ChatInputCommandInteraction,
  targetUserId: string
): boolean {
  if (targetUserId === interaction.user.id) return true;
  if (!interaction.member || typeof interaction.member.permissions === 'string') return false;
  return interaction.member.permissions.has(PermissionFlagsBits.ModerateMembers);
}

function createWarningsEmbed(
  targetUser: User,
  warningCount: number,
  warnings: GetWarningsData['warnings'],
  userTag: string,
  avatarURL: string,
  lang: Lang
): EmbedBuilder {
  const messages = moderationMessages[lang];
  const embed = createBaseEmbed({
    color: COLORS.WARNINGS_LIST,
    title: messages.warningCount(targetUser.tag, warningCount),
    footerText: messages.requestedBy(userTag),
    footerIcon: avatarURL,
  });

  if (warnings && warnings.length > 0) {
    embed.setDescription(WarnHelpers.formatWarningList(warnings, lang));
  }

  return embed;
}
