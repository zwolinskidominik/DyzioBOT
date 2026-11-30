import { defineMessages } from '..';

export const levelMessages = defineMessages({
  pl: {
    totalXp: (xp: string) => `Razem: ${xp} XP`,
    leaderboardHeading: 'TOPKA',
    leaderboardLabel: 'LEVELI',
    noUsers: 'Brak użytkowników z poziomami na tym serwerze',
    invalidPage: (page: number, totalPages: number) => `Strona ${page} nie istnieje! Dostępne strony: 1-${totalPages}`,
    unknownUser: 'Nieznany użytkownik',
    pageRange: (page: number, first: number, last: number) => `📊 Ranking - Strona ${page} (miejsca ${first}-${last})`,
    reward: '🎉 {user} zdobył nową rolę {roleId} za poziom **{level}**!',
  },
  en: {
    totalXp: (xp: string) => `Total: ${xp} XP`,
    leaderboardHeading: 'LEVEL',
    leaderboardLabel: 'RANKING',
    noUsers: 'No users have levels on this server yet',
    invalidPage: (page: number, totalPages: number) => `Page ${page} does not exist. Available pages: 1-${totalPages}`,
    unknownUser: 'Unknown user',
    pageRange: (page: number, first: number, last: number) => `📊 Ranking - Page ${page} (places ${first}-${last})`,
    reward: '🎉 {user} earned the {roleId} role for reaching level **{level}**!',
  },
});
