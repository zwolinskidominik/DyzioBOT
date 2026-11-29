import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { GuildMember, AuditLogEvent, Client } from 'discord.js';
import { sendLog, moderatorField } from '../../utils/logHelpers';
import { getAuditLogEntry, getModerator, getReason } from '../../utils/auditLogHelpers';
import logger from '../../utils/logger';

export default async function run(member: GuildMember, client: Client): Promise<void> {
  try {
    const messages = logMessages[await getGuildLanguage(member.guild.id)];
    const kickEntry = await getAuditLogEntry(member.guild, AuditLogEvent.MemberKick, member.id);

    if (kickEntry) {
      const moderator = await getModerator(member.guild, AuditLogEvent.MemberKick, member.id);
      const reason = await getReason(member.guild, AuditLogEvent.MemberKick, member.id);

      await sendLog(client, member.guild.id, 'memberKick', {
        title: null,
        description: messages.memberKicked(member.id),
        fields: [
          ...(moderator ? [moderatorField(moderator.id)] : []),
          ...(reason ? [{ name: messages.reason, value: reason, inline: true }] : []),
        ],
        authorName: member.user.tag,
        authorIcon: member.user.displayAvatarURL({ size: 64 }),
        thumbnail: member.user.displayAvatarURL({ size: 256 }),
      });
    } else {
      await sendLog(client, member.guild.id, 'memberLeave', {
        title: null,
        description: messages.memberLeft(member.id),
        authorName: member.user.tag,
        authorIcon: member.user.displayAvatarURL({ size: 64 }),
        fields: [
          {
            name: messages.timeOnServer,
            value: member.joinedAt
              ? `<t:${Math.floor(member.joinedTimestamp! / 1000)}:R>`
              : messages.unknown,
            inline: true,
          },
          {
            name: messages.memberCount,
            value: `${member.guild.memberCount}`,
            inline: true,
          },
        ],
      });
    }
  } catch (error) {
    logger.error(`[logMemberRemove] Error: ${error}`);
  }
}
