import { DEFAULT_LANG } from '../../i18n';
import { getGuildLanguage } from '../../i18n/guildLanguage';
import { moderationMessages } from '../../i18n/messages/moderation';
import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  GuildMember,
  Guild,
} from 'discord.js';
import type { ICommandOptions } from '../../interfaces/Command';
import {
  createModErrorEmbed,
  createModSuccessEmbed,
  getModFailMessage,
  parseDuration,
  formatHumanDuration,
} from '../../utils/moderationHelpers';
import { createBaseEmbed } from '../../utils/embedHelpers';
import { COLORS } from '../../config/constants/colors';
import { checkCommandAccess } from '../../services/moderationConfigService';
import { logModerationAction } from '../../services/moderationLogService';
import logger from '../../utils/logger';

export const data = new SlashCommandBuilder()
  .setName('mute')
  .setDescription('Mute a user for a set time').setDescriptionLocalizations({ pl: 'Wycisz użytkownika na określony czas' })
  .setDefaultMemberPermissions(PermissionFlagsBits.MuteMembers)
  .setDMPermission(false)
  .addUserOption((option) =>
    option
      .setName('user')
      .setDescription('User you want to mute.').setDescriptionLocalizations({ pl: 'Użytkownik, którego chcesz wyciszyć.' })
      .setRequired(true)
  )
  .addStringOption((option) =>
    option
      .setName('duration')
      .setDescription('Mute duration (e.g. 30min, 1h, 1d, 2h 30min).').setDescriptionLocalizations({ pl: 'Czas trwania wyciszenia (np. 30min, 1h, 1 dzień, 2h 30min).' })
      .setRequired(true)
  )
  .addStringOption((option) =>
    option.setName('reason').setDescription('Reason for the mute.').setDescriptionLocalizations({ pl: 'Powód wyciszenia.' }).setRequired(true)
  );

export const options = {
  // userPermissions celowo pominięte - dostęp sprawdzamy ręcznie przez checkCommandAccess()
  // (extraRoleIds z ModerationConfig ma prawo przepuścić moderatora bez natywnego uprawnienia).
  botPermissions: PermissionFlagsBits.MuteMembers,
  guildOnly: true,
};

export async function run({ interaction }: ICommandOptions): Promise<void> {
  const guild: Guild = interaction.guild!;
  const errorEmbed = createModErrorEmbed('', guild.name);
  let lang = DEFAULT_LANG;
  let messages = moderationMessages[lang];
  try {
    await interaction.deferReply();
    lang = await getGuildLanguage(interaction.guildId);
    messages = moderationMessages[lang];

    const access = await checkCommandAccess({
      guildId: guild.id,
      member: interaction.member as GuildMember,
      commandKey: 'mute',
      lang,
      requiredPermission: PermissionFlagsBits.MuteMembers,
    });
    if (!access.allowed) {
      await interaction.editReply({ embeds: [errorEmbed.setDescription(`**${access.reason}**`)] });
      return;
    }
    const { config } = access;

    const targetUser = interaction.options.getUser('user');
    if (!targetUser) {
      await interaction.editReply({
        embeds: [errorEmbed.setDescription(messages.userNotFound)],
      });
      return;
    }

    const duration = interaction.options.getString('duration');
    if (!duration) {
      await interaction.editReply({
        embeds: [errorEmbed.setDescription(messages.muteDurationRequired)],
      });
      return;
    }

    const reason = interaction.options.getString('reason');
    if (!reason) {
      await interaction.editReply({
        embeds: [errorEmbed.setDescription(messages.reasonRequiredBold)],
      });
      return;
    }

    let targetMember: GuildMember;
    try {
      targetMember = await guild.members.fetch(targetUser.id);
    } catch (error) {
      await interaction.editReply({
        embeds: [
          errorEmbed.setDescription(messages.muteMemberNotFound),
        ],
      });
      return;
    }

    const msDuration = parseDuration(duration);
    if (!msDuration) {
      await interaction.editReply({
        content: messages.invalidMuteDuration,
      });
      return;
    }

    if (!guild.members.me) {
      await interaction.editReply({
        embeds: [
          errorEmbed.setDescription(messages.botPermissionError),
        ],
      });
      return;
    }

    const failMessage = getModFailMessage(targetMember, interaction.member as GuildMember, guild.members.me, 'mute', lang);
    if (failMessage) {
      await interaction.editReply({
        embeds: [errorEmbed.setDescription(`**${failMessage}**`)],
      });
      return;
    }

    const prettyDuration = formatHumanDuration(msDuration);
    const prettyDurationFixed = prettyDuration.replace(/(\d+)\s?m(?![a-zA-Z])/, '$1 min');

    if (config.mute.dm) {
      try {
        await targetUser.send({
          embeds: [createBaseEmbed({
            title: messages.mutedDm,
            description:
              messages.dmServer(guild.name) +
              messages.dmDuration(prettyDurationFixed) +
              messages.dmReason(reason) +
              messages.dmModerator(interaction.user.id),
            color: COLORS.WARN,
          })],
        });
      } catch {
        logger.debug(`Nie można wysłać DM do ${targetUser.tag}`);
      }
    }

    const wasMuted = targetMember.isCommunicationDisabled();
    await targetMember.timeout(msDuration, reason);

    if (config.mute.log) {
      await logModerationAction({
        guildId: guild.id,
        kind: 'mute',
        targetId: targetUser.id,
        targetTag: targetUser.tag,
        moderatorId: interaction.user.id,
        moderatorTag: interaction.user.tag,
        reason,
        extra: prettyDurationFixed,
      });
    }

    let description = '';
    if (wasMuted) {
      description = messages.muteUpdated(String(targetMember), prettyDurationFixed);
    } else {
      description = messages.muteApplied(String(targetMember), prettyDurationFixed);
    }

    const successEmbed = createModSuccessEmbed(
      'mute',
      targetUser,
      interaction.user,
      interaction.guild!.iconURL(),
      interaction.guild!.name,
      reason,
      prettyDurationFixed,
      lang
    );

    successEmbed.setDescription(description);

    await interaction.editReply({ embeds: [successEmbed] });
  } catch (error) {
    logger.error(`Błąd podczas wyciszania użytkownika: ${error}`);
    await interaction.editReply({
      embeds: [
        errorEmbed.setDescription(
          messages.muteError
        ),
      ],
    });
  }
}
