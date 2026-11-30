import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth.config';
import { requireGuildAccess } from '@/lib/requireGuildAccess';
import mongoose from 'mongoose';
import { fetchTwitchUsers, MAX_TWITCH_USER_LOGINS, validateTwitchUser } from '@/lib/twitchApi';
import { getApiMessages } from '@/i18n/apiServer';
import { z } from 'zod';
import { parseJsonBody, snowflake } from '@/lib/apiValidation';

const twitchStreamerSchema = new mongoose.Schema({
  guildId: { type: String, required: true },
  twitchChannel: { type: String, required: true, lowercase: true, trim: true },
  userId: { type: String, required: true },
  isLive: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  // Dane transmisji z ostatniego sprawdzenia bota.
  title: { type: String },
  game: { type: String },
  viewerCount: { type: Number },
  liveSince: { type: Date },
  thumbnailUrl: { type: String },
  avatarUrl: { type: String },
}, {
  collection: 'twitchstreamers'
});

if (mongoose.models.TwitchStreamer) {
  delete mongoose.models.TwitchStreamer;
}

const TwitchStreamer = mongoose.model('TwitchStreamer', twitchStreamerSchema);

async function connectDB() {
  if (mongoose.connection.readyState >= 1) {
    return;
  }
  await mongoose.connect(process.env.MONGODB_URI!);
}

export async function GET(
  req: NextRequest,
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
    const streamers = await TwitchStreamer.find({ guildId, active: true }).lean();
    const withoutAvatars = streamers.filter((streamer) =>
      !streamer.avatarUrl && /^[a-z0-9_]{1,25}$/.test(streamer.twitchChannel),
    );
    if (withoutAvatars.length > 0) {
      try {
        const logins = withoutAvatars.slice(0, MAX_TWITCH_USER_LOGINS).map((streamer) => streamer.twitchChannel);
        const users = await fetchTwitchUsers(logins);
        const avatars = new Map(users.map((user) => [user.login, user.profile_image_url]));
        const updates = withoutAvatars.flatMap((streamer) => {
          const avatarUrl = avatars.get(streamer.twitchChannel);
          if (!avatarUrl) return [];
          const filter = {
            guildId,
            _id: streamer._id,
            twitchChannel: streamer.twitchChannel,
            avatarUrl: streamer.avatarUrl ?? null,
          };
          streamer.avatarUrl = avatarUrl;
          return [{ updateOne: { filter, update: { $set: { avatarUrl } } } }];
        });
        if (updates.length > 0) await TwitchStreamer.bulkWrite(updates);
      } catch (error) {
        console.error('Unable to backfill Twitch avatars:', error);
      }
    }

    return NextResponse.json(streamers);
  } catch (error) {
    console.error('Error fetching streamers:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Nazwa kanału Twitch (login, ewentualnie z wielkimi literami - normalizujemy niżej) i ID osoby z Discorda.
const twitchChannelName = z.string().trim().min(1).max(50);
const addStreamerBody = z.object({ twitchChannel: twitchChannelName, userId: snowflake });
const updateStreamerBody = z.object({
  // _id dokumentu Mongo (24 znaki hex) - trafia do filtra z mongoose.trusted(), więc tylko taki format.
  streamerId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  twitchChannel: twitchChannelName,
  userId: snowflake,
});

export async function POST(
  req: NextRequest,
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

    const body = await parseJsonBody(req, addStreamerBody);
    if (!body.ok) return body.response;
    const { twitchChannel, userId } = body.data;

    // Validate Twitch user exists before saving
    let avatarUrl: string | undefined;
    try {
      const twitchUser = await validateTwitchUser(twitchChannel);
      if (!twitchUser) {
        return NextResponse.json(
          { error: (await getApiMessages()).t.errors.twitchUserMissing(twitchChannel) },
          { status: 404 },
        );
      }
      avatarUrl = twitchUser.profile_image_url;
    } catch (err) {
      console.error('Twitch validation error:', err);
      // Graceful degradation: allow save if Twitch API is unavailable
    }

    await connectDB();

    const normalizedChannel = twitchChannel.toLowerCase().trim();
    // mongoose.trusted(): sanitizeFilter (instrumentation.ts) sanityzuje każdy
    // operator w ręcznie pisanym filtrze — bez tego rzuca CastError na $ne.
    const duplicateChannel = await TwitchStreamer.findOne({
      guildId,
      twitchChannel: normalizedChannel,
      userId: mongoose.trusted({ $ne: userId }),
    });
    if (duplicateChannel) {
      return NextResponse.json(
        { error: (await getApiMessages()).t.errors.twitchChannelListed(normalizedChannel) },
        { status: 409 },
      );
    }

    const existing = await TwitchStreamer.findOne({ guildId, userId });

    if (existing) {
      existing.twitchChannel = normalizedChannel;
      existing.active = true;
      if (avatarUrl) existing.avatarUrl = avatarUrl;
      await existing.save();
      return NextResponse.json(existing.toObject());
    }

    const streamer = await TwitchStreamer.create({
      guildId,
      twitchChannel: twitchChannel.toLowerCase().trim(),
      userId,
      isLive: false,
      active: true,
      avatarUrl,
    });

    return NextResponse.json(streamer.toObject());
  } catch (error) {
    console.error('Error creating streamer:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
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

    const body = await parseJsonBody(req, updateStreamerBody);
    if (!body.ok) return body.response;
    const { streamerId, twitchChannel, userId } = body.data;

    // Validate Twitch user exists before saving
    let avatarUrl: string | undefined;
    try {
      const twitchUser = await validateTwitchUser(twitchChannel);
      if (!twitchUser) {
        return NextResponse.json(
          { error: (await getApiMessages()).t.errors.twitchUserMissing(twitchChannel) },
          { status: 404 },
        );
      }
      avatarUrl = twitchUser.profile_image_url;
    } catch (err) {
      console.error('Twitch validation error:', err);
    }

    await connectDB();

    const normalizedChannel = twitchChannel.toLowerCase().trim();
    // mongoose.trusted(): sanitizeFilter (instrumentation.ts) sanityzuje każdy
    // operator w ręcznie pisanym filtrze — bez tego rzuca CastError na $ne.
    const duplicateChannel = await TwitchStreamer.findOne({
      guildId,
      twitchChannel: normalizedChannel,
      _id: mongoose.trusted({ $ne: streamerId }),
    });
    if (duplicateChannel) {
      return NextResponse.json(
        { error: (await getApiMessages()).t.errors.twitchChannelListed(normalizedChannel) },
        { status: 409 },
      );
    }

    const streamer = await TwitchStreamer.findOneAndUpdate(
      { _id: streamerId, guildId },
      {
        twitchChannel: normalizedChannel,
        userId,
        ...(avatarUrl ? { avatarUrl } : {}),
      },
      { returnDocument: 'after' }
    );

    if (!streamer) {
      return NextResponse.json({ error: 'Streamer not found' }, { status: 404 });
    }

    return NextResponse.json(streamer.toObject());
  } catch (error) {
    console.error('Error updating streamer:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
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

    const { searchParams } = new URL(req.url);
    const streamerId = searchParams.get('streamerId');

    if (!streamerId) {
      return NextResponse.json({ error: 'Missing streamerId' }, { status: 400 });
    }

    await connectDB();

    await TwitchStreamer.findOneAndDelete({ _id: streamerId, guildId });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting streamer:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
