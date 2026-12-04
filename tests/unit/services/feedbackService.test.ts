jest.mock('../../../src/utils/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

const countDocuments = jest.fn();
const create = jest.fn();
jest.mock('../../../src/models/FeedbackThread', () => ({
  FEEDBACK_TEXT_MAX: 2000,
  FeedbackThreadModel: {
    countDocuments: (...a: unknown[]) => countDocuments(...a),
    create: (...a: unknown[]) => create(...a),
  },
}));

import { createFeedbackThread, FEEDBACK_DAILY_LIMIT, type NewFeedback } from '../../../src/services/feedbackService';

const input = (text: string): NewFeedback => ({
  userId: 'u1',
  username: 'tester',
  source: 'discord',
  category: 'bug',
  guildId: 'g1',
  lang: 'pl',
  text,
});

describe('feedbackService', () => {
  beforeEach(() => {
    countDocuments.mockReset().mockResolvedValue(0);
    create.mockReset().mockResolvedValue({ _id: 'thread1' });
  });

  it('creates a thread with the first user message', async () => {
    const result = await createFeedbackThread(input('  Wordle nie działa na kanale  '));
    expect(result).toEqual({ ok: true, data: { id: 'thread1' } });
    const doc = create.mock.calls[0][0];
    expect(doc.userId).toBe('u1');
    expect(doc.status).toBe('new');
    expect(doc.unreadForOwner).toBe(true);
    expect(doc.messages[0]).toMatchObject({ author: 'user', text: 'Wordle nie działa na kanale' });
  });

  it('rejects too short messages without touching the database', async () => {
    const result = await createFeedbackThread(input('hej'));
    expect(result.ok).toBe(false);
    expect(!result.ok && result.code).toBe('TOO_SHORT');
    expect(countDocuments).not.toHaveBeenCalled();
  });

  it('enforces the daily limit per user', async () => {
    countDocuments.mockResolvedValue(FEEDBACK_DAILY_LIMIT);
    const result = await createFeedbackThread(input('Kolejne zgłoszenie od tej osoby'));
    expect(!result.ok && result.code).toBe('RATE_LIMIT');
    expect(create).not.toHaveBeenCalled();
    expect(countDocuments.mock.calls[0][0].userId).toBe('u1');
  });

  it('returns INTERNAL_ERROR when the database fails', async () => {
    create.mockRejectedValue(new Error('db'));
    const result = await createFeedbackThread(input('Coś poszło nie tak w module'));
    expect(!result.ok && result.code).toBe('INTERNAL_ERROR');
  });
});
