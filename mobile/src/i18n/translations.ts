export type Language = 'sr' | 'en';

export const translations = {
  sr: {
    home: {
      title: 'MAFIJA',
      subtitle: 'Veruj samo sebi.',
      createGame: 'Kreiraj igru',
      joinGame: 'Pridruži se igri',
      howToPlay: 'Kako se igra?',
      settings: 'Podešavanja',
    },
  },
  en: {
    home: {
      title: 'MAFIA',
      subtitle: 'Trust no one.',
      createGame: 'Create game',
      joinGame: 'Join game',
      howToPlay: 'How to play?',
      settings: 'Settings',
    },
  },
} as const;
