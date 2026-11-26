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
    common: {
      back: 'Nazad',
      nickname: 'Tvoje ime',
      nicknamePlaceholder: 'Unesi svoje ime',
      comingSoon: 'Uskoro dostupno.',
    },
    createRoom: {
      title: 'Kreiraj igru',
      subtitle: 'Podesi pravila svoje partije.',
      maxPlayers: 'Maksimalan broj igrača',
      discussionTime: 'Vreme diskusije',
      gameMode: 'Režim igre',
      classic: 'Klasični',
      extended: 'Prošireni',
      create: 'Kreiraj sobu',
      invalidName: 'Ime mora imati između 2 i 20 karaktera.',
      seconds: 'sekundi',
    },
    joinRoom: {
      title: 'Pridruži se igri',
      subtitle: 'Unesi kod koji ti je dao organizator.',
      roomCode: 'Kod sobe',
      codePlaceholder: 'Unesi šestocifreni kod',
      join: 'Pridruži se',
      invalidCode: 'Kod mora sadržati 6 cifara.',
    },
    settings: {
      title: 'Podešavanja',
      language: 'Jezik aplikacije',
    },
    rules: {
      title: 'Kako se igra?',
      description: 'Otkrij ko je mafija pre nego što bude prekasno.',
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
    common: {
      back: 'Back',
      nickname: 'Your nickname',
      nicknamePlaceholder: 'Enter your nickname',
      comingSoon: 'Coming soon.',
    },
    createRoom: {
      title: 'Create game',
      subtitle: 'Configure your game rules.',
      maxPlayers: 'Maximum players',
      discussionTime: 'Discussion time',
      gameMode: 'Game mode',
      classic: 'Classic',
      extended: 'Extended',
      create: 'Create room',
      invalidName: 'Nickname must contain 2 to 20 characters.',
      seconds: 'seconds',
    },
    joinRoom: {
      title: 'Join game',
      subtitle: 'Enter the code provided by the host.',
      roomCode: 'Room code',
      codePlaceholder: 'Enter six-digit code',
      join: 'Join room',
      invalidCode: 'Room code must contain 6 digits.',
    },
    settings: {
      title: 'Settings',
      language: 'Application language',
    },
    rules: {
      title: 'How to play?',
      description: 'Find the mafia before it is too late.',
    },
  },
} as const;