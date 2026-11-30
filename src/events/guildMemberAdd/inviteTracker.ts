import { getGuildLanguage } from '../../i18n/guildLanguage';
import { inviteTrackerMessages } from '../../i18n/messages/inviteTracker';
import { GuildMember, Client, TextChannel, EmbedBuilder, AuditLogEvent, ColorResolvable, escapeMarkdown } from 'discord.js';
import { syncGuildInvites, recordConsumedInvite, getInviterTotalUses } from '../../services/inviteUsageService';
import { detectUsedInvite, fetchGuildVanity } from '../../cache/inviteCache';
import {
  getConfig,
  recordJoin,
  getInviterStats,
  buildInviteMessage,
  JOIN_SITUATIONS,
  JoinSituation,
  MessageContext,
  ResolvedMessage,
  resolveInviterUsername,
} from '../../services/inviteTrackerService';
import logger from '../../utils/logger';

/**
 * Detects which invite was used when a member joins (lub czy to dodanie bota / samo-zaproszenie /
 * vanity link / nieznane źródło) i wysyła odpowiedni szablon wiadomości do skonfigurowanego kanału.
 */
export default async function run(member: GuildMember, _client: Client): Promise<void> {
  try {
    const { guild } = member;
    if (!guild) return;

    const configResult = await getConfig(guild.id);
    if (!configResult.ok || !configResult.data.enabled) return;
    const config = configResult.data;

    if (member.user.bot) {
      await handleBotAdd(member, config.join.enabled, config.join.logChannelId, config.join.messages.botAdd, config.join.embed, config.join.embedColor);
      return;
    }

    // Detect which invite was used
    let inviterId: string | null = null;
    let inviteCode: string | null = null;

    try {
      const invites = await guild.invites.fetch();
      // Niestandardowy link (discord.gg/nazwa) nie jest zwracany przez invites.fetch() - jego
      // licznik użyć trzeba pobrać osobno, inaczej takie dołączenie nie zmienia żadnego licznika
      // i zawsze kończy się sytuacją „unknown".
      const vanity = await fetchGuildVanity(guild);
      const detected = await detectUsedInvite(guild.id, invites, vanity);
      if (detected) {
        inviterId = detected.inviterId;
        inviteCode = detected.code;
      }

      // Trwała historia liczników - po tym „ma X zaproszeń" nie spada, gdy link wygaśnie.
      await syncGuildInvites(guild.id, invites);
      if (detected?.consumedUses !== undefined) {
        await recordConsumedInvite(guild.id, detected.code, detected.inviterId, detected.consumedUses);
      }
    } catch (err) {
      logger.warn(`[InviteTracker] Nie można pobrać zaproszeń dla ${guild.name}: ${err}`);
    }

    // Record the join (zawsze, niezależnie od tego czy wiadomość zostanie wysłana - statystyki/leaderboard to osobna sprawa)
    const joinResult = await recordJoin({
      guildId: guild.id,
      joinedUserId: member.id,
      inviterId,
      inviteCode,
      accountCreatedAt: member.user.createdAt,
    });
    if (!joinResult.ok) return;

    if (!config.join.enabled || !config.join.logChannelId) return;
    const logChannel = guild.channels.cache.get(config.join.logChannelId) as TextChannel | undefined;
    if (!logChannel) return;

    const isVanity = inviteCode != null && guild.vanityURLCode != null && inviteCode === guild.vanityURLCode;
    const isSelfInvite = inviterId === member.id;
    const situationKey: JoinSituation = isVanity ? 'vanity' : isSelfInvite ? 'selfInvite' : inviterId ? 'normal' : 'unknown';
    const situation = JOIN_SITUATIONS[situationKey];
    const lang = await getGuildLanguage(guild.id);
    const messages = inviteTrackerMessages[lang];
    const variations = {
      normal: { title: messages.joinNormalTitle, body: messages.joinNormalBody },
      unknown: { title: messages.joinUnknownTitle, body: messages.joinUnknownBody },
      vanity: { title: messages.joinVanityTitle, body: messages.joinVanityBody },
      selfInvite: { title: messages.joinSelfTitle, body: messages.joinSelfBody },
    };

    let inviterName = messages.unknown;
    let inviteCountText = '0';

    if (isVanity) {
      inviterName = messages.vanity;
    } else if (inviterId) {
      inviterName = await resolveInviterUsername(member.client, inviterId, lang);

      // Suma użyć WSZYSTKICH zaproszeń tej osoby, jakie bot widział (także wygasłych/usuniętych/
      // zużytych) - obejmuje historię sprzed wdrożenia bota, bo liczniki pochodzą z Discorda.
      const usesResult = await getInviterTotalUses(guild.id, inviterId);
      if (usesResult.ok && usesResult.data !== null) {
        inviteCountText = `${usesResult.data}`;
      } else {
        // Bot nie zna żadnego zaproszenia tej osoby (np. błąd bazy) - liczba dołączeń z bazy Deezy.
        const statsResult = await getInviterStats(guild.id, inviterId);
        if (statsResult.ok) inviteCountText = `${statsResult.data.active}`;
      }
    }

    const ctx: MessageContext = {
      memberMention: `<@${member.id}>`,
      memberName: member.displayName,
      inviterName,
      inviteCount: inviteCountText,
      inviteCode: inviteCode ?? '-',
    };

    const template = config.join.messages[situationKey];
    const resolved = buildInviteMessage(template, situation, ctx, config.join.embed, config.join.embedColor, variations[situationKey]);
    await sendResolved(logChannel, resolved);
  } catch (error) {
    logger.error(`[InviteTracker] Błąd w guildMemberAdd: ${error}`);
  }
}

/** Bota dodano na serwer - próbujemy (best-effort) ustalić kto go dodał przez audit log. */
async function handleBotAdd(
  member: GuildMember,
  sectionEnabled: boolean,
  logChannelId: string | null,
  template: string,
  useEmbed: boolean,
  embedColor?: string,
): Promise<void> {
  if (!sectionEnabled || !logChannelId) return;
  const logChannel = member.guild.channels.cache.get(logChannelId) as TextChannel | undefined;
  if (!logChannel) return;

  const lang = await getGuildLanguage(member.guild.id);
  const messages = inviteTrackerMessages[lang];
  let inviterName = messages.unknown;
  try {
    const logs = await member.guild.fetchAuditLogs({ type: AuditLogEvent.BotAdd, limit: 5 });
    const entry = logs.entries.find((e) => e.target?.id === member.id);
    if (entry?.executor?.username) inviterName = escapeMarkdown(entry.executor.username);
  } catch {
    // brak uprawnień do audit logu - zostaw "nieznany"
  }

  const ctx: MessageContext = {
    memberMention: `<@${member.id}>`,
    memberName: member.user.username,
    inviterName,
    inviteCount: '0',
    inviteCode: '-',
  };

  const resolved = buildInviteMessage(template, JOIN_SITUATIONS.botAdd, ctx, useEmbed, embedColor, { title: messages.botAddedTitle, body: messages.botAddedBody });
  await sendResolved(logChannel, resolved);
}

async function sendResolved(channel: TextChannel, resolved: ResolvedMessage): Promise<void> {
  if (resolved.embed) {
    const embed = new EmbedBuilder()
      .setColor(resolved.embed.color as ColorResolvable)
      .setTitle(resolved.embed.title)
      .setDescription(resolved.text)
      .setTimestamp();
    await channel.send({ embeds: [embed] });
  } else {
    // Szablon ustawia admin: bez pingów (wzmianki nadal wyświetlą się jako nazwy).
    await channel.send({ content: resolved.text, allowedMentions: { parse: [] } });
  }
}
