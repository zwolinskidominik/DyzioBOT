import { ticketMessages } from '../i18n/messages/tickets';
import { DEFAULT_LANG, type Lang } from '../i18n';
import { TextChannel, Message, Collection } from 'discord.js';

const MAX_TRANSCRIPT_MESSAGES = 500;
const FETCH_BATCH_SIZE = 100;

/**
 * Fetch up to MAX_TRANSCRIPT_MESSAGES messages from a ticket channel (oldest
 * first) and render them into a plain-text transcript buffer.
 */
export async function buildTranscriptBuffer(channel: TextChannel, lang: Lang = DEFAULT_LANG): Promise<Buffer> {
  const messages = ticketMessages[lang];
  const collected: Message[] = [];
  let beforeId: string | undefined;

  while (collected.length < MAX_TRANSCRIPT_MESSAGES) {
    const batch: Collection<string, Message> = await channel.messages.fetch({
      limit: FETCH_BATCH_SIZE,
      ...(beforeId ? { before: beforeId } : {}),
    });
    if (batch.size === 0) break;

    collected.push(...batch.values());
    beforeId = batch.last()?.id;
    if (batch.size < FETCH_BATCH_SIZE) break;
  }

  collected.reverse(); // oldest → newest

  const lines = collected.map((message) => {
    const timestamp = message.createdAt.toISOString().replace('T', ' ').slice(0, 19);
    const author = message.author?.tag ?? message.author?.id ?? messages.unknownAuthor;
    const content =
      message.content ||
      (message.embeds.length ? '[embed]' : message.attachments.size ? messages.attachment : '');
    return `[${timestamp}] ${author}: ${content}`;
  });

  const header = [
    messages.transcriptHeader(channel.name, channel.id),
    messages.transcriptGenerated(new Date().toISOString()),
    messages.transcriptCount(collected.length, collected.length >= MAX_TRANSCRIPT_MESSAGES ? messages.transcriptLimit : ''),
    '='.repeat(60),
    '',
  ].join('\n');

  return Buffer.from(header + lines.join('\n'), 'utf-8');
}
