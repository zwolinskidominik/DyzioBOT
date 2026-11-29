import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { GuildMember, Client } from 'discord.js';
import { sendLog } from '../../utils/logHelpers';
import logger from '../../utils/logger';

export default async function run(member: GuildMember, client: Client): Promise<void> {
  try {
    const messages = logMessages[await getGuildLanguage(member.guild.id)];
    await sendLog(client, member.guild.id, 'memberJoin', {
      title: null,
      description: messages.memberJoined(member.id),
      authorName: member.user.tag,
      authorIcon: member.user.displayAvatarURL({ size: 64 }),
      fields: [
        {
          name: messages.accountCreated,
          value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`,
          inline: true,
        },
        {
          name: messages.memberCount,
          value: `${member.guild.memberCount}`,
          inline: true,
        },
      ],
    });
  } catch (error) {
    logger.error(`[logMemberJoin] Error: ${error}`);
  }
}
