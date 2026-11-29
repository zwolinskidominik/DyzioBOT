import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { DMChannel, GuildChannel, Client, ChannelType, AuditLogEvent } from 'discord.js';
import { sendLog, moderatorField } from '../../utils/logHelpers';
import { getModerator } from '../../utils/auditLogHelpers';
import logger from '../../utils/logger';

export default async function run(channel: DMChannel | GuildChannel, client: Client): Promise<void> {
  try {
    if (!('guild' in channel)) return;
    const messages = logMessages[await getGuildLanguage(channel.guild.id)];

    const moderator = await getModerator(channel.guild, AuditLogEvent.ChannelDelete, channel.id);

    const channelTypeNames: Partial<Record<ChannelType, string>> = {
      [ChannelType.GuildText]: messages.textChannel,
      [ChannelType.GuildVoice]: messages.voiceChannel,
      [ChannelType.GuildCategory]: messages.category,
      [ChannelType.GuildAnnouncement]: messages.announcementChannel,
      [ChannelType.AnnouncementThread]: messages.announcementThread,
      [ChannelType.PublicThread]: messages.publicThread,
      [ChannelType.PrivateThread]: messages.privateThread,
      [ChannelType.GuildStageVoice]: 'Stage',
      [ChannelType.GuildForum]: 'Forum',
      [ChannelType.GuildMedia]: 'Media',
    };

    await sendLog(client, channel.guild.id, 'channelDelete', {
      title: null,
      description: messages.channelDeleted(channel.name),
      fields: [
        {
          name: messages.type,
          value: channelTypeNames[channel.type] || messages.unknown,
          inline: true,
        },
        ...(moderator ? [moderatorField(moderator.id)] : []),
      ],
    }, { channelId: channel.id });
  } catch (error) {
    logger.error(`[logChannelDelete] Error: ${error}`);
  }
}
