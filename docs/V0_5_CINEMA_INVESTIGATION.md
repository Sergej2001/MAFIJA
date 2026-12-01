# v0.5 — Cinema Party TV etapa A

Polazni checkpoint je `218df6a4efcfb46f837a17c124b0f71f92533a6e`.
Grana `feature/v0.4.1-cinema-party-tv` ostaje kandidat za svoju grupnu
LAN probu. Razvoj v0.5 je na `feature/v0.5-ui-ux-redesign`. Etapa A je zaključena nakon konačnog vizuelnog odobrenja korisnika.
Mobilni Design System je vizuelno odobren u [etapi B](V0_5_MOBILE_INVESTIGATION.md).

## Criminal Investigation

Osam javnih ekrana koriste lokalnu tablu, papir, fascikle i neutralne
siluete. Koverta je dekoracija poverljivog dokumenta za otkrivanje
uloga. Sve teksture i dekoracije su CSS, uz sistemsku
monospace tipografiju. Dosijei prate redosled javnog rostera.
Dekoracija potiče iz javne faze, broja igrača i pozicije u mreži.
Eliminacija i odlazak imaju odvojene oznake. Crveni konci su
dekoracija malog rasporeda tokom diskusije.

Za 4–6 igrača mreža ima do tri kolone, za 7–12 četiri, a za 13–20
pet. Za velike grupe dokument stoji iznad kompaktne mreže.
Sve faze i istaknuti događaji koriste isti dosije. Ime zadržava
veličinu, a donji deo kartice ima manji prored i razmak. U diskusiji
za 4–6 igrača dokument zauzima polovinu korisne širine, uz približno
20% veće cifre. Kompaktni dokument za 7–12 igrača dobija više prostora.
Jutarnji izveštaj i presuda prikazuju samo postojeće objavljene
podatke. Javni noćni tajmer ostaje na 0 s tokom privatnih međukrugova.
Podešavanja sobe, audio dozvola, projekcija i privatni mobilni tok
koriste postojeću implementaciju.

## Lokalni pregled

```sh
cd ~/Documents/MAFIJA/tv
npm ci
npm run preview
```

Otvori `http://127.0.0.1:18605/` u običnom Chrome-u. Dugme **Preview**
otvara izbor faze, broja igrača, jezika, dužine imena, statusa,
jutarnjih i glasačkih ishoda, pobednika i stanja tajmera. Isti izbori
rade kroz query parametre, na primer
`/?phase=DISCUSSION&players=20&language=sr`. Preview koristi stvarni
renderer i CSS sa demonstracionim javnim podacima. Servira se samo
na loopback-u i ostaje van standardnog JAR-a.

Za Philips uključi Screen Mirroring, otvori Chrome i uđi u ceo ekran
dugmetom aplikacije. Sa kauča proveri tajmer i najduža imena u
diskusiji sa 6, 12 i 20 igrača. Prođi lobi, koverte, noć, jutro,
glasanje, zbirne rezultate i završnicu. Za pregled u stvarnoj partiji
koristi [LAN komande](CINEMA_PARTY_LAN_GUIDE.md) na v0.5 grani.

## Ponovljivi Chrome test

Uz pokrenut preview, otvori odvojeni Chrome profil sa DevTools portom
18606. Iz direktorijuma `tv` pokreni:

```sh
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless --no-first-run --remote-debugging-port=18606 \
  --user-data-dir="$(mktemp -d /tmp/mafija-preview-chrome.XXXXXX)" about:blank
```

U drugom terminalu iz direktorijuma `tv`:

```sh
CINEMA_SCREENSHOTS=/tmp/mafija-investigation-screenshots \
  node scripts/verify-investigation.mjs
```

Test koristi 720p, 1080p i 4K, oba jezika i pet veličina rostera.
Proverava izlazak sadržaja iz vidljive površine, rasporede, javne
ishode, glasove, ponašanje noći na 0 s, status odlaska i fullscreen.
Zaseban `smoke-pairing.mjs` proverava stvarni same-origin JAR.

Prošlo je 240 vizuelnih kombinacija i 30 varijanti javnih ishoda.
Zbir testnih kolekcija je 813 (635 backend, 143 mobile, 20 Python,
15 TV). Prošli su TypeScript, ESLint i Expo export za iOS, Android i
web. U upakovanom JAR-u svih 199 audio fajlova identično je izvorima.
Chrome nad JAR-om prošao je CLASSIC, EXTENDED i CUSTOM partije.
Prošlo je 12/12 standardnih HTTP partija, kao i dodatne CUSTOM,
departure i audio provere. Posle završnih dorada ponovo su prošli
15 TV testova, 240 Chrome provera rasporeda, 30 varijanti javnih
ishoda, TV build, TypeScript, ESLint i `git diff --check`.

## Konačno vizuelno odobrenje

Korisnik je odobrio svih osam TV ekrana i završne dorade. Odobreni
su zajednički dosije, kompaktniji prostor ispod fotografije, veći
dokument i tajmer u diskusiji i centrirani ime i status na vertikalnim
dosijeima. Horizontalni dosijei zadržavaju fotografiju levo i tekst
desno. Fizička čitljivost dizajna v0.5 na Philips-u ostaje otvorena
do izričite potvrde. Kompleksnije ilustracije i animacije ostaju
planirane za v0.6.
