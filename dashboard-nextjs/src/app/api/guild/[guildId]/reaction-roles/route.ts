import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth.config';
import { requireGuildAccess } from '@/lib/requireGuildAccess';
import mongoose from 'mongoose';
import { z } from 'zod';
import { parseJsonBody, snowflake } from '@/lib/apiValidation';
import { requireChannelsInGuild } from '@/lib/guildChannels';
import { DEFAULT_LANG, isLang } from '@/i18n/config';
import { reactionRoleEmbedMessages } from '@/i18n/messages/reactionRoles';
import GuildSettings from '@/models/GuildSettings';

const reactionRoleMappingSchema = new mongoose.Schema({
  emoji: { type: String, required: true },
  roleId: { type: String, required: true },
  description: { type: String },
}, { _id: false });

const reactionRoleSchema = new mongoose.Schema({
  guildId: { type: String, required: true },
  channelId: { type: String, required: true },
  messageId: { type: String, required: true },
  title: { type: String },
  embedColor: { type: String },
  reactions: { type: [reactionRoleMappingSchema], default: [] },
}, {
  collection: 'reactionroles'
});

if (mongoose.models.ReactionRole) {
  delete mongoose.models.ReactionRole;
}

const ReactionRole = mongoose.model('ReactionRole', reactionRoleSchema);

async function connectDB() {
  if (mongoose.connection.readyState >= 1) {
    return;
  }
  await mongoose.connect(process.env.MONGODB_URI!);
}

const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

const DEFAULT_EMBED_COLOR = '#5865F2';
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

function toEmbedColorInt(hex: unknown): number {
  const value = typeof hex === 'string' && HEX_COLOR_PATTERN.test(hex) ? hex : DEFAULT_EMBED_COLOR;
  return parseInt(value.slice(1), 16);
}

async function addReactionToMessage(
  channelId: string,
  messageId: string,
  emoji: string,
  retried = false,
): Promise<boolean> {
  let emojiEncoded: string;
  const customEmojiMatch = emoji.match(/<a?:([^:]+):(\d+)>/);
  if (customEmojiMatch) {
    emojiEncoded = `${customEmojiMatch[1]}:${customEmojiMatch[2]}`;
  } else {
    // Strip variation selector U+FE0F — Discord API expects the base codepoint
    const normalized = emoji.replace(/\uFE0F/g, '');
    emojiEncoded = encodeURIComponent(normalized || emoji);
  }

  const response = await fetch(
    `https://discord.com/api/v10/channels/${channelId}/messages/${messageId}/reactions/${emojiEncoded}/@me`,
    {
      method: 'PUT',
      headers: { 'Authorization': `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    }
  );

  if (response.status === 429 && !retried) {
    const data = await response.json().catch(() => ({}));
    const waitMs = Math.ceil((data.retry_after ?? 1) * 1000);
    await delay(waitMs);
    return addReactionToMessage(channelId, messageId, emoji, true);
  }

  if (!response.ok) {
    console.error(`Failed to add reaction ${emoji} (${response.status})`);
  }
  return response.ok;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ guildId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { guildId } = await params;
    const accessError = await requireGuildAccess(session, guildId);
    if (accessError) return accessError;

    await connectDB();

    const reactionRoles = await ReactionRole.find({ guildId }).sort({ _id: -1 });
    
    return NextResponse.json(reactionRoles.map(rr => rr.toObject()));
  } catch (error) {
    console.error('Error fetching reaction roles:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Panel ról: maks. 20 reakcji (limit reakcji na wiadomości Discorda), tytuł embeda maks. 256 znaków.
const reactionMapping = z.object({
  emoji: z.string().min(1).max(100),
  roleId: snowflake,
  description: z.string().max(100).nullish(),
});
type ReactionMapping = z.infer<typeof reactionMapping>;

async function buildPanelMessage(
  guildId: string,
  title: string | null | undefined,
  reactions: ReactionMapping[],
  embedColor: string | undefined,
) {
  const settings = await GuildSettings.findOne({ guildId })
    .select('language')
    .lean<{ language?: string }>();
  const language = settings?.language;
  const copy = reactionRoleEmbedMessages[isLang(language) ? language : DEFAULT_LANG];

  return {
    embeds: [{
      title: title || copy.title,
      description: reactions.map(({ emoji, roleId, description }) =>
        `${emoji} - <@&${roleId}>${description ? ` • ${description}` : ''}`
      ).join('\n'),
      color: toEmbedColorInt(embedColor),
      footer: { text: copy.footer },
    }],
    allowed_mentions: { parse: [] },
  };
}

const panelTitle = z.string().max(256).optional();
const createPanelBody = z.object({
  channelId: snowflake,
  title: panelTitle,
  reactions: z.array(reactionMapping).min(1).max(20),
  embedColor: z.string().max(7).optional(),
});
const updatePanelBody = z.object({
  messageId: snowflake,
  channelId: snowflake.optional(),
  title: panelTitle,
  reactions: z.array(reactionMapping).min(1).max(20).optional(),
  embedColor: z.string().max(7).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ guildId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { guildId } = await params;
    const accessError = await requireGuildAccess(session, guildId);
    if (accessError) return accessError;

    const body = await parseJsonBody(request, createPanelBody);
    if (!body.ok) return body.response;
    const { channelId, title, reactions, embedColor } = body.data;

    const channelError = await requireChannelsInGuild(guildId, [channelId]);
    if (channelError) return channelError;

    await connectDB();

    const message = await buildPanelMessage(guildId, title, reactions, embedColor);

    const messageResponse = await fetch(
      `https://discord.com/api/v10/channels/${channelId}/messages`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bot ${process.env.DISCORD_BOT_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(message),
      }
    );

    if (!messageResponse.ok) {
      const errorText = await messageResponse.text();
      console.error('Failed to send message to Discord:', messageResponse.status, errorText);
      return NextResponse.json({ error: 'Failed to send message to Discord' }, { status: 500 });
    }

    const messageData = await messageResponse.json();
    const messageId = messageData.id;

    for (const reaction of reactions) {
      await addReactionToMessage(channelId, messageId, reaction.emoji);
      await delay(300);
    }

    const reactionRole = await ReactionRole.create({
      guildId,
      channelId,
      messageId,
      title: title || undefined,
      embedColor: (typeof embedColor === 'string' && HEX_COLOR_PATTERN.test(embedColor)) ? embedColor : DEFAULT_EMBED_COLOR,
      reactions,
    });

    return NextResponse.json(reactionRole.toObject());
  } catch (error) {
    console.error('Error creating reaction role:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ guildId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { guildId } = await params;
    const accessError = await requireGuildAccess(session, guildId);
    if (accessError) return accessError;

    const body = await parseJsonBody(request, updatePanelBody);
    if (!body.ok) return body.response;
    const { messageId, channelId, title, reactions, embedColor } = body.data;

    const channelError = await requireChannelsInGuild(guildId, [channelId]);
    if (channelError) return channelError;

    await connectDB();

    const existing = await ReactionRole.findOne({ guildId, messageId });
    if (!existing) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const targetChannelId = channelId || existing.channelId;
    const finalTitle = title !== undefined ? title : existing.title;
    const finalReactions: ReactionMapping[] =
      reactions ??
      existing.reactions.map((r) => ({ emoji: r.emoji, roleId: r.roleId, ...(r.description ? { description: r.description } : {}) }));
    const finalEmbedColor = (typeof embedColor === 'string' && HEX_COLOR_PATTERN.test(embedColor))
      ? embedColor
      : existing.embedColor || DEFAULT_EMBED_COLOR;
    const message = await buildPanelMessage(guildId, finalTitle, finalReactions, finalEmbedColor);

    // Try to delete old Discord message (silent fail)
    await fetch(
      `https://discord.com/api/v10/channels/${existing.channelId}/messages/${messageId}`,
      {
        method: 'DELETE',
        headers: { 'Authorization': `Bot ${process.env.DISCORD_BOT_TOKEN}` },
      }
    ).catch(() => {});

    await delay(500);

    const messageResponse = await fetch(
      `https://discord.com/api/v10/channels/${targetChannelId}/messages`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bot ${process.env.DISCORD_BOT_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(message),
      }
    );

    if (!messageResponse.ok) {
      const errorText = await messageResponse.text();
      console.error('Failed to send new message:', messageResponse.status, errorText);
      return NextResponse.json({ error: 'Failed to send message to Discord' }, { status: 500 });
    }

    const messageData = await messageResponse.json();
    const newMessageId = messageData.id;

    for (const reaction of finalReactions) {
      await addReactionToMessage(targetChannelId, newMessageId, reaction.emoji);
      await delay(300);
    }

    existing.channelId = targetChannelId;
    existing.messageId = newMessageId;
    if (title !== undefined) existing.title = finalTitle || undefined;
    if (reactions) existing.set('reactions', reactions);
    existing.embedColor = finalEmbedColor;
    await existing.save();

    return NextResponse.json(existing.toObject());
  } catch (error) {
    console.error('Error updating reaction role:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ guildId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { guildId } = await params;
    const accessError = await requireGuildAccess(session, guildId);
    if (accessError) return accessError;

    const { searchParams } = new URL(request.url);
    const messageId = searchParams.get('messageId');

    if (!messageId) {
      return NextResponse.json({ error: 'Missing messageId' }, { status: 400 });
    }

    await connectDB();

    // Scope do guildId — bez tego dało się skasować panel innego serwera.
    const reactionRole = await ReactionRole.findOne({ messageId, guildId });

    if (reactionRole) {
      try {
        await fetch(
          `https://discord.com/api/v10/channels/${reactionRole.channelId}/messages/${messageId}`,
          {
            method: 'DELETE',
            headers: {
              'Authorization': `Bot ${process.env.DISCORD_BOT_TOKEN}`,
            },
          }
        );
      } catch (error) {
        console.warn('Failed to delete message from Discord:', error);
      }
    }

    await ReactionRole.deleteOne({ messageId, guildId });
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting reaction role:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
