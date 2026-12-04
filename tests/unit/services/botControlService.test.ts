jest.mock('../../../src/utils/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

const settingsFindOne = jest.fn();
const blacklistFind = jest.fn();
const usageUpdateOne = jest.fn();
jest.mock('../../../src/models/BotControl', () => ({
  BotSettingsModel: { findOne: (...a: unknown[]) => ({ lean: () => settingsFindOne(...a) }) },
  BotBlacklistModel: { find: (...a: unknown[]) => ({ lean: () => blacklistFind(...a) }) },
  CommandUsageDailyModel: { updateOne: (...a: unknown[]) => usageUpdateOne(...a) },
}));

import {
  CONTROL_CACHE_MS,
  clearControlCache,
  controlDeps,
  getControlState,
  isBlocked,
  recordCommandUsage,
  usageDay,
} from '../../../src/services/botControlService';

describe('botControlService', () => {
  let now = 1_000_000;
  let ready = true;

  beforeEach(() => {
    clearControlCache();
    now = 1_000_000;
    ready = true;
    controlDeps.now = () => now;
    controlDeps.dbReady = () => ready;
    settingsFindOne.mockReset().mockResolvedValue({ maintenance: { enabled: true, message: 'Soon' } });
    blacklistFind.mockReset().mockResolvedValue([
      { type: 'user', targetId: 'u1' },
      { type: 'guild', targetId: 'g1' },
    ]);
    usageUpdateOne.mockReset().mockResolvedValue({});
  });

  it('loads maintenance and the blacklist', async () => {
    const state = await getControlState();
    expect(state.maintenance).toEqual({ enabled: true, message: 'Soon' });
    expect(isBlocked(state, 'u1', null)).toBe(true);
    expect(isBlocked(state, 'u2', 'g1')).toBe(true);
    expect(isBlocked(state, 'u2', 'g2')).toBe(false);
  });

  it('caches the state and reloads after CONTROL_CACHE_MS', async () => {
    await getControlState();
    await getControlState();
    expect(settingsFindOne).toHaveBeenCalledTimes(1);
    now += CONTROL_CACHE_MS + 1;
    await getControlState();
    expect(settingsFindOne).toHaveBeenCalledTimes(2);
  });

  it('fails open when the database is down or the query fails', async () => {
    ready = false;
    const offline = await getControlState();
    expect(offline.maintenance.enabled).toBe(false);
    expect(offline.blockedUsers.size).toBe(0);

    ready = true;
    settingsFindOne.mockRejectedValueOnce(new Error('boom'));
    const failed = await getControlState();
    expect(failed.maintenance.enabled).toBe(false);
  });

  it('counts command usage per UTC day', () => {
    const date = new Date('2026-12-04T23:30:00Z');
    expect(usageDay(date)).toBe('2026-12-04');
    recordCommandUsage('ping', date);
    expect(usageUpdateOne).toHaveBeenCalledWith(
      { day: '2026-12-04', command: 'ping' },
      { $inc: { count: 1 } },
      { upsert: true }
    );
  });

  it('does not count usage without a database connection', () => {
    ready = false;
    recordCommandUsage('ping');
    expect(usageUpdateOne).not.toHaveBeenCalled();
  });
});
