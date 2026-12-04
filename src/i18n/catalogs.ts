import type { Messages } from './index';
import { commonMessages } from './messages/common';
import { helpMessages } from './messages/help';
import { sayMessages } from './messages/say';
import { moderationMessages } from './messages/moderation';
import { logMessages } from './messages/logs';
import { birthdayMessages } from './messages/birthdays';
import { greetingMessages } from './messages/greetings';
import { levelMessages } from './messages/levels';
import { suggestionMessages } from './messages/suggestions';
import { inviteTrackerMessages } from './messages/inviteTracker';
import { tempChannelMessages } from './messages/tempChannels';
import { ticketMessages } from './messages/tickets';
import { giveawayMessages } from './messages/giveaway';
import { monthlyStatsMessages } from './messages/monthlyStats';
import { wrappedMessages } from './messages/wrapped';
import { antiSpamMessages } from './messages/antiSpam';
import { feedbackMessages } from './messages/feedback';

/**
 * Wszystkie słowniki bota - test sprawdza na nich, czy angielska wersja ma te same klucze co polska
 * i nie zawiera polskich znaków. Każdy nowy plik w messages/ dopisz tutaj.
 */
export const ALL_CATALOGS: Record<string, Messages<unknown>> = {
  common: commonMessages,
  help: helpMessages,
  say: sayMessages,
  moderation: moderationMessages,
  logs: logMessages,
  antiSpam: antiSpamMessages,
  birthdays: birthdayMessages,
  greetings: greetingMessages,
  levels: levelMessages,
  suggestions: suggestionMessages,
  inviteTracker: inviteTrackerMessages,
  tempChannels: tempChannelMessages,
  tickets: ticketMessages,
  giveaway: giveawayMessages,
  monthlyStats: monthlyStatsMessages,
  wrapped: wrappedMessages,
  feedback: feedbackMessages,
};
