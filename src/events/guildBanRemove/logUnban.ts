import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { GuildBan, AuditLogEvent, Client } from 'discord.js';
import { sendLog, moderatorField } from '../../utils/logHelpers';
import { getModerator } from '../../utils/auditLogHelpers';

export default async function run(ban: GuildBan, client: Client): Promise<void> {
  const messages = logMessages[await getGuildLanguage(ban.guild.id)];
  const { guild, user } = ban;

  const moderator = await getModerator(guild, AuditLogEvent.MemberBanRemove, user.id);

  await sendLog(client, guild.id, 'memberUnban', {
    title: null,
    description: messages.memberUnbanned(user.id),
    fields: moderator ? [moderatorField(moderator.id)] : [],
    authorName: user.tag,
    authorIcon: user.displayAvatarURL(),
    thumbnail: user.displayAvatarURL({ size: 256 }),
  });
}
