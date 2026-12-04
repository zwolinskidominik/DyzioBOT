/**
 * CommandHandler + Deezy HQ: czarna lista, przerwa techniczna i licznik użycia komend.
 */
jest.mock('fs', () => ({ readdirSync: jest.fn(), statSync: jest.fn() }));
jest.mock('../../../src/utils/logger', () => ({
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
  __esModule: true,
}));

const state = {
  maintenance: { enabled: false, message: '' },
  blockedUsers: new Set<string>(),
  blockedGuilds: new Set<string>(),
};
const recordCommandUsage = jest.fn();
jest.mock('../../../src/services/botControlService', () => ({
  getControlState: jest.fn(async () => state),
  isBlocked: (s: typeof state, userId: string, guildId: string | null) =>
    s.blockedUsers.has(userId) || (guildId !== null && s.blockedGuilds.has(guildId)),
  recordCommandUsage: (...a: unknown[]) => recordCommandUsage(...a),
}));
jest.mock('../../../src/i18n/guildLanguage', () => ({ getGuildLanguage: jest.fn(async () => 'en') }));

import { readdirSync, statSync } from 'fs';
import { CommandHandler } from '../../../src/handlers/CommandHandler';

function setup(run: jest.Mock) {
  (readdirSync as jest.Mock).mockImplementation((dir: string) => (dir.includes('commands') ? ['testcmd.ts'] : []));
  (statSync as jest.Mock).mockImplementation(() => ({ isDirectory: () => false }));
  jest.doMock(
    require('path').join(__dirname, '..', '..', '..', 'src', 'commands', 'testcmd.ts'),
    () => ({ data: { name: 'testcmd', toJSON: () => ({ name: 'testcmd', description: 'D' }) }, run }),
    { virtual: true }
  );
  const listeners: Record<string, ((...a: unknown[]) => unknown)[]> = {};
  const client = {
    on: (e: string, fn: (...a: unknown[]) => unknown) => (listeners[e] = [...(listeners[e] ?? []), fn]),
    once: (e: string, fn: (...a: unknown[]) => unknown) => (listeners[e] = [...(listeners[e] ?? []), fn]),
    emit: (e: string, ...a: unknown[]) => (listeners[e] ?? []).forEach((fn) => fn(...a)),
    application: { commands: { set: jest.fn(), fetch: jest.fn(async () => new Map()) } },
    guilds: { fetch: jest.fn() },
    user: { id: 'bot1' },
  };
  new CommandHandler(client as never);
  return client;
}

function interaction(userId = 'u1', guildId = 'g1') {
  return {
    isChatInputCommand: () => true,
    isContextMenuCommand: () => false,
    isAutocomplete: () => false,
    commandName: 'testcmd',
    user: { id: userId },
    guildId,
    guild: { id: guildId, members: { me: { permissions: { has: () => true } } } },
    member: { roles: { cache: new Map() } },
    memberPermissions: { has: () => true },
    reply: jest.fn().mockResolvedValue(undefined),
    followUp: jest.fn().mockResolvedValue(undefined),
    replied: false,
    deferred: false,
  };
}

const flush = () => new Promise((r) => setTimeout(r, 50));

beforeEach(() => {
  jest.clearAllMocks();
  state.maintenance = { enabled: false, message: '' };
  state.blockedUsers = new Set();
  state.blockedGuilds = new Set();
});

describe('CommandHandler - Deezy HQ control', () => {
  it('runs the command and counts its usage', async () => {
    const run = jest.fn();
    const client = setup(run);
    client.emit('interactionCreate', interaction());
    await flush();
    expect(run).toHaveBeenCalled();
    expect(recordCommandUsage).toHaveBeenCalledWith('testcmd');
  });

  it('refuses blacklisted users and guilds', async () => {
    const run = jest.fn();
    const client = setup(run);
    state.blockedGuilds = new Set(['g1']);
    const i = interaction();
    client.emit('interactionCreate', i);
    await flush();
    expect(run).not.toHaveBeenCalled();
    expect(i.reply).toHaveBeenCalledWith(expect.objectContaining({ content: "⛔ You can't use Deezy." }));
  });

  it('answers with the maintenance message without pinging anyone', async () => {
    const run = jest.fn();
    const client = setup(run);
    state.maintenance = { enabled: true, message: 'Back at 20:00 @everyone' };
    const i = interaction();
    client.emit('interactionCreate', i);
    await flush();
    expect(run).not.toHaveBeenCalled();
    expect(i.reply).toHaveBeenCalledWith(
      expect.objectContaining({ content: '🛠️ Back at 20:00 @everyone', allowedMentions: { parse: [] } })
    );
  });
});
