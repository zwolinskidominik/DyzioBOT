jest.mock('../../../src/utils/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));
const createFeedbackThread = jest.fn();
jest.mock('../../../src/services/feedbackService', () => ({
  FEEDBACK_MIN_LENGTH: 10,
  createFeedbackThread: (...a: unknown[]) => createFeedbackThread(...a),
}));
jest.mock('../../../src/i18n/guildLanguage', () => ({ getGuildLanguage: jest.fn(async () => 'pl') }));

import { run } from '../../../src/commands/misc/feedback';

function setup(text = 'Wordle nie działa na kanale') {
  const submit = { fields: { getTextInputValue: () => text }, reply: jest.fn().mockResolvedValue(undefined) };
  const send = jest.fn().mockResolvedValue(undefined);
  const interaction = {
    id: 'i1',
    guildId: 'g1',
    guild: { id: 'g1', name: 'Test' },
    user: { id: 'u1', username: 'tester' },
    options: { getString: () => 'bug' },
    showModal: jest.fn().mockResolvedValue(undefined),
    awaitModalSubmit: jest.fn().mockResolvedValue(submit),
  };
  const dm = jest.fn().mockResolvedValue(undefined);
  const client = {
    channels: { fetch: jest.fn().mockResolvedValue({ isSendable: () => true, send }) },
    users: { fetch: jest.fn().mockResolvedValue({ send: dm }) },
  };
  return { interaction, client, submit, send, dm };
}

describe('/feedback', () => {
  beforeEach(() => createFeedbackThread.mockReset());

  it('creates a thread from the modal and notifies the team without pings', async () => {
    createFeedbackThread.mockResolvedValue({ ok: true, data: { id: 't1' } });
    const { interaction, client, submit, send, dm } = setup();
    await run({ interaction, client } as never);
    expect(dm).toHaveBeenCalledWith(expect.objectContaining({ allowedMentions: { parse: [] } }));
    expect(createFeedbackThread).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1', category: 'bug', source: 'discord', guildId: 'g1', lang: 'pl' })
    );
    expect(submit.reply).toHaveBeenCalledWith(expect.objectContaining({ content: expect.stringContaining('Dzięki') }));
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ allowedMentions: { parse: [] } }));
  });

  it('shows the rate limit message and skips the notification', async () => {
    createFeedbackThread.mockResolvedValue({ ok: false, code: 'RATE_LIMIT', message: 'x' });
    const { interaction, client, submit, send } = setup();
    await run({ interaction, client } as never);
    expect(submit.reply).toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('does nothing when the modal times out', async () => {
    const { interaction, client } = setup();
    interaction.awaitModalSubmit.mockRejectedValue(new Error('timeout'));
    await run({ interaction, client } as never);
    expect(createFeedbackThread).not.toHaveBeenCalled();
  });
});
