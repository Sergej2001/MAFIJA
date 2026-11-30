# Etapa D — audio scena u kompletnoj partiji na iPhone-u

Dosadašnji manuelni utisci su pozitivni. Detaljan fizički prolaz
kompletne partije, svih šest završnica i prenosa dugih petlji između
uređaja odložen je za završno testiranje v0.4. Fizički Android i
reprodukcija u browseru ostaju otvoreni.

Katalog uključuje kišu, jutarnje ptice, gradski ambijent i otkucaje.
Žamor bara je izostavljen iz produkcijskog kataloga. U lobiju očekuj
samo muziku. [Audio atribucije](../AUDIO_CREDITS.md)

## Pokretanje

Na Mac-u i dva fizička iPhone-a koristi istu Wi-Fi mrežu i Expo Go SDK 58.
Pokreni backend i Metro iz odvojenih terminala.

```sh
cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:run '-Dspring-boot.run.arguments=--server.port=18080 --server.address=0.0.0.0'
```

```sh
cd ~/Documents/MAFIJA/mobile
EXPO_PUBLIC_AUDIO_SCENES=1 EXPO_PUBLIC_AUDIO_PILOT=1 \
EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):18080/api" \
  npx expo start --lan --port 8083 --clear
```

Kreiraj CLASSIC sobu kapaciteta šest kao A i pridruži B. Na oba uređaja
otvori **Glavni audio uređaj** i uključi eksperimentalnu spremnost.
A daje saglasnost. B prethodno prihvati A-ov zahtev, a zatim A bira sebe
da A bude aktivan i B spremna zamena. Na računaru dodaj tri bota.

```sh
cd ~/Documents/MAFIJA
python3 backend/scripts/simulate_players.py --room 123456 --bots 3 \
  --base-url http://127.0.0.1:18080/api/rooms
```

Zameni `123456` kodom sobe. Za proveru mafijaških međukrugova koristi
sedam igrača i kontrolisanu postavu `custom-two-runoffs` iz
[manuelnog plana](../MANUAL_TEST_PLAN.md).

## Tok i očekivanja

| Korak | Očekivanje |
| --- | --- |
| Početni ekran bez sobe | Lokalni Dances and Dames uz lokalnu jačinu i tihi režim. Napuštanje ekrana ili zaključavanje gasi zvuk. |
| Lobi, start, otkrivanje | I Knew a Guy u lobiju i Darkest Child tokom otkrivanja. Javni sloj samo na uređaju sa dozvolom. Žamor je na čekanju. |
| Noć i međukrugovi | Covert Affair i tiha kiša počinju jednom u noći i ostaje kroz dodatne krugove. Preslušaj spojeve petlje. |
| Jutro i diskusija | Noćna scena se postepeno gasi. Jutro i diskusija su bez muzike. Ptice se čuju jednom na početku jutra, a gradski sloj ostaje tih tokom diskusije. |
| Glasanje i rezultati | Hitman. Otkucaji počinju tokom poslednjih 10 s i staju pri prelazu. Testiraj i rani kraj i istek. |
| GAME_OVER | Jedan segment za javnog pobednika, pa tiha početna tema. Osvežavanje ga ne ponavlja. Pri prenosu uređaja ili povratku u završenu partiju nastavlja se tiha tema. |
| Revanš i napuštanje | Revanš vraća lobi i novi kontekst audio dozvole. Odlazak gasi javne plejere i izoluje stari kontekst. |
| Gubitak dozvole tokom dugog loopa | Odvojeno testiraj ručni prenos, povlačenje saglasnosti, gubitak Wi-Fi-ja, zaključavanje i pozadinu. Stari uređaj mora utihnuti pre novog. Po otključavanju proveri da stari plejer nije nastavio. |

## Posebna provera prenosa tokom dugih petlji

1. U lobiju ostavi A kao izvor i B kao spremnu zamenu. Sačekaj da se
   I Knew a Guy čuje tokom više obnova dozvole i kroz bar jedan spoj
   petlje od približno 51 s. Proveri da B ćuti. Snimi audio sa odvojenim
   kanalima za oba telefona prema [metodi merenja prenosa](AUDIO_HANDOFF_PILOT.md).
2. Dok A još svira, predloži B i prihvati zahtev na B. Zabeleži trenutak
   prihvatanja, poslednji čujni zvuk A i prvi zvuk B. Proveri da se
   A i B ne čuju istovremeno i da B nastavlja trenutnu scenu.
3. Ponovi iz čistog početnog stanja odvojeno za povlačenje saglasnosti,
   prekid Wi-Fi-ja i mobilnih podataka, zaključavanje i odlazak u
   pozadinu. Pri povratku A proveri da mu se stara petlja ne nastavlja
   i da B ostaje izvor. Ponovi svaki prelaz najmanje tri puta.
4. Ponovi tokom noći sa Covert Affair i kišom istovremeno. Za duži
   kontrolisani prozor koristi CUSTOM sa noći od 60 s. Pun spoj kiše proveri zasebno u plejeru sa opcijom ponavljanja.
   Snimak traje duže od jedne noći sa oba međukruga.
   Oba javna sloja moraju utihnuti na A pre nego što postanu čujna na B.
5. Zabeleži uređaje, verziju iOS-a, fazu, radnju, čujno preklapanje
   i vreme tišine između izvora. Ako se zvuk preklopi ili stara petlja
   nastavi, zabeleži uslove i ostavi razvojnu zaštitu uključenu.

Fizički rezultat je uslov za uklanjanje razvojne zastavice. Android i
web javna reprodukcija ostaju zatvoreni.
