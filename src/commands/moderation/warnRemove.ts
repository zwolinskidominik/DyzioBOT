import type { Lang } from '../../i18n';
import { getGuildLanguage } from '../../i18n/guildLanguage';
import { moderationMessages } from '../../i18n/messages/moderation';
import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  User,
  GuildMember,
  EmbedBuilder,
} from 'discord.js';
import type { ICommandOptions } from '../../interfaces/Command';
import { createBaseEmbed, createErrorEmbed } from '../../utils/embedHelpers';
import { removeWarn } from '../../services/warnService';
import { checkCommandAccess } from '../../services/moderationConfigService';
import { markWarnLogUndone } from '../../services/moderationLogService';
import { sendLog, moderatorField } from '../../utils/logHelpers';
import logger from '../../utils/logger';

export const data = new SlashCommandBuilder()
  .setName('warn-remove')
  .setDescription('Remove one of a user\'s warnings').setDescriptionLocalizations({ pl: 'Usuń wybrane ostrzeżenie użytkownika' })
  .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
  .setDMPermission(false)
  .addUserOption((option) =>
    option
      .setName('user')
      .setDescription('User whose warning you want to remove.').setDescriptionLocalizations({ pl: 'Użytkownik, któremu chcesz usunąć ostrzeżenie.' })
      .setRequired(true)
  )
  .addIntegerOption((option) =>
    option
      .setName('warning_id')
      .setDescription('ID of the warning to remove.').setDescriptionLocalizations({ pl: 'Identyfikator ostrzeżenia do usunięcia.' })
      .setRequired(true)
  );

export const options = {
  // userPermissions celowo pominięte - dostęp sprawdzamy ręcznie przez checkCommandAccess()
  // (extraRoleIds z ModerationConfig ma prawo przepuścić moderatora bez natywnego uprawnienia).
  botPermissions: PermissionFlagsBits.ModerateMembers,
  guildOnly: true,
};

export async function run({ interaction }: ICommandOptions): Promise<void> {
  const targetUser: User | null = interaction.options.getUser('user', true);
  const targetUserId: string = targetUser.id;
  const warningId: number = interaction.options.getInteger('warning_id', true);
  const guildId: string = interaction.guild!.id;

  await interaction.deferReply();
  const lang = await getGuildLanguage(interaction.guildId);
  const messages = moderationMessages[lang];

  try {
    const access = await checkCommandAccess({
      guildId,
      member: interaction.member as GuildMember,
      commandKey: 'warnRemove',
      lang,
      requiredPermission: PermissionFlagsBits.ModerateMembers,
    });
    if (!access.allowed) {
      await interaction.editReply({ embeds: [createErrorEmbed(access.reason ?? messages.missingPermissions)] });
      return;
    }

    const result = await removeWarn({
      guildId: guildId,
      userId: targetUserId,
      warningIndex: warningId,
      lang,
    });

    if (!result.ok) {
      await interaction.editReply({
        embeds: [createErrorEmbed(result.message)],
      });
      return;
    }

    if (result.data.removedId) {
      await markWarnLogUndone(guildId, result.data.removedId);
    }

    const successEmbed = createSuccessEmbed(
      warningId,
      targetUserId,
      targetUser.displayAvatarURL(),
      interaction.guild!.name,
      lang
    );

    await interaction.editReply({ embeds: [successEmbed] });

    await sendLog(interaction.client, interaction.guild!.id, 'moderationCommand', {
      title: null,
      description: messages.removeWarningLog(targetUserId),
      fields: [
        { name: messages.warningIdLabel, value: String(warningId), inline: true },
        moderatorField(interaction.user.id),
      ],
      authorName: targetUser.tag,
      authorIcon: targetUser.displayAvatarURL({ size: 64 }),
    }, { userId: targetUserId });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.error(`Błąd podczas usuwania ostrzeżenia userId=${targetUserId}: ${errorMessage}`);

    const catchErrorEmbed = createErrorEmbed(
      messages.removeWarningError
    );
    
    await interaction.editReply({ embeds: [catchErrorEmbed] });
  }
}

function createSuccessEmbed(
  warningId: number,
  userId: string,
  avatarUrl: string | null,
  guildName: string,
  lang: Lang
): EmbedBuilder {
  const messages = moderationMessages[lang];
  const embed = createBaseEmbed({
    isError: false,
    description: messages.warningRemoved(warningId, userId),
    footerText: guildName,
  });
  
  if (avatarUrl) {
    embed.setAuthor({ name: messages.warningRemovedTitle, iconURL: avatarUrl });
  }
  
  return embed;
}
