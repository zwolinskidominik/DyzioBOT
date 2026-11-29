import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { Role, Client, AuditLogEvent } from 'discord.js';
import { sendLog, moderatorField, roleMention } from '../../utils/logHelpers';
import { getModerator } from '../../utils/auditLogHelpers';
import logger from '../../utils/logger';

export default async function run(
  oldRole: Role,
  newRole: Role,
  client: Client
): Promise<void> {
  try {
    const messages = logMessages[await getGuildLanguage(newRole.guild.id)];
    const moderator = await getModerator(newRole.guild, AuditLogEvent.RoleUpdate, newRole.id);
    const modFields = moderator ? [moderatorField(moderator.id)] : [];

    if (oldRole.name !== newRole.name) {
      await sendLog(client, newRole.guild.id, 'roleUpdate', {
        title: null,
        description: messages.roleRenamed(roleMention(newRole.id, newRole.guild.id)),
        fields: [
          { name: messages.oldName, value: oldRole.name, inline: true },
          { name: messages.newName, value: newRole.name, inline: true },
          ...modFields,
        ],
      });
    }

    if (oldRole.color !== newRole.color) {
      await sendLog(client, newRole.guild.id, 'roleUpdate', {
        title: null,
        description: messages.roleColorChanged(roleMention(newRole.id, newRole.guild.id)),
        fields: [
          { name: messages.oldColor, value: oldRole.hexColor, inline: true },
          { name: messages.newColor, value: newRole.hexColor, inline: true },
          ...modFields,
        ],
      });
    }

    if (oldRole.permissions.bitfield !== newRole.permissions.bitfield) {
      await sendLog(client, newRole.guild.id, 'roleUpdate', {
        title: null,
        description: messages.rolePermissionsChanged(roleMention(newRole.id, newRole.guild.id)),
        fields: modFields,
      });
    }

    if (oldRole.hoist !== newRole.hoist) {
      await sendLog(client, newRole.guild.id, 'roleUpdate', {
        title: null,
        description: messages.roleDisplayChanged(roleMention(newRole.id, newRole.guild.id), newRole.hoist ? messages.roleDisplayedSeparately : messages.roleNotDisplayedSeparately),
        fields: modFields,
      });
    }

    if (oldRole.mentionable !== newRole.mentionable) {
      await sendLog(client, newRole.guild.id, 'roleUpdate', {
        title: null,
        description: messages.roleMentionabilityChanged(roleMention(newRole.id, newRole.guild.id), newRole.mentionable ? messages.roleMentionable : messages.roleNotMentionable),
        fields: modFields,
      });
    }
  } catch (error) {
    logger.error(`[logRoleUpdate] Error: ${error}`);
  }
}
