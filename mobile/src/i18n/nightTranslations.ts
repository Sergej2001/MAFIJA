export const nightTranslations = {
  sr: {

    night: 'Noć',
    day: 'Dan',

    citySleeps: 'Grad spava...',
    cityWakes: 'Grad se budi...',

    waiting:
      'Sačekaj da se završe noćne akcije.',

    eliminated:
      'Eliminisan si iz partije.',

    eliminatedDescription:
      'Možeš da pratiš ostatak igre, ali ne možeš da izvršavaš akcije niti da glasaš.',

    choosePlayer: 'Izaberi igrača',
    confirm: 'Potvrdi izbor',
    submitting: 'Slanje izbora...',
    changeVote: 'Promeni glas',
    selected: 'Tvoj izbor',
    votingRound: 'Krug glasanja',
    tie: 'Glasanje je bilo nerešeno. Glasajte ponovo.',
    votes: 'Glasovi',
    timeExpired: 'Vreme je isteklo.',
    loading: 'Učitavanje...',
    retry: 'Pokušaj ponovo',

    nobodyEliminated:
      'Tokom prethodne noći niko nije eliminisan.',

    eliminatedPlayers:
      'Tokom prethodne noći eliminisani su:',

    silenced:
      'Ne sme da govori tokom naredne diskusije.',

    youAreSilenced:
      'Ućutkan si! Ne smeš da govoriš tokom naredne diskusije.',

    investigation: 'Rezultat istraživanja',

    isMafia: 'Pripada mafiji.',
    isNotMafia: 'Ne pripada mafiji.',

    waitingForDiscussion:
      'Uskoro počinje dnevna diskusija.',

    actions: {

      MAFIA_KILL: {
        title: 'Mafija se budi',
        description:
          'Zajedno sa ostalim članovima mafije izaberi žrtvu.',
        icon: '🔫',
      },

      SILENCE: {
        title: 'Kurva se budi',
        description:
          'Izaberi igrača koji neće smeti da govori tokom naredne diskusije.',
        icon: '🤫',
      },

      HEAL: {
        title: 'Doktor se budi',
        description:
          'Izaberi igrača kojeg želiš da zaštitiš. Možeš izabrati i sebe.',
        icon: '🩺',
      },

      INVESTIGATE: {
        title: 'Detektiv se budi',
        description:
          'Izaberi igrača za kojeg želiš da saznaš da li pripada mafiji.',
        icon: '🔎',
      },

      PROTECT: {
        title: 'Telohranitelj se budi',
        description:
          'Izaberi igrača kojeg želiš da zaštitiš.',
        icon: '🛡️',
      },
    },
  },

  en: {

    night: 'Night',
    day: 'Day',

    citySleeps: 'The city is asleep...',
    cityWakes: 'The city wakes up...',

    waiting:
      'Wait for the night actions to finish.',

    eliminated:
      'You have been eliminated.',

    eliminatedDescription:
      'You can follow the game, but you cannot perform actions or vote.',

    choosePlayer: 'Choose a player',
    confirm: 'Confirm selection',
    submitting: 'Submitting...',
    changeVote: 'Change vote',
    selected: 'Your selection',
    votingRound: 'Voting round',
    tie: 'The vote was tied. Vote again.',
    votes: 'Votes',
    timeExpired: 'Time has expired.',
    loading: 'Loading...',
    retry: 'Try again',

    nobodyEliminated:
      'Nobody was eliminated during the previous night.',

    eliminatedPlayers:
      'The following players were eliminated:',

    silenced:
      'Cannot speak during the next discussion.',

    youAreSilenced:
      'You have been silenced! You cannot speak during the next discussion.',

    investigation: 'Investigation result',

    isMafia: 'Belongs to the mafia.',
    isNotMafia: 'Does not belong to the mafia.',

    waitingForDiscussion:
      'The daily discussion will begin soon.',

    actions: {

      MAFIA_KILL: {
        title: 'The mafia wakes up',
        description:
          'Choose a victim together with the other mafia members.',
        icon: '🔫',
      },

      SILENCE: {
        title: 'The silencer wakes up',
        description:
          'Choose a player who cannot speak during the next discussion.',
        icon: '🤫',
      },

      HEAL: {
        title: 'The doctor wakes up',
        description:
          'Choose a player to protect. You can also choose yourself.',
        icon: '🩺',
      },

      INVESTIGATE: {
        title: 'The detective wakes up',
        description:
          'Choose a player to investigate.',
        icon: '🔎',
      },

      PROTECT: {
        title: 'The bodyguard wakes up',
        description:
          'Choose a player to protect.',
        icon: '🛡️',
      },
    },
  },
} as const;