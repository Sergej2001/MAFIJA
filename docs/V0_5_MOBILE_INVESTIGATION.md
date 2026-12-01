# v0.5 — Mobilni Criminal Investigation, etapa B

Telefon koristi izgled ličnog dosijea, u istom vizuelnom identitetu
kao odobrena TV tabla. Etapa B priprema zajedničke komponente i
demonstracije. Produkcijski ekrani zadržavaju postojeći prikaz.
Migracija pojedinačnih ekrana je predmet sledećih etapa.

## Organizacija

- `mobile/src/components/investigation/theme.ts` sadrži paletu iz TV
  dizajna, faze, timske akcente, razmake, dimenzije, senke i stanja.
- `surfaces.tsx` sadrži bezbednu površinu za uređaj, skrolovanje,
  zaglavlje, dokument, fasciklu i pečate. Naslovi i tajmeri koriste
  sistemski monospace, a duži tekst sistemski čitljivi font.
- `controls.tsx` sadrži dugmad, polja i kod sobe, checkbox, radio,
  switch i modal sa Android `onRequestClose`. Web Modal koristi
  postojeću fokusnu ogradu React Native Web-a.
- `dossiers.tsx` sadrži neutralni dosije igrača, mrežu, tajmer,
  obaveštenje i lični poverljivi dosije. Mreža prelazi na manje
  kolona pri suženju prostora ili uvećanju teksta. Tajmer samo
  iscrtava prosleđenu vrednost. Javni dosije prima ime, javni
  status i stanje izbora. Lični dosije prima podatke koje pozivalac
  već sme da prikaže aktuelnom igraču.

Teksture i siluete su lokalni stilovi. Nema novih zavisnosti ili
fontova koji se preuzimaju. Pregled ne koristi mrežne podatke igre.

## Expo Go

```sh
cd ~/Documents/MAFIJA/mobile
EXPO_PUBLIC_INVESTIGATION_PREVIEW=1 npx expo start --go --lan --clear
```

Na telefonu na istoj mreži skeniraj Expo QR. Galerija se otvara na
početnom ekranu razvojne sesije. Izaberi **Početni ekran**, **Lobi**,
**Otkrivanje uloge** ili **Noćna akcija** za demonstracije. U lobiju
odaberi 20 igrača i skroluj do poslednjeg dosijea. Promeni jezik
dugmetom **English**. U galeriji isprobaj lepljenje koda, stanja
dugmadi i modal. Produkcijski tok u Expo Go vraća se pokretanjem
Metro-a bez zastavice.

Za browser se koristi ista zastavica uz `npx expo start --web`.
Demo radi bez backenda i van sobne i audio sesije. Ulaz zahteva i
`__DEV__` i posebnu zastavicu. Standardni release bundle ne uključuje
demonstracione podatke. Fizička čitljivost, VoiceOver/TalkBack i
Android Back na uređaju ostaju za manuelnu proveru.

Kompleksne ilustracije, animacije i konačni logo ostaju u v0.6.
Etapa B je zaključena. Odobreni koncept početnog ekrana obrađuje [etapa C](V0_5_MOBILE_HOME.md).

## Rezultati provera

Prošlo je 149 mobile testova, uključujući šest novih regresija.
Prošli su TypeScript, ESLint, Expo export za iOS, Android i web,
kao i provera Git diff-a. Produkcijski eksport je pokrenut i sa
uključenom preview zastavicom. Demonstracioni sadržaj je izostavljen
iz JavaScript i Hermes bundle-ova.

Chrome web proba je obuhvatila galeriju i četiri demonstracije na
320, 390 i 768 px, oba jezika, skrolovanje do 20. igrača, lepljenje
koda, onemogućena dugmad, stanje učitavanja, izbor i potvrdu mete
i Escape za zatvaranje modala. Snimci su iz Chrome simulacije.

## Audio i opšta podešavanja u previewu

**Razvojne kontrole** u galeriji sadrže jezik previewa i audio
scenarije. Za pregled panela otvori **Lobi** ili **Noćnu akciju**,
pa dodirni ikonicu zvučnika ili zupčanika. Audio panel ima kartice
**Zvuk partije** i **Lični zvuk**. U razvojnim kontrolama izaberi
domaćina, domaćina bez saglasnosti, zaključan TV, primaoca predloga
ili igrača bez predloga, pa ponovo otvori audio panel.

Javni miks koristi postojeće procente. Demonstracioni prekidač
kategorije prikazuje isključivanje postavljanjem jačine na 0%.
Ponovno uključivanje vraća poslednju vrednost nacrta. Lične
kategorije koriste zasebne prekidače i postojeće podrazumevane
vrednosti iz `audio/preferences.ts`. Reset i promena vibracija važe
samo u previewu. Izbor jezika u opštim podešavanjima je lokalni
demonstracioni izbor, odvojen od jezika previewa i naratora.

Paneli koriste zajednički modal sa skrolovanjem, safe area i
zatvaranjem kroz Android Back. Sve radnje ostaju u demo stanju.

Posle dodavanja panela prošao je 151 mobile test, TypeScript,
ESLint, sva tri Expo exporta i `git diff --check`. Chrome preview
na 320 px prošao je obe audio kartice, klizač na tastaturi, reset,
otkazivanje predloga, prihvatanje i odbijanje, opšta podešavanja
i promenu jezika. Fizička provera panela ostaje otvorena.

Vizuelna dorada usklađuje oba panela sa bež papirom i tamnocrvenim
akcentima. Audio panel posebno prikazuje aktivni uređaj, a klizači
koriste istu neutralnu i crvenu traku na svim platformama uz postojeću
pristupačnu kontrolu klizača. Trenutni jezik aplikacije i naratora je
ispisan iznad opcija. Izabrano dugme ima kvačicu, boju i pristupačno
stanje. Izbori ostaju odvojeni od jezika previewa.

## Konačno vizuelno odobrenje

Korisnik je odobrio mobilni Criminal Investigation Design System,
audio panele, opšta podešavanja, prikaz izbora jezika i završne
vektorske ikonice zvuka i podešavanja. Audio paneli koriste
demonstracione podatke i dostupni su u razvojnom previewu.
Integracija sa produkcijskim audio funkcionalnostima ostaje za
naredne etape.

Evidentiran je 151 uspešan mobile test i završnih 8/8 ciljanih
testova nakon izmene ikonica. Osam ciljanih testova pripada istoj
kolekciji. Posle izmene ikonica prošli su i TypeScript, ESLint,
Chrome provera panela i `git diff --check`.

Postojeći test promene jačine muzike i ambijenta tokom naracije
jednom je pao u paralelnom pokretanju. Kompletna kolekcija je
prošla u serijskom pokretanju. Audio implementacija i test ostali
su bez izmena. Fizičke provere na iOS-u i Androidu, uključujući
VoiceOver, TalkBack i Android Back, ostaju otvorene.
