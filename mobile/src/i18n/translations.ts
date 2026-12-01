export type Language = 'sr' | 'en';

export const translations = {
  sr: {
    home: {
      title: 'MAFIJA',
      subtitle: 'Niko nije iznad sumnje',
      local: 'Lokalna partija',
      localDescription: 'Otvori slučaj ili se pridruži ekipi na istoj lokalnoj mreži.',
      cinemaDescription: 'Za zajednički prikaz na televizoru pokreni lokalnu partiju. Domaćin aktivira Cinema Party TV u lobiju.',
      version: 'Verzija',
      createGame: 'Kreiraj sobu',
      joinGame: 'Pridruži se sobi',
      howToPlay: 'Kako se igra?',
      settings: 'Podešavanja',
    },

    reconnection: {
      offline: 'Veza je prekinuta. Pokušavamo ponovo da se povežemo.',
      restoring: 'Vraćamo te u sobu…',
      storageUnavailable: 'Sačuvana sesija trenutno nije dostupna.',
      roomMissing: 'Tvoja soba više ne postoji.',
      invalidSession: 'Tvoja sesija više nije važeća.',
      retry: 'Pokušaj ponovo',
      dismiss: 'U redu',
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
      custom: 'Prilagođeni',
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
      general: 'Opšte',
      audio: 'Zvuk i vibracije',
      music: 'Muzika',
      ambience: 'Ambijentalni zvukovi',
      effects: 'Zvučni efekti',
      narrator: 'Narator',
      vibration: 'Vibracije',
      volume: 'Jačina',
      savedVolume: 'Sačuvana jačina',
      resetAudio: 'Vrati početna audio podešavanja',
      loadingAudio: 'Učitavanje audio podešavanja…',
      audioReadError: 'Audio podešavanja nisu dostupna.',
      audioWriteError: 'Audio podešavanja nisu sačuvana.',
      audioPilot: 'Razvojni audio pilot',
    },

    rules: {
      title: 'Kako se igra?',
      description: 'Otkrij ko je mafija pre nego što bude prekasno.',
    },

    lobby: {
      title: 'Čekaonica',
      roomCode: 'Kod sobe',
      shareCode: 'Podeli kod sa prijateljima.',
      players: 'Igrači',
      host: 'Organizator',
      you: 'Ti',
      emptySlot: 'Slobodno mesto',
      waiting: 'Čekanje igrača...',
      waitingForHost: 'Čekanje da organizator pokrene igru.',
      startGame: 'Pokreni partiju',
      minPlayers: 'Potrebno je najmanje 4 igrača.',

      leave: 'Napusti sobu',
      leaveTitle: 'Napuštanje sobe',
      leaveConfirmation:
        'Da li si siguran da želiš da napustiš sobu?',
      leaveHostConfirmation:
        'Ako napustiš sobu, drugi igrač će postati organizator. Ako nema drugih igrača, soba će biti obrisana.',

      cancel: 'Odustani',
      leaving: 'Napuštanje sobe...',
      share: 'Podeli kod',

      discussion: 'Vreme diskusije',
      gameMode: 'Režim igre',
    },

    network: {
      loading: 'Učitavanje...',
      error: 'Greška',
      connection: 'Nije moguće povezivanje sa serverom.',
      roomNotFound: 'Soba nije pronađena.',
      conflict: 'Soba je puna, igra je počela ili je ime zauzeto.',
      invalidRequest: 'Proveri unete podatke.',
      serverError: 'Došlo je do greške na serveru.',
      unauthorized: 'Tvoja sesija više nije važeća.',
    },
  },

  en: {
    home: {
      title: 'MAFIA',
      subtitle: 'No one is above suspicion',
      local: 'Local game',
      localDescription: 'Open a case or join your group on the same local network.',
      cinemaDescription: 'For a shared TV display, start a local game. The host enables Cinema Party TV in the lobby.',
      version: 'Version',
      createGame: 'Create room',
      joinGame: 'Join room',
      howToPlay: 'How to play?',
      settings: 'Settings',
    },

    reconnection: {
      offline: 'Connection lost. Trying to reconnect.',
      restoring: 'Restoring your room…',
      storageUnavailable: 'The saved session is currently unavailable.',
      roomMissing: 'Your room no longer exists.',
      invalidSession: 'Your session is no longer valid.',
      retry: 'Try again',
      dismiss: 'OK',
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
      custom: 'Custom',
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
      general: 'General',
      audio: 'Sound and vibration',
      music: 'Music',
      ambience: 'Ambience',
      effects: 'Sound effects',
      narrator: 'Narrator',
      vibration: 'Vibration',
      volume: 'Volume',
      savedVolume: 'Saved volume',
      resetAudio: 'Reset audio settings',
      loadingAudio: 'Loading audio settings…',
      audioReadError: 'Audio settings could not be loaded.',
      audioWriteError: 'Audio settings could not be saved.',
      audioPilot: 'Development audio pilot',
    },

    rules: {
      title: 'How to play?',
      description: 'Find the mafia before it is too late.',
    },

    lobby: {
      title: 'Lobby',
      roomCode: 'Room code',
      shareCode: 'Share the code with your friends.',
      players: 'Players',
      host: 'Host',
      you: 'You',
      emptySlot: 'Empty slot',
      waiting: 'Waiting for players...',
      waitingForHost: 'Waiting for the host to start the game.',
      startGame: 'Start game',
      minPlayers: 'At least 4 players are required.',

      leave: 'Leave room',
      leaveTitle: 'Leaving room',
      leaveConfirmation:
        'Are you sure you want to leave this room?',
      leaveHostConfirmation:
        'If you leave, another player will become the host. If no players remain, the room will be deleted.',

      cancel: 'Cancel',
      leaving: 'Leaving room...',
      share: 'Share code',

      discussion: 'Discussion time',
      gameMode: 'Game mode',
    },

    network: {
      loading: 'Loading...',
      error: 'Error',
      connection: 'Unable to connect to the server.',
      roomNotFound: 'Room not found.',
      conflict: 'Room is full, game has started or nickname is taken.',
      invalidRequest: 'Please check the entered data.',
      serverError: 'A server error occurred.',
      unauthorized: 'Your session is no longer valid.',
    },
  },
} as const;