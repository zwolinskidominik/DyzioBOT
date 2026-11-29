import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { ThreadChannel, Client, AuditLogEvent } from 'discord.js';
import { sendLog, moderatorField } from '../../utils/logHelpers';
import { getModerator } from '../../utils/auditLogHelpers';
import logger from '../../utils/logger';

export default async function run(thread: ThreadChannel, _newlyCreated: boolean, client: Client): Promise<void> {
  try {
    if (!thread.guild) {
      logger.warn('[logThreadCreate] Thread guild is undefined');
      return;
    }

    const moderator = await getModerator(thread.guild, AuditLogEvent.ThreadCreate, thread.id);
    const messages = logMessages[await getGuildLanguage(thread.guild.id)];

    await sendLog(client, thread.guild.id, 'threadCreate', {
      title: null,
      description: messages.threadCreated(thread.id),
      fields: [
        {
          name: messages.name,
          value: thread.name,
          inline: true,
        },
        {
          name: messages.parentChannel,
          value: `<#${thread.parentId}>`,
          inline: true,
        },
        ...(moderator ? [moderatorField(moderator.id)] : []),
      ],
    }, thread.parentId ? { channelId: thread.parentId } : undefined);
  } catch (error) {
    logger.error(`[logThreadCreate] Error: ${error}`);
  }
}
