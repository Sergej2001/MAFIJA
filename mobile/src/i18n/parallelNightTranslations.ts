export const parallelNightTranslations = {

  sr: {

    night: 'Noć',

    citySleeps: 'Grad spava...',

    description:
      'Izvrši svoje tajne akcije pre isteka vremena.',

    remainingTime: 'Preostalo vreme',

    firstChoice: 'Prvi izbor',

    secondChoice: 'Drugi izbor',

    confirm: 'Potvrdi izbore',

    confirming: 'Čuvanje izbora...',

    change: 'Sačuvaj izmene',

    saved: 'Izbori su sačuvani.',

    savedDescription:
      'Možeš ih promeniti do isteka vremena.',

    waiting:
      'Sačekaj da grad svane.',

    timeExpired:
      'Vreme je isteklo.',

    extraTime:
      'Dodatno mafijaško glasanje (najviše dva kruga).',

    submittedMafiaVotes: 'Predati glasovi mafije',

    eliminated: 'Eliminisan si',

    eliminatedDescription:
      'Možeš da pratiš partiju, ali ne možeš da izvršavaš akcije.',

    noTargets:
      'Trenutno nema dostupnih igrača.',


    loading: 'Učitavanje...',

    retry: 'Pokušaj ponovo',

    lockedChoice: 'Izbor je zaključan tokom dodatnog mafijaškog glasanja.',

    skipSheriffAttack: 'Preskoči napad',

    noActions: 'Trenutno nemaš noćnih akcija. Sačekaj jutro.',

    skipRevival: 'Preskoči oživljavanje',

    actions: {
      REVIVE: { title: 'Izaberi koga ćeš oživeti', description: 'Možeš izabrati prethodno eliminisanog igrača.' },
      MIMIC_TARGET: { title: 'Izaberi tajnu metu', description: 'Ako nema tvog izbora, server bira metu nasumično.' },
      SHERIFF_ATTACK: {
        title: 'Izaberi metu Šerifa',
        description: 'Napad je opcionalan. Ako izabereš igrača van mafije, umireš.',
      },

      SERIAL_ATTACK: {
        title: 'Izaberi metu napada',
        description: 'Možeš napasti drugog živog igrača.',
      },

      HYPNOTIZE: {
        title: 'Izaberi koga ćeš hipnotisati',
        description: 'Opcionalno. Izaberi živog igrača van mafije.',
      },

      JAIL: {
        title: 'Izaberi koga ćeš zatvoriti',
        description: 'Opcionalno. Izaberi drugog živog igrača sa liste.',
      },


      MAFIA_KILL: {
        title: 'Izaberi žrtvu',
        description: 'Za koga želiš da glasaš?',
      },

      SILENCE: {
        title: 'Izaberi koga ćeš ućutkati',
        description:
          'Možeš izabrati bilo kog živog igrača, uključujući sebe i članove mafije. Izabrani igrač ne sme da govori tokom naredne diskusije.',
      },

      CLEAN: {
        title: 'Izaberi koga ćeš prikriti',
        description: 'Opcionalno. Izaberi drugog živog člana mafije.',
      },

      FRAME: {
        title: 'Izaberi koga ćeš lažno označiti',
        description: 'Opcionalno. Izaberi živog igrača van mafije.',
      },

      INFORM: {
        title: 'Izaberi čiju ulogu želiš da saznaš',
        description: 'Opcionalno. Ujutru privatno dobijaš stvarnu ulogu izabranog protivnika.',
      },

      HEAL: {
        title: 'Izaberi koga ćeš izlečiti',
        description:
          'Pokušaj da zaštitiš igrača od mafije.',
      },

      INVESTIGATE: {
        title: 'Izaberi koga ćeš istražiti',
        description:
          'Rezultat istrage dobićeš ujutru.',
      },

      COMPARE_TEAMS: {
        title: 'Izaberi dva igrača',
        description: 'Dodirni izabranog igrača da ga ukloniš iz para. Nalaz dobijaš privatno ujutru.',
        notEnoughTargets: 'Potrebna su dva dostupna igrača.',
        locked: 'Izbor je zaključan tokom dodatnog mafijaškog glasanja.',
      },

      PROTECT: {
        title: 'Izaberi koga ćeš zaštititi',
        description:
          'Zaštiti igrača od napada mafije.',
      },

      SUSPICION: {
        title: 'Izaberi na koga sumnjaš',
        description:
          'Ovaj izbor ne utiče na noćne eliminacije.',
      },
    },
  },

  en: {

    night: 'Night',

    citySleeps: 'The city sleeps...',

    description:
      'Perform your secret actions before time expires.',

    remainingTime: 'Time remaining',

    firstChoice: 'First choice',

    secondChoice: 'Second choice',

    confirm: 'Confirm choices',

    confirming: 'Saving choices...',

    change: 'Save changes',

    saved: 'Your choices have been saved.',

    savedDescription:
      'You can change them until time expires.',

    waiting:
      'Wait for the city to wake up.',

    timeExpired:
      'Time has expired.',

    extraTime:
      'Mafia runoff (up to two rounds).',

    submittedMafiaVotes: 'Submitted mafia votes',

    eliminated: 'You are eliminated',

    eliminatedDescription:
      'You can watch the game, but cannot perform actions.',

    noTargets:
      'No players are currently available.',


    loading: 'Loading...',

    retry: 'Try again',

    lockedChoice: 'Your selection is locked during the mafia runoff.',

    skipSheriffAttack: 'Skip attack',

    noActions: 'You have no night actions right now. Wait for morning.',

    skipRevival: 'Skip revival',

    actions: {
      REVIVE: { title: 'Choose who to revive', description: 'Choose a previously eliminated player.' },
      MIMIC_TARGET: { title: 'Choose a secret target', description: 'If you make no choice, the server picks a random target.' },
      SHERIFF_ATTACK: {
        title: 'Choose a Sheriff target',
        description: 'The attack is optional. If you choose a non-mafia player, you die.',
      },

      SERIAL_ATTACK: {
        title: 'Choose an attack target',
        description: 'You can attack another living player.',
      },

      HYPNOTIZE: {
        title: 'Choose who to hypnotize',
        description: 'Optional. Choose a living player outside the mafia.',
      },

      JAIL: {
        title: 'Choose who to jail',
        description: 'Optional. Choose another living player from the list.',
      },


      MAFIA_KILL: {
        title: 'Choose a victim',
        description: 'Who do you want to vote for?',
      },

      SILENCE: {
        title: 'Choose someone to silence',
        description:
          'You can choose any living player, including yourself and fellow mafia members. The selected player cannot speak during the next discussion.',
      },

      CLEAN: {
        title: 'Choose who to conceal',
        description: 'Optional. Choose another living mafia member.',
      },

      FRAME: {
        title: 'Choose who to frame',
        description: 'Optional. Choose a living non-mafia player.',
      },

      INFORM: {
        title: 'Choose whose role to learn',
        description: 'Optional. Privately receive the selected opponent’s real role in the morning.',
      },

      HEAL: {
        title: 'Choose someone to heal',
        description:
          'Try to protect a player from the mafia.',
      },

      INVESTIGATE: {
        title: 'Choose someone to investigate',
        description:
          'You will receive your investigation result in the morning.',
      },

      COMPARE_TEAMS: {
        title: 'Choose two players',
        description: 'Tap a selected player to remove them from the pair. Your result is private in the morning.',
        notEnoughTargets: 'Two available players are required.',
        locked: 'Your selection is locked during the mafia runoff.',
      },

      PROTECT: {
        title: 'Choose someone to protect',
        description:
          'Protect a player from a mafia attack.',
      },

      SUSPICION: {
        title: 'Choose a suspect',
        description:
          'This choice does not affect night eliminations.',
      },
    },
  },
};