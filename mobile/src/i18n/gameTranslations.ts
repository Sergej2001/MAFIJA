export const gameTranslations = {
  sr: {
    starting: 'Pokretanje partije...',
    startError: 'Nije moguće pokrenuti partiju.',
    hostOnly: 'Samo organizator može pokrenuti partiju.',
    secretRole: 'Tvoja tajna uloga',
    roleDossier: 'Dosije',
    revealRole: 'Otkrij ulogu',
    revealImmediately: 'Prikaži odmah',
    keepSecret: 'Ne pokazuj svoju ulogu drugim igračima!',
    ready: 'Spreman sam',
    confirming: 'Potvrđivanje...',
    readyPlayers: 'Spremni igrači',
    rolePeek: 'Moja uloga',
    rolePeekHint: 'Zadrži dodir za prikaz. Čitač ekrana može pročitati ulogu naglas.',
    rolePeekRead: 'Pročitaj moju ulogu naglas',
    privateReports: 'Privatni nalazi',

    waiting: 'Čekamo ostale igrače...',
    waitingDescription:
      'Noć počinje čim svi potvrde ulogu ili automatski nakon 30 sekundi.',
    teammates: 'Tvoji saveznici',
    partner: 'Tvoj partner',
    loading: 'Učitavanje partije...',

    teams: {
      MAFIA: 'Tim mafije',
      TOWN: 'Tim civila',
      NEUTRAL: 'Neutralni tim',
    },

    shieldAvailable: 'Lični štit je dostupan.',
    shieldSpent: 'Lični štit je potrošen.',

    executionerTarget: 'Tvoja tajna meta',

    mimicWaiting: 'Sačekaj da tvoja meta bude eliminisana.',
    revivalAvailable: 'Oživljavanje je dostupno.',
    revivalSpent: 'Oživljavanje je potrošeno.',

    roles: {
      PRIEST: {
        name: 'Sveštenik',
        description: 'Možeš oživeti prethodno eliminisanog igrača iz bilo kog tima. Sposobnost se troši tek kada oživljavanje uspe.',
        icon: '🕯️',
      },
      MIMIC: {
        name: 'Mimic',
        description: 'Prve noći izaberi tajnu metu. Ako preživiš njenu eliminaciju, preuzimaš njenu ulogu, cilj i stanje sposobnosti. Njeni privatni nalazi ostaju njeni.',
        icon: '🎭',
      },
      EXECUTIONER: {
        name: 'Dželat',
        description: 'Pobeđuješ ako tvoja tajna meta bude eliminisana dnevnim glasanjem dok si živ. Ako meta umre noću dok si živ, postaješ Luda.',
        icon: '⚔️',
      },
      SHERIFF: {
        name: 'Šerif',
        description: 'Možeš pokušati napad svake noći. Ako meta nije u mafiji, umireš. Možeš preskočiti napad.',
        icon: '⭐',
      },

      SERIAL_KILLER: {
        name: 'Serijski ubica',
        description: 'Pobeđuješ ako ostaneš poslednji živ. Noću možeš napasti drugog igrača. Jednokratni lični štit te štiti od svih običnih napada jedne noći.',
        icon: '🗡️',
      },

      MAFIOSO: {
        name: 'Mafijaš',
        description:
          'Zajedno sa ostalim članovima mafije biraš žrtvu tokom noći. Tvoj cilj je da mafija preuzme kontrolu nad gradom.',
        icon: '🔫',
      },

      SILENCER: {
        name: 'Kurva',
        description:
          'Član si mafije. Svake noći možeš da ućutkaš bilo kog živog igrača tokom naredne diskusije, uključujući sebe i druge članove mafije. Detektiv te vidi kao igrača van mafije dok imaš ovu ulogu. Ako tvoj partner bude eliminisan, postaješ običan mafijaš.',
        icon: '🤫',
      },

      CLEANER: {
        name: 'Čistač',
        description:
          'Glasaš za žrtvu mafije. Možeš prikriti drugog živog saigrača, pa će Detektiv te noći dobiti negativan nalaz za njega.',
        icon: '🧹',
      },

      FRAMER: {
        name: 'Falsifikator',
        description:
          'Glasaš za žrtvu mafije. Možeš označiti živog igrača van mafije, pa će Detektiv te noći dobiti pozitivan nalaz za njega.',
        icon: '📝',
      },

      INFORMANT: {
        name: 'Doušnik',
        description:
          'Glasaš za žrtvu mafije. Možeš saznati stvarnu ulogu živog igrača van mafije. Samo ti dobijaš nalaz.',
        icon: '👁️',
      },

      CIVILIAN: {
        name: 'Civil',
        description:
          'Nemaš posebne noćne sposobnosti. Posmatraj ostale igrače, diskutuj i pokušaj da otkriješ mafiju.',
        icon: '👤',
      },

      DOCTOR: {
        name: 'Doktor',
        description:
          'Svake noći biraš jednog igrača kojeg želiš da zaštitiš od svih običnih noćnih napada.',
        icon: '🩺',
      },

      DETECTIVE: {
        name: 'Detektiv',
        description:
          'Svake noći možeš da istražiš jednog igrača i dobiješ mafijaški nalaz koji prikrivanje ili falsifikovanje može promeniti.',
        icon: '🔎',
      },

      JOURNALIST: {
        name: 'Novinar',
        description: 'Noću biraš dva druga živa igrača i privatno saznaješ da li su u istom timu.',
        icon: '📰',
      },

      HYPNOTIST: {
        name: 'Hipnotizer',
        description: 'Glasaš za žrtvu mafije. Možeš blokirati aktivnu noćnu sposobnost jednog živog protivnika.',
        icon: '🌀',
      },

      JAILOR: {
        name: 'Tamničar',
        description: 'Možeš zatvoriti drugog živog igrača. Te noći njegove akcije su blokirane, a obični napadi na njega zaustavljeni. Istu metu ne možeš zatvoriti dve noći zaredom.',
        icon: '🔐',
      },

      BODYGUARD: {
        name: 'Telohranitelj',
        description:
          'Štitiš drugog igrača od svih običnih napada te noći i žrtvuješ se samo ako ranije zaštite nisu zaustavile napade.',
        icon: '🛡️',
      },

      MAYOR: {
        name: 'Gradonačelnik',
        description:
          'Imaš posebnu moć koja ti omogućava dvostruki glas tokom glasanja.',
        icon: '🏛️',
      },

      JESTER: {
        name: 'Luda',
        description:
          'Tvoj cilj je da ubediš ostale igrače da glasaju za tvoju eliminaciju. Pobeđuješ ako budeš izglasan.',
        icon: '🃏',
      },
    },
  },

  en: {
    starting: 'Starting game...',
    startError: 'Unable to start the game.',
    hostOnly: 'Only the host can start the game.',
    secretRole: 'Your secret role',
    roleDossier: 'Dossier',
    revealRole: 'Reveal role',
    revealImmediately: 'Reveal now',
    keepSecret: 'Do not reveal your role to other players!',
    ready: 'I am ready',
    confirming: 'Confirming...',
    readyPlayers: 'Ready players',
    rolePeek: 'My role',
    rolePeekHint: 'Press and hold to reveal. A screen reader can read the role aloud.',
    rolePeekRead: 'Read my role aloud',
    privateReports: 'Private reports',

    waiting: 'Waiting for other players...',
    waitingDescription:
      'Night begins as soon as everyone confirms their role or automatically after 30 seconds.',
    teammates: 'Your teammates',
    partner: 'Your partner',
    loading: 'Loading game...',

    teams: {
      MAFIA: 'Mafia team',
      TOWN: 'Town team',
      NEUTRAL: 'Neutral team',
    },

    shieldAvailable: 'Your personal shield is available.',
    shieldSpent: 'Your personal shield has been spent.',

    executionerTarget: 'Your secret target',

    mimicWaiting: 'Wait until your target is eliminated.',
    revivalAvailable: 'Your revival is available.',
    revivalSpent: 'Your revival has been used.',

    roles: {
      PRIEST: {
        name: 'Priest',
        description: 'You can revive a previously eliminated player from any team. Your ability is spent only after a successful revival.',
        icon: '🕯️',
      },
      MIMIC: {
        name: 'Mimic',
        description: 'Choose a secret target on the first night. If you survive their elimination, you inherit their role, objective and ability state. Their private reports stay with them.',
        icon: '🎭',
      },
      EXECUTIONER: {
        name: 'Executioner',
        description: 'Win if your secret target is eliminated by the daytime vote while you are alive. If your target dies at night while you are alive, you become the Jester.',
        icon: '⚔️',
      },
      SHERIFF: {
        name: 'Sheriff',
        description: 'You can attempt an attack each night. If the target is outside the mafia, you die. You can skip the attack.',
        icon: '⭐',
      },

      SERIAL_KILLER: {
        name: 'Serial Killer',
        description: 'Win by being the last player alive. You can attack another player each night. Your one-use personal shield protects you from all ordinary attacks on one night.',
        icon: '🗡️',
      },

      MAFIOSO: {
        name: 'Mafioso',
        description:
          'Choose a victim every night with the other mafia members. Your goal is to take control of the city.',
        icon: '🔫',
      },

      SILENCER: {
        name: 'Silencer',
        description:
          'You are a mafia member. Every night you can silence any living player during the next discussion, including yourself and fellow mafia members. The detective sees you as outside the mafia while you have this role. If your partner is eliminated, you become a regular mafioso.',
        icon: '🤫',
      },

      CLEANER: {
        name: 'Cleaner',
        description:
          'You vote for the mafia target. You can conceal another living teammate so the Detective gets a negative result on them that night.',
        icon: '🧹',
      },

      FRAMER: {
        name: 'Framer',
        description:
          'You vote for the mafia target. You can frame a living non-mafia player so the Detective gets a positive result on them that night.',
        icon: '📝',
      },

      INFORMANT: {
        name: 'Informant',
        description:
          'You vote for the mafia target. You can learn a living non-mafia player’s real role. Only you receive the report.',
        icon: '👁️',
      },

      CIVILIAN: {
        name: 'Civilian',
        description:
          'You have no special night abilities. Observe other players, discuss and try to discover the mafia.',
        icon: '👤',
      },

      DOCTOR: {
        name: 'Doctor',
        description:
          'Every night you can choose one player to protect from all ordinary attacks that night.',
        icon: '🩺',
      },

      DETECTIVE: {
        name: 'Detective',
        description:
          'Every night you can investigate one player and get a mafia result that concealment or framing can alter.',
        icon: '🔎',
      },

      JOURNALIST: {
        name: 'Journalist',
        description: 'At night, choose two other living players and privately learn whether they are on the same team.',
        icon: '📰',
      },

      HYPNOTIST: {
        name: 'Hypnotist',
        description: 'You vote for the mafia target. You can block a living opponent’s active night ability.',
        icon: '🌀',
      },

      JAILOR: {
        name: 'Jailor',
        description: 'You can jail another living player to block their actions and protect them from ordinary attacks that night. You cannot jail the same target on consecutive nights.',
        icon: '🔐',
      },

      BODYGUARD: {
        name: 'Bodyguard',
        description:
          'Protect another player from all ordinary attacks that night. You sacrifice yourself only if earlier protections fail to stop the attacks.',
        icon: '🛡️',
      },

      MAYOR: {
        name: 'Mayor',
        description:
          'Your special ability allows you to have a double vote during voting.',
        icon: '🏛️',
      },

      JESTER: {
        name: 'Jester',
        description:
          'Convince other players to eliminate you. You win if you are voted out.',
        icon: '🃏',
      },
    },
  },
} as const;
