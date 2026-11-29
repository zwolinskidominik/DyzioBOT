import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { ThreadChannel, Client, AuditLogEvent } from 'discord.js';
import { sendLog, moderatorField } from '../../utils/logHelpers';
import { getModerator } from '../../utils/auditLogHelpers';
import logger from '../../utils/logger';

export default async function run(thread: ThreadChannel, client: Client): Promise<void> {
  try {
    const messages = logMessages[await getGuildLanguage(thread.guild.id)];
    const moderator = await getModerator(thread.guild, AuditLogEvent.ThreadDelete, thread.id);

    await sendLog(client, thread.guild.id, 'threadDelete', {
      title: null,
      description: messages.threadDeleted(thread.name),
      fields: [
        {
          name: messages.parentChannel,
          value: `<#${thread.parentId}>`,
          inline: true,
        },
        ...(moderator ? [moderatorField(moderator.id)] : []),
      ],
    }, thread.parentId ? { channelId: thread.parentId } : undefined);
  } catch (error) {
    logger.error(`[logThreadDelete] Error: ${error}`);
  }
}
