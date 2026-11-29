import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { ThreadChannel, Client, AuditLogEvent } from 'discord.js';
import { sendLog, moderatorField } from '../../utils/logHelpers';
import { getModerator } from '../../utils/auditLogHelpers';
import logger from '../../utils/logger';

export default async function run(
  oldThread: ThreadChannel,
  newThread: ThreadChannel,
  client: Client
): Promise<void> {
  try {
    const messages = logMessages[await getGuildLanguage(newThread.guild.id)];
    const ctx = newThread.parentId ? { channelId: newThread.parentId } : undefined;

    const moderator = await getModerator(newThread.guild, AuditLogEvent.ThreadUpdate, newThread.id);
    const modFields = moderator ? [moderatorField(moderator.id)] : [];

    if (oldThread.name !== newThread.name) {
      await sendLog(client, newThread.guild.id, 'threadUpdate', {
        title: null,
        description: messages.threadRenamed(newThread.id),
        fields: [
          { name: messages.oldName, value: oldThread.name, inline: true },
          { name: messages.newName, value: newThread.name, inline: true },
          ...modFields,
        ],
      }, ctx);
    }

    if (oldThread.archived !== newThread.archived) {
      await sendLog(client, newThread.guild.id, 'threadUpdate', {
        title: null,
        description: newThread.archived
          ? messages.threadArchived(newThread.id)
          : messages.threadUnarchived(newThread.id),
        fields: modFields,
      }, ctx);
    }

    if (oldThread.locked !== newThread.locked) {
      await sendLog(client, newThread.guild.id, 'threadUpdate', {
        title: null,
        description: newThread.locked
          ? messages.threadLocked(newThread.id)
          : messages.threadUnlocked(newThread.id),
        fields: modFields,
      }, ctx);
    }
  } catch (error) {
    logger.error(`[logThreadUpdate] Error: ${error}`);
  }
}
