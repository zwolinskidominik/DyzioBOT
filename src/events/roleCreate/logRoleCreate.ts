import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { Role, Client, AuditLogEvent } from 'discord.js';
import { sendLog, moderatorField } from '../../utils/logHelpers';
import { getModerator } from '../../utils/auditLogHelpers';
import logger from '../../utils/logger';

export default async function run(role: Role, client: Client): Promise<void> {
  try {
    const messages = logMessages[await getGuildLanguage(role.guild.id)];
    const moderator = await getModerator(role.guild, AuditLogEvent.RoleCreate, role.id);

    await sendLog(client, role.guild.id, 'roleCreate', {
      title: null,
      description: messages.roleCreated(role.id),
      fields: [
        {
          name: messages.name,
          value: role.name,
          inline: true,
        },
        {
          name: messages.color,
          value: role.hexColor,
          inline: true,
        },
        ...(moderator ? [moderatorField(moderator.id)] : []),
      ],
    });
  } catch (error) {
    logger.error(`[logRoleCreate] Error: ${error}`);
  }
}
