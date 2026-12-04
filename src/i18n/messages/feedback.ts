import { defineMessages } from '../index';

/** /feedback - zgłoszenie do zespołu Deezy (trafia do skrzynki w Deezy HQ). */
export const feedbackMessages = defineMessages({
  pl: {
    modalTitle: 'Napisz do zespołu Deezy',
    textLabel: 'Opisz sprawę',
    textPlaceholder: 'Co się stało albo co proponujesz? Im więcej szczegółów, tym szybciej pomożemy.',
    sent: '✅ Dzięki! Zgłoszenie trafiło do zespołu Deezy. Odpowiedź przyjdzie w prywatnej wiadomości od bota.',
    tooShort: 'Opis jest za krótki - napisz co najmniej kilka słów.',
    rateLimited: 'Wysłałeś już kilka zgłoszeń w ciągu doby. Spróbuj jutro albo napisz na serwerze wsparcia.',
    error: 'Nie udało się wysłać zgłoszenia. Spróbuj za chwilę.',
    categories: {
      bug: '🐛 Błąd',
      suggestion: '💡 Propozycja',
      question: '❓ Pytanie',
      abuse: '⚠️ Zgłoszenie nadużycia',
      privacy: '🔒 Dane osobowe',
    },
  },
  en: {
    modalTitle: 'Message the Deezy team',
    textLabel: 'Describe the issue',
    textPlaceholder: 'What happened or what do you suggest? More details help us answer faster.',
    sent: '✅ Thanks! Your message reached the Deezy team. The reply will come as a direct message from the bot.',
    tooShort: 'The description is too short - please write at least a few words.',
    rateLimited: "You've already sent several messages today. Try again tomorrow or ask on the support server.",
    error: "Couldn't send your message. Please try again in a moment.",
    categories: {
      bug: '🐛 Bug',
      suggestion: '💡 Suggestion',
      question: '❓ Question',
      abuse: '⚠️ Abuse report',
      privacy: '🔒 Personal data',
    },
  },
});
