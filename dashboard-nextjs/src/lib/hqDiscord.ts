import { SUPPORT_CHANNELS } from "./hq";
import { OWNER_IDS } from "./owner";

/**
 * Wysyłka przez bota z Deezy HQ (REST Discorda z tokenem bota, który panel już ma). Treść wiadomości
 * jest tekstem bota na Discordzie, nie tekstem panelu - stąd polskie literały (wyjątek w apiPolishLiterals).
 * Każda wiadomość ma allowed_mentions bez parsowania: wklejony tekst nikogo nie spinguje.
 */

const API = "https://discord.com/api/v10";
const NO_MENTIONS = { parse: [] as string[] };

export interface DiscordEmbed {
  title?: string;
  description?: string;
  color?: number;
  url?: string;
  fields?: { name: string; value: string; inline?: boolean }[];
  footer?: { text: string };
  timestamp?: string;
}

export interface MessagePayload {
  content?: string;
  embeds?: DiscordEmbed[];
}

export type RestResult = { ok: true; id: string | null } | { ok: false; status: number };

async function botFetch(path: string, init: { method: string; body?: unknown }): Promise<Response> {
  return fetch(`${API}${path}`, {
    method: init.method,
    headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json" },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    cache: "no-store",
  });
}

export async function sendChannelMessage(channelId: string, payload: MessagePayload): Promise<RestResult> {
  try {
    const res = await botFetch(`/channels/${channelId}/messages`, {
      method: "POST",
      body: { ...payload, allowed_mentions: NO_MENTIONS },
    });
    if (!res.ok) return { ok: false, status: res.status };
    const json = (await res.json().catch(() => ({}))) as { id?: string };
    return { ok: true, id: json.id ?? null };
  } catch {
    return { ok: false, status: 0 };
  }
}

/** DM od bota. Discord odrzuca (403), gdy użytkownik ma zamknięte DM albo nie dzieli serwera z botem. */
export async function sendDirectMessage(userId: string, payload: MessagePayload): Promise<RestResult> {
  try {
    const channel = await botFetch("/users/@me/channels", { method: "POST", body: { recipient_id: userId } });
    if (!channel.ok) return { ok: false, status: channel.status };
    const { id } = (await channel.json()) as { id: string };
    return sendChannelMessage(id, payload);
  } catch {
    return { ok: false, status: 0 };
  }
}

/** Bot opuszcza serwer (czarna lista). 404 = już go tam nie ma, też sukces. */
export async function leaveGuild(guildId: string): Promise<boolean> {
  try {
    const res = await botFetch(`/users/@me/guilds/${guildId}`, { method: "DELETE" });
    return res.ok || res.status === 404;
  } catch {
    return false;
  }
}

const CATEGORY_LABEL: Record<string, string> = {
  bug: "🐛 Błąd",
  suggestion: "💡 Propozycja",
  question: "❓ Pytanie",
  abuse: "⚠️ Nadużycie",
  privacy: "🔒 Dane osobowe",
};

/** Powiadomienie zespołu na #staff-chat o nowym zgłoszeniu z widżetu. */
export function staffNotification(input: {
  threadId: string;
  category: string;
  userId: string;
  text: string;
  source: "web" | "discord";
  kind: "new" | "reply";
}): MessagePayload {
  return {
    embeds: [
      {
        title:
          input.kind === "reply"
            ? `💬 Nowa odpowiedź w zgłoszeniu (${CATEGORY_LABEL[input.category] ?? input.category})`
            : `📬 ${CATEGORY_LABEL[input.category] ?? input.category} (${input.source === "web" ? "widżet Pomoc" : "/feedback"})`,
        description: input.text.slice(0, 1500),
        url: `https://deezy.cc/admin/inbox?thread=${input.threadId}`,
        color: 0x5865f2,
        fields: [{ name: "Od", value: `<@${input.userId}>`, inline: true }],
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

/** Nowe zgłoszenie / odpowiedź użytkownika: #staff-chat + DM od bota do właścicieli. Nigdy nie rzuca. */
export async function notifyStaff(payload: MessagePayload): Promise<RestResult> {
  const [channel] = await Promise.all([
    sendChannelMessage(SUPPORT_CHANNELS.staff, payload),
    ...OWNER_IDS.map((ownerId) => sendDirectMessage(ownerId, payload)),
  ]);
  return channel;
}

/** Odpowiedź zespołu w DM, w języku zgłoszenia. */
export function replyDm(input: { lang: "pl" | "en"; text: string }): MessagePayload {
  const pl = input.lang === "pl";
  return {
    embeds: [
      {
        title: pl ? "💬 Odpowiedź zespołu Deezy" : "💬 Reply from the Deezy team",
        description: input.text,
        color: 0x5865f2,
        footer: {
          text: pl
            ? "Odpisz w widżecie Pomoc na deezy.cc albo użyj /feedback"
            : "Reply in the Help widget on deezy.cc or use /feedback",
        },
        timestamp: new Date().toISOString(),
      },
    ],
  };
}
