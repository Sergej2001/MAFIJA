export const customPhaseTranslations = {
  sr: {
    timers: 'Trajanje faza',
    rules: 'Pravila faza',
    night: 'Trajanje noći',
    voting: 'Trajanje dnevnog glasanja',
    on: 'Uključeno',
    off: 'Isključeno',
    defaults: 'Vrati podrazumevane opcije faza',
    flags: {
      revealRoleOnElimination: 'Otkrij ulogu nakon eliminacije',
      allowDiscussionSkip: 'Dozvoli preskakanje diskusije',
      allowEliminationSkip: 'Dozvoli preskakanje eliminacije',
    },
    descriptions: {
      revealRoleOnElimination: 'Rezultati prikazuju ulogu igrača u trenutku eliminacije.',
      allowDiscussionSkip: 'Stroga većina živih igrača može ranije završiti diskusiju.',
      allowEliminationSkip: 'Igrači mogu glasati da se eliminacija preskoči.',
    },
  },
  en: {
    timers: 'Phase durations',
    rules: 'Phase rules',
    night: 'Night duration',
    voting: 'Day voting duration',
    on: 'On',
    off: 'Off',
    defaults: 'Reset phase options to defaults',
    flags: {
      revealRoleOnElimination: 'Reveal role on elimination',
      allowDiscussionSkip: 'Allow discussion skip',
      allowEliminationSkip: 'Allow elimination skip',
    },
    descriptions: {
      revealRoleOnElimination: 'Results show the role a player held when eliminated.',
      allowDiscussionSkip: 'A strict majority of living players can end discussion early.',
      allowEliminationSkip: 'Players can vote to skip elimination.',
    },
  },
} as const;
