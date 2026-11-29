import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { Invite, Client } from 'discord.js';
import { sendLog } from '../../utils/logHelpers';
import logger from '../../utils/logger';

export default async function run(invite: Invite, client: Client): Promise<void> {
  try {
    if (!invite.guild) return;
    const messages = logMessages[await getGuildLanguage(invite.guild.id)];

    const inviter = invite.inviter;

    const expiresAt = invite.expiresTimestamp
      ? `<t:${Math.floor(invite.expiresTimestamp / 1000)}:R>`
      : messages.never;

    await sendLog(client, invite.guild.id, 'inviteCreate', {
      title: null,
      description: messages.inviteCreated,
      fields: [
        {
          name: messages.inviteCode,
          value: invite.code,
          inline: true,
        },
        {
          name: messages.inviteChannel,
          value: invite.channel ? `<#${invite.channelId}>` : messages.unknownItalic,
          inline: true,
        },
        {
          name: messages.inviteExpires,
          value: expiresAt,
          inline: true,
        },
        {
          name: messages.maxUses,
          value: invite.maxUses ? `${invite.maxUses}` : messages.unlimited,
          inline: true,
        },
        ...(inviter ? [{ name: messages.inviter, value: `<@${inviter.id}>`, inline: true }] : []),
      ],
    }, { channelId: invite.channelId ?? undefined, userId: inviter?.id });
  } catch (error) {
    logger.error(`[logInviteCreate] Error: ${error}`);
  }
}
