export const helpCopy = {
  sr: {
    guide: 'Kako se igra', archive: 'Dosijei uloga', all: 'Sve uloge',
    MAFIA: 'Mafija', TOWN: 'Građani', NEUTRAL: 'Neutralne uloge',
    count: (visible: number, total: number) => `${visible} od ${total} dosijea`,
    contents: 'Poglavlja', ability: 'Sposobnost', timing: 'Kada se koristi', limits: 'Ograničenja',
    interactions: 'Interakcije', transformation: 'Promena uloge', victory: 'Uslov pobede', tip: 'Savet',
    mafiaWin: 'Pobeđuješ sa mafijom ako živih mafijaša ima bar koliko svih ostalih živih i nema živog Serijskog ubice. Dobrovoljni odlazak isključuje pobedu.',
    townWin: 'Pobeđuješ sa gradom kada nema živih mafijaša ni Serijskog ubice, ako posebna pobeda ne završi partiju ranije. Dobrovoljni odlazak isključuje pobedu.',
  },
  en: {
    guide: 'How to Play', archive: 'Role Dossiers', all: 'All roles',
    MAFIA: 'Mafia', TOWN: 'Town', NEUTRAL: 'Neutral roles',
    count: (visible: number, total: number) => `${visible} of ${total} dossiers`,
    contents: 'Chapters', ability: 'Ability', timing: 'When to use it', limits: 'Limits',
    interactions: 'Interactions', transformation: 'Role changes', victory: 'Win condition', tip: 'Playing tip',
    mafiaWin: 'Win with the mafia if its living members match or outnumber everyone else alive and the Serial Killer is no longer alive. Voluntary departure forfeits eligibility.',
    townWin: 'Win with town when no mafia member or Serial Killer is alive, unless a special win has already ended the game. Voluntary departure forfeits eligibility.',
  },
};
