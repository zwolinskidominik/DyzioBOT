jest.mock('../../../src/utils/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

const bulkWrite = jest.fn();
const updateMany = jest.fn();
const updateOne = jest.fn();
jest.mock('../../../src/models/BotGuild', () => ({
  BotGuildModel: {
    bulkWrite: (...a: unknown[]) => bulkWrite(...a),
    updateMany: (...a: unknown[]) => updateMany(...a),
    updateOne: (...a: unknown[]) => updateOne(...a),
  },
}));

import { markBotGuildLeft, snapshotOf, syncAllBotGuilds, upsertBotGuild } from '../../../src/services/botGuildService';

const guild = (id: string, name: string, memberCount: number) => ({
  id,
  name,
  icon: null,
  memberCount,
  ownerId: 'owner-' + id,
  joinedAt: new Date('2026-11-01T00:00:00Z'),
});

describe('botGuildService', () => {
  beforeEach(() => {
    bulkWrite.mockReset().mockResolvedValue({});
    updateMany.mockReset().mockResolvedValue({ modifiedCount: 1 });
    updateOne.mockReset().mockResolvedValue({});
  });

  it('syncs every cached guild in one bulk write and marks the rest as left', async () => {
    const cache = new Map([
      ['1', guild('1', 'A', 10)],
      ['2', guild('2', 'B', 20)],
    ]);
    const result = await syncAllBotGuilds({ guilds: { cache } } as never, new Date('2026-12-03T10:00:00Z'));
    expect(result).toEqual({ ok: true, data: { present: 2, left: 1 } });
    expect(bulkWrite).toHaveBeenCalledTimes(1);
    expect(bulkWrite.mock.calls[0][0]).toHaveLength(2);
    expect(bulkWrite.mock.calls[0][0][0].updateOne).toMatchObject({ filter: { guildId: '1' }, upsert: true });
    expect(updateMany.mock.calls[0][0]).toMatchObject({ present: true });
  });

  it('upserts a joined guild and marks a left one', async () => {
    await upsertBotGuild(snapshotOf(guild('3', 'C', 5) as never));
    expect(updateOne).toHaveBeenCalledWith(
      { guildId: '3' },
      { $set: expect.objectContaining({ name: 'C', memberCount: 5, present: true, leftAt: null }) },
      { upsert: true }
    );
    const now = new Date('2026-12-03T12:00:00Z');
    await markBotGuildLeft('3', now);
    expect(updateOne).toHaveBeenLastCalledWith({ guildId: '3' }, { $set: { present: false, leftAt: now } });
  });

  it('returns a failure instead of throwing when the database fails', async () => {
    bulkWrite.mockRejectedValue(new Error('db down'));
    const result = await syncAllBotGuilds({ guilds: { cache: new Map([['1', guild('1', 'A', 1)]]) } } as never);
    expect(result.ok).toBe(false);
  });
});
