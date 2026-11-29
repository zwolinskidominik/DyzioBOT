import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { Role, Client, AuditLogEvent } from 'discord.js';
import { sendLog, moderatorField } from '../../utils/logHelpers';
import { getModerator } from '../../utils/auditLogHelpers';
import logger from '../../utils/logger';

export default async function run(role: Role, client: Client): Promise<void> {
  try {
    const messages = logMessages[await getGuildLanguage(role.guild.id)];
    const moderator = await getModerator(role.guild, AuditLogEvent.RoleDelete, role.id);

    await sendLog(client, role.guild.id, 'roleDelete', {
      title: null,
      description: messages.roleDeleted(role.name),
      fields: [
        {
          name: messages.color,
          value: role.hexColor,
          inline: true,
        },
        ...(moderator ? [moderatorField(moderator.id)] : []),
      ],
    });
  } catch (error) {
    logger.error(`[logRoleDelete] Error: ${error}`);
  }
}
