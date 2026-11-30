import { getGuildLanguage } from '../../i18n/guildLanguage';
import { greetingMessages } from '../../i18n/messages/greetings';
import { GuildMember } from 'discord.js';
import { GreetingsConfigurationModel } from '../../models/GreetingsConfiguration';
import {
  GREETING_DEFAULT_COLORS,
  buildGreetingMessage,
} from '../../utils/greetingMessageBuilder';
import logger from '../../utils/logger';

export default async function run(member: GuildMember): Promise<void> {
  try {
    const guild = member.guild;
    if (!guild) return;

    const config = await GreetingsConfigurationModel.findOne({ guildId: guild.id });
    const channelId = config?.goodbyeChannelId || config?.greetingsChannelId;
    if (!config || !config.enabled || !channelId || !config.goodbyeEnabled) return;

    const channel = guild.channels.cache.get(channelId);
    if (!channel || !('send' in channel)) return;

    const botMember = guild.members.cache.get(guild.client.user.id);
    if (!botMember) return;

    const permissions = channel.permissionsFor(botMember);
    const goodbyeUsesEmbed = (config.goodbyeMessageMode || 'embed') === 'embed';
    if (!permissions?.has('SendMessages') || (goodbyeUsesEmbed && !permissions.has('EmbedLinks'))) {
      logger.debug('Bot cannot send goodbye message in channel', { guildId: guild.id, channelId: channel.id });
      return;
    }

    const lang = await getGuildLanguage(guild.id);
    const messages = greetingMessages[lang];
    const goodbyeMessage = await buildGreetingMessage({
      member,
      config,
      moduleKey: 'goodbye',
      defaultMessage: messages.goodbyeMessage,
      lang,
      defaultTitle: messages.goodbyeTitle,
      defaultColor: GREETING_DEFAULT_COLORS.goodbye,
    });

    if (goodbyeMessage.payload.files && !permissions.has('AttachFiles')) {
      logger.debug('Bot cannot attach goodbye assets in channel', { guildId: guild.id, channelId: channel.id });
      return;
    }

    await channel.send(goodbyeMessage.payload);
  } catch (error) {
    logger.error('Failed to handle goodbye card', { userId: member?.user?.id, error });
  }
}
