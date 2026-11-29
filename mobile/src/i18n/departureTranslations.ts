export const departureTranslations = {
  sr: {
    leave: 'Napusti partiju',
    confirm: 'Potvrdi odlazak',
    cancel: 'Otkaži',
    warning: 'Nećeš moći da se vratiš u istu aktivnu partiju i gubiš pravo na pobedu. Ostali igrači nastavljaju. Ako je partija završena, rezultat se zadržava.',
    saveError: 'Zahtev nije moguće bezbedno sačuvati. Pokušaj ponovo.',
    departed: (name: string) => `${name} je napustio/la partiju.`,
    newHost: (name: string) => `Novi domaćin: ${name}`,
  },
  en: {
    leave: 'Leave game',
    confirm: 'Confirm departure',
    cancel: 'Cancel',
    warning: 'You cannot return to the same active game and lose eligibility to win. Other players continue. If the game has ended, its result stands.',
    saveError: 'Could not securely save the request. Try again.',
    departed: (name: string) => `${name} left the game.`,
    newHost: (name: string) => `New host: ${name}`,
  },
} as const;
