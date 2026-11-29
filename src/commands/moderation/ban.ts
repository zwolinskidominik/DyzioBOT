import { DEFAULT_LANG } from '../../i18n';
import { getGuildLanguage } from '../../i18n/guildLanguage';
import { moderationMessages } from '../../i18n/messages/moderation';
import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  GuildMember,
  User,
  Guild,
} from 'discord.js';
import type { ICommandOptions } from '../../interfaces/Command';
import {
  createModErrorEmbed,
  createModSuccessEmbed,
  getModFailMessage,
} from '../../utils/moderationHelpers';
import { createBaseEmbed } from '../../utils/embedHelpers';
import { COLORS } from '../../config/constants/colors';
import { checkCommandAccess } from '../../services/moderationConfigService';
import { logModerationAction } from '../../services/moderationLogService';
import logger from '../../utils/logger';

export const data = new SlashCommandBuilder()
  .setName('ban')
  .setDescription('Ban a user from the server').setDescriptionLocalizations({ pl: 'Zbanuj użytkownika na serwerze' })
  .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
  .setDMPermission(false)
  .addUserOption((option) =>
    option
      .setName('user')
      .setDescription('User you want to ban.').setDescriptionLocalizations({ pl: 'Użytkownik, którego chcesz zbanować.' })
      .setRequired(true)
  )
  .addStringOption((option) =>
    option.setName('reason').setDescription('Reason for the ban.').setDescriptionLocalizations({ pl: 'Powód zbanowania.' }).setRequired(true)
  );

export const options = {
  // userPermissions celowo pominięte - dostęp sprawdzamy ręcznie przez checkCommandAccess()
  // (extraRoleIds z ModerationConfig ma prawo przepuścić moderatora bez natywnego uprawnienia).
  botPermissions: [PermissionFlagsBits.BanMembers],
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
      commandKey: 'ban',
      lang,
      requiredPermission: PermissionFlagsBits.BanMembers,
    });
    if (!access.allowed) {
      await interaction.editReply({ embeds: [errorEmbed.setDescription(`**${access.reason}**`)] });
      return;
    }
    const { config } = access;

    const targetUser: User = interaction.options.getUser('user', true);
    const targetUserId: string = targetUser.id;
    const reason: string = interaction.options.getString('reason', true);

    let targetMember: GuildMember;
    try {
      targetMember = await guild.members.fetch(targetUserId);
    } catch {
      await interaction.editReply({
        embeds: [errorEmbed.setDescription(messages.memberNotFound)],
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

    const failMessage = getModFailMessage(targetMember, interaction.member as GuildMember, guild.members.me, 'ban', lang);
    if (failMessage) {
      await interaction.editReply({
        embeds: [errorEmbed.setDescription(`**${failMessage}**`)],
      });
      return;
    }

    if (config.ban.dm) {
      // DM PRZED banem - po zbanowaniu użytkownik może nie dzielić z nami już żadnego
      // wspólnego serwera, co blokuje wysyłkę DM.
      try {
        await targetUser.send({
          embeds: [createBaseEmbed({
            title: messages.bannedDm,
            description:
              messages.dmServer(guild.name) +
              messages.dmReason(reason) +
              messages.dmModerator(interaction.user.id),
            color: COLORS.ERROR,
          })],
        });
      } catch {
        logger.debug(`Nie można wysłać DM do ${targetUser.tag}`);
      }
    }

    await targetMember.ban({
      reason,
      deleteMessageSeconds: 86_400,
    });

    if (config.ban.log) {
      await logModerationAction({
        guildId: guild.id,
        kind: 'ban',
        targetId: targetUserId,
        targetTag: targetUser.tag,
        moderatorId: interaction.user.id,
        moderatorTag: interaction.user.tag,
        reason,
      });
    }

    const successEmbed = createModSuccessEmbed(
      'ban',
      targetUser,
      interaction.user,
      interaction.guild!.iconURL(),
      interaction.guild!.name,
      reason,
      undefined,
      lang
    );

    await interaction.editReply({ embeds: [successEmbed] });
  } catch (error) {
    logger.error(`Wystąpił błąd podczas banowania użytkownika: ${error}`);
    await interaction.editReply({
      embeds: [errorEmbed.setDescription(messages.banError)],
    });
  }
}
