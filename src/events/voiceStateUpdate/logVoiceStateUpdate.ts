import { getGuildLanguage } from '../../i18n/guildLanguage';
import { logMessages } from '../../i18n/messages/logs';
import { VoiceState, Client, AuditLogEvent } from 'discord.js';
import { sendLog, moderatorField } from '../../utils/logHelpers';
import { getModerator } from '../../utils/auditLogHelpers';
import logger from '../../utils/logger';

/**
 * Zwraca odwołanie do kanału głosowego nadające się do wstawienia w treść logu.
 *
 * Wzmianka `<#id>` jest wygodna, bo klikalna, ale Discord rozwiązuje ją dopiero w momencie
 * WYŚWIETLANIA embeda - nie w momencie wysłania. Kanały tymczasowe (tempChannel.ts) są kasowane
 * zaraz po wyjściu ostatniej osoby, więc zanim log dotrze do odbiorcy, kanału już nie ma i
 * zamiast nazwy widać "nieznane".
 *
 * Nie da się przewidzieć, czy kanał przetrwa, ale cleanup usuwa go dokładnie wtedy, gdy zrobi
 * się pusty. Dlatego dla pustego kanału wstawiamy zapamiętaną nazwę (czytelną niezależnie od
 * tego, czy kanał zaraz zniknie), a dla kanału, w którym ktoś został, zostawiamy wzmiankę.
 */
function channelRef(state: VoiceState, unknownChannel: string): string {
  const channel = state.channel;
  if (!channel) return unknownChannel;
  // `?.` celowo: helper jest wołany w trakcie budowania treści logu, więc wyjątek tutaj
  // (np. przy niepełnym obiekcie kanału) zabiłby cały wpis. Brak danych o członkach → wzmianka.
  return channel.members?.size === 0 ? `**${channel.name}**` : `<#${channel.id}>`;
}

export default async function run(
  oldState: VoiceState,
  newState: VoiceState,
  client: Client
): Promise<void> {
  try {
    const member = newState.member || oldState.member;
    if (!member) return;
    const messages = logMessages[await getGuildLanguage(newState.guild.id)];

    const ctx = { userId: member.id, member };

    if (!oldState.channel && newState.channel) {
      await sendLog(client, newState.guild.id, 'voiceJoin', {
        title: null,
        description: messages.voiceJoined(member.id, newState.channelId ?? ''),
        authorName: member.user.tag,
        authorIcon: member.user.displayAvatarURL({ size: 64 }),
      }, ctx);
    }

    if (oldState.channel && !newState.channel) {
      const moderator = await getModerator(
        oldState.guild,
        AuditLogEvent.MemberDisconnect,
        member.id
      );

      if (moderator) {
        await sendLog(client, oldState.guild.id, 'voiceDisconnect', {
          title: null,
          description: messages.voiceDisconnected(member.id, channelRef(oldState, messages.unknownChannel)),
          fields: [moderatorField(moderator.id)],
          authorName: member.user.tag,
          authorIcon: member.user.displayAvatarURL({ size: 64 }),
        }, ctx);
      } else {
        await sendLog(client, oldState.guild.id, 'voiceLeave', {
          title: null,
          description: messages.voiceLeft(member.id, channelRef(oldState, messages.unknownChannel)),
          authorName: member.user.tag,
          authorIcon: member.user.displayAvatarURL({ size: 64 }),
        }, ctx);
      }
    }

    if (oldState.channel && newState.channel && oldState.channelId !== newState.channelId) {
      const moderator = await getModerator(
        newState.guild,
        AuditLogEvent.MemberMove,
        member.id
      );

      if (moderator) {
        await sendLog(client, newState.guild.id, 'voiceMemberMove', {
          title: null,
          description: messages.voiceMovedByModerator(member.id, channelRef(oldState, messages.unknownChannel), newState.channelId ?? ''),
          fields: [moderatorField(moderator.id)],
          authorName: member.user.tag,
          authorIcon: member.user.displayAvatarURL({ size: 64 }),
        }, ctx);
      } else {
        await sendLog(client, newState.guild.id, 'voiceMove', {
          title: null,
          description: messages.voiceMoved(member.id, channelRef(oldState, messages.unknownChannel), newState.channelId ?? ''),
          authorName: member.user.tag,
          authorIcon: member.user.displayAvatarURL({ size: 64 }),
        }, ctx);
      }
    }

    if (oldState.channel && newState.channel && oldState.channelId === newState.channelId) {
      const stateChanges: string[] = [];

      if (oldState.serverMute !== newState.serverMute) {
        stateChanges.push(newState.serverMute ? messages.serverMuted : messages.serverUnmuted);
      }
      if (oldState.serverDeaf !== newState.serverDeaf) {
        stateChanges.push(newState.serverDeaf ? messages.serverDeafened : messages.serverUndeafened);
      }
      if (oldState.selfMute !== newState.selfMute) {
        stateChanges.push(newState.selfMute ? messages.selfMuted : messages.selfUnmuted);
      }
      if (oldState.selfDeaf !== newState.selfDeaf) {
        stateChanges.push(newState.selfDeaf ? messages.selfDeafened : messages.selfUndeafened);
      }
      if (oldState.streaming !== newState.streaming) {
        stateChanges.push(newState.streaming ? messages.streamStarted : messages.streamStopped);
      }
      if (oldState.selfVideo !== newState.selfVideo) {
        stateChanges.push(newState.selfVideo ? messages.cameraEnabled : messages.cameraDisabled);
      }

      if (stateChanges.length > 0) {
        await sendLog(client, newState.guild.id, 'voiceStateChange', {
          title: null,
          description: messages.voiceStateChanged(member.id, newState.channelId ?? '', stateChanges.map(s => `• ${s}`).join('\n')),
          authorName: member.user.tag,
          authorIcon: member.user.displayAvatarURL({ size: 64 }),
        }, ctx);
      }
    }
  } catch (error) {
    logger.error(`[logVoiceStateUpdate] Error: ${error}`);
  }
}
