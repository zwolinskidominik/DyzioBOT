import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { Guild, Client, AuditLogEvent } from 'discord.js';
import { sendLog, moderatorField } from '../../utils/logHelpers';
import { getModerator } from '../../utils/auditLogHelpers';
import logger from '../../utils/logger';

export default async function run(
  oldGuild: Guild,
  newGuild: Guild,
  client: Client
): Promise<void> {
  try {
    const messages = logMessages[await getGuildLanguage(newGuild.id)];
    const moderator = await getModerator(newGuild, AuditLogEvent.GuildUpdate);
    const modFields = moderator ? [moderatorField(moderator.id)] : [];

    if (oldGuild.name !== newGuild.name) {
      await sendLog(client, newGuild.id, 'guildUpdate', {
        title: null,
        description: messages.guildRenamed,
        fields: [
          { name: messages.oldName, value: oldGuild.name, inline: true },
          { name: messages.newName, value: newGuild.name, inline: true },
          ...modFields,
        ],
      });
    }

    if (oldGuild.icon !== newGuild.icon) {
      await sendLog(client, newGuild.id, 'guildUpdate', {
        title: null,
        description: messages.guildIconChanged,
        fields: modFields,
        image: newGuild.iconURL({ size: 256 }) || undefined,
      });
    }

    if (oldGuild.banner !== newGuild.banner) {
      await sendLog(client, newGuild.id, 'guildUpdate', {
        title: null,
        description: messages.guildBannerChanged,
        fields: modFields,
        image: newGuild.bannerURL({ size: 512 }) || undefined,
      });
    }

    if (oldGuild.verificationLevel !== newGuild.verificationLevel) {
      const levels = [messages.none, messages.low, messages.medium, messages.high, messages.veryHigh];
      await sendLog(client, newGuild.id, 'guildUpdate', {
        title: null,
        description: messages.verificationChanged,
        fields: [
          { name: messages.oldLevel, value: levels[oldGuild.verificationLevel], inline: true },
          { name: messages.newLevel, value: levels[newGuild.verificationLevel], inline: true },
          ...modFields,
        ],
      });
    }

    if (oldGuild.systemChannelId !== newGuild.systemChannelId) {
      await sendLog(client, newGuild.id, 'guildUpdate', {
        title: null,
        description: messages.systemChannelChanged,
        fields: [
          { name: messages.oldChannel, value: oldGuild.systemChannelId ? `<#${oldGuild.systemChannelId}>` : messages.noneItalic, inline: true },
          { name: messages.newChannel, value: newGuild.systemChannelId ? `<#${newGuild.systemChannelId}>` : messages.noneItalic, inline: true },
          ...modFields,
        ],
      });
    }
  } catch (error) {
    logger.error(`[logGuildUpdate] Error: ${error}`);
  }
}
