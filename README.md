# MAFIJA

MAFIJA is a mobile social deduction game for 4–20 players. Each player joins on their own phone, and the app runs the game in place of a human narrator.

**Status izdanja v0.3.0-alpha.** Završna provera lokalnog LAN izdanja.
Podržani su CLASSIC, nasumični EXTENDED i CUSTOM, uključujući katalog od
19 uloga, prilagodljive CUSTOM faze i dobrovoljni odlazak iz partije.
Javna online infrastruktura je planirana za v0.7.0-alpha.

Pregled promena, potvrđenih provera i poznatih ograničenja nalazi se u
[beleškama izdanja](docs/RELEASE_NOTES_V0_3_0_ALPHA.md).

Mobilna aplikacija traži eksplicitni `EXPO_PUBLIC_API_URL` sa putanjom
`/api`. Expo Go u lokalnom razvoju prihvata HTTP/WS. Distribuciona
konfiguracija zahteva HTTPS, iz kojeg se izvodi WSS adresa. Za lokalni
LAN export eksplicitno označi razvojnu namenu:

```sh
cd mobile
EXPO_PUBLIC_LAN_BUILD=1 EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8080/api" \
  npx expo export --platform all --output-dir dist
```

## Current features

- Six-digit rooms, host controls, and Classic, Extended and Custom modes.
- Random role assignment and private role reveal. Night starts when all players confirm or after 30 seconds.
- Parallel night actions, mafia runoff voting and private mafia vote visibility.
- Morning results and a private result for the Detective. Morning confirmation has a 15-second limit.
- Timed discussion with majority skip and vote withdrawal, elimination voting and automatic winner detection.
- WebSocket updates, session restoration, spectator mode for eliminated players, and same-room rematches.
- Voluntary departure, host transfer, and offline delivery of a confirmed departure.
- Serbian and English interface.

## Stack and project structure

| Directory | Contents |
| --- | --- |
| `backend/` | Java 21, Spring Boot, Maven Wrapper, REST and WebSocket services, game rules, JUnit tests |
| `backend/scripts/` | Python 3 interactive and autonomous simulators |
| `mobile/` | React Native, TypeScript, Expo SDK 58 and Expo Router for iOS and Android |
| `mobile/tests/` | Node.js tests for session refresh ordering |

The backend controls game state and phase transitions. See [AGENTS.md](AGENTS.md) for role rules, verification history and development priorities.

## Run locally

Start the backend from the repository root:

```sh
cd backend
./mvnw spring-boot:run
```

The backend listens on port 8080. From the repository root in a separate terminal, on macOS:

```sh
cd mobile
npm ci
EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8080/api" npx expo start --lan
```

If Wi-Fi uses a different interface, use the computer's LAN IP address in `EXPO_PUBLIC_API_URL`. Connect the phones and computer to the same Wi-Fi network. Open the project in Expo Go using the QR code printed by Expo, then create a room and share its six-digit code with the other players. See the [mobile guide](mobile/README.md) for frontend checks.

## Automated tests

Run these from the repository root:

```sh
(cd backend && ./mvnw clean test)
(cd mobile && node --test tests/*.test.mjs)
(cd mobile && npx tsc --noEmit)
(cd mobile && npx eslint src)
```

## Simulators

**Interactive.** Start the backend on port 8080 and create a room on a phone with space for the host and bots. Run the script and enter the room code. It adds five bots by default. Start each game or rematch on the phone.

```sh
python3 backend/scripts/simulate_players.py
```

The simulator keeps the bots for rematches and can resume an active game
after a restart. Use `--bots 3` through `--bots 19` to choose the count,
`--skip-discussion` for automatic skip votes, and `--no-confirm-roles` or
`--no-confirm-morning` to exercise the server timers. See
[AGENTS.md](AGENTS.md) for local session storage and recovery limits.

**Autonomous.** Run a separate backend instance for the full integration matrix. In one terminal from the repository root:

```sh
cd backend
./mvnw spring-boot:run '-Dspring-boot.run.arguments=--server.port=18080 --server.address=127.0.0.1'
```

In another terminal from the repository root:

```sh
python3 backend/scripts/simulate_full_game.py --suite --seed 20261127
```

The suite runs 12 games including same-room rematches, with normal phase durations. The seed controls bot choices. The server randomly assigns roles.

## Praktično testiranje uloga na telefonu

Razvojni testni backend koristi profil `role-testing` i port **8082**.
Expo koristi port **8083**. Standardna aplikacija može nezavisno da radi
na portu **8080**. Radi iz `~/Documents/MAFIJA` i poveži MacBook i telefon
na istu Wi-Fi mrežu.

### Terminal 1 — razvojni backend

```sh
cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:test-run -Dspring-boot.run.main-class=com.mafija.roletesting.RoleTestingApplication
```

Pokretač i kontrolisana raspodela nalaze se u Maven testnim izvorima.
Pokretač učitava lokalnu postavu vezanu za ID sobe, domaćina i svih igrača.
Standardni `spring-boot:run` i produkcijski JAR koriste redovnu raspodelu.
Sobe na razvojnom backendu zahtevaju pripremljenu postavu pre starta.
Pravila raspodele proverava server prema [GAME_RULES.md](GAME_RULES.md).

### Terminal 2 — Expo Go na iPhone-u ili Androidu

```sh
cd ~/Documents/MAFIJA/mobile
npm ci
EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8082/api" npx expo start --lan --port 8083 --clear
```

Ako Wi-Fi nije na `en0`, upiši stvarnu LAN IP adresu MacBook-a.
Otvori QR kod u Expo Go. Kreiraj novu sobu kao **Tester**, sa kapacitetom
najmanje prema tabeli. Sačekaj da simulator potvrdi pripremu, pa pritisni
**Pokreni partiju** na telefonu. Uloga se otkriva na postojećem ekranu.

### Terminal 3 — scenario i botovi

Zameni `123456` kodom iz lobija i izaberi odgovarajući JSON iz tabele.

```sh
cd ~/Documents/MAFIJA
python3 backend/scripts/simulate_role_testing.py --room 123456 \
  --config backend/scripts/role_testing_scenarios/01-cleaner-detective.json
```

| JSON fajl | Igrača | Uloga na telefonu | Prvi potez i očekivanje |
| --- | ---: | --- | --- |
| `01-cleaner-detective.json` | 5 | Detektiv | Istraži `Partner`. Čistač ga prikriva i nalaz je negativan. |
| `02-framer-detective.json` | 4 | Detektiv | Istraži `Civil`. Falsifikator ga označava i nalaz je pozitivan. |
| `03-informant-history.json` | 5 | Doušnik | Istraži `Doctor`. Ujutru dobijaš njegovu ulogu. Otvori privatnu karticu uloge kasnije ili posle ponovnog povezivanja za isti nalaz. |
| `04-journalist-same-team.json` | 4 | Novinar | Uporedi `Civil` i `Doctor`. Pripadaju istom timu. |
| `05-journalist-different-teams.json` | 4 | Novinar | Uporedi `Mafia` i `Civil`. Pripadaju različitim timovima. |
| `06-journalist-concealed-mafia.json` | 5 | Novinar | Uporedi `Partner` i `Civil`. Pripadaju različitim timovima iako je `Partner` prikriven. |
| `07-all-four-roles.json` | 8 | Čistač | Prikrij `Informant`. Ostale tri nove uloge igraju kao botovi. |
| `08-rematch-reconnect.json` | 7 | Falsifikator | Označi `Doctor`. Botovi glasaju za `Civil`. Sačekaj kraj partije, pokreni revanš u istoj sobi i proveri ponovno povezivanje. |

| JSON za blokade | Igrača | Uloga na telefonu | Prvi potez i očekivanje |
| --- | ---: | --- | --- |
| `09-hypnotist.json` | 4 | Hipnotizer | Hipnotiši `Detective` i glasaj za `Civil`. Detektiv ne dobija nalaz. |
| `10-jailor-protects.json` | 5 | Tamničar | Zatvori `Civil`. Mafija ga ne eliminiše i Telohranitelj preživljava. |
| `11-mutual-blocks.json` | 4 | Tamničar | Zatvori `Hypnotist` dok on cilja tebe. Njegova hipnoza i glas ne važe. |
| `12-hypnosis-prevents-jail.json` | 4 | Hipnotizer | Hipnotiši `Jailor` koji bira trećeg igrača i glasaj za `Civil`. Napad prolazi. |
| `13-jail-prevents-hypnosis.json` | 4 | Tamničar | Zatvori `Hypnotist` dok on cilja Detektiva. Detektiv dobija nalaz. |
| `14-independent-blocks.json` | 5 | Tamničar | Zatvori `Detective`, dok Hipnotizer blokira Doktora. Obe akcije su blokirane. |
| `15-hypnotized-bodyguard.json` | 4 | Hipnotizer | Hipnotiši `Guard` i glasaj za `Civil`. Telohranitelj ne preuzima napad. |
| `16-excluded-mafia-vote.json` | 6 | Tamničar | Zatvori `Cleaner`. Računa se samo glas drugog mafijaša, a Detektiv dobija neizmenjen nalaz. |
| `17-locked-runoff.json` | 7 | Tamničar | Zatvori `Cleaner`. Samo `Civil A` i `Civil B` ulaze u dodatni krug. Tvoj izbor ostaje zaključan. |
| `18-hypnotized-journalist.json` | 4 | Hipnotizer | Hipnotiši `Journalist` i glasaj za `Civil`. Novinar ne dobija nalaz. |

| JSON za napade | Igrača | Uloga na telefonu | Prvi potez i očekivanje |
| --- | ---: | --- | --- |
| `19-sheriff-correct.json` | 4 | Šerif | Napadni `Mafia`. Ujutru stradaju `Mafia` i mafijaška meta `Civil`. |
| `20-sheriff-penalty.json` | 4 | Šerif | Napadni `Civil`. Šerif strada uprkos Doktorovoj zaštiti. |
| `21-sheriff-blocked.json` | 4 | Šerif | Napadni `Civil`. Hipnoza sprečava i napad i kaznenu smrt. |
| `22-serial-independent.json` | 4 | Serijski ubica | Napadni `Doctor`. Mafija napada `Civil` i oboje stradaju. |
| `23-shared-target-bodyguard.json` | 5 | Serijski ubica | Napadni `Civil`. Telohranitelj preuzima oba napada i strada jednom. |
| `24-serial-shield.json` | 4 | Serijski ubica | Ostavi izbor prazan. Mafija troši tvoj štit. |
| `25-doctor-saves-shield.json` | 4 | Serijski ubica | Ostavi izbor prazan. Doktor sprečava napad i štit ostaje dostupan. |
| `26-jailor-saves-shield.json` | 4 | Serijski ubica | Tamničar sprečava napad i štit ostaje dostupan. |
| `27-mutual-draw.json` | 4 | Serijski ubica | Napadni `Civil`, preskoči dnevnu eliminaciju i druge noći napadni `Mafia`. Preostala dva igrača stradaju i partija je nerešena. |
| `28-serial-victory.json` | 4 | Serijski ubica | Napadni `Civil`, preskoči dnevnu eliminaciju i druge noći napadni `Sheriff`. Pobeđuješ kao poslednji živi. |

| JSON za Dželata | Igrača | Očekivani ishod |
| --- | ---: | --- |
| `29-executioner-day-win.json` | 4 | Tester dobija Dželata i tajnu metu `Target`. Preskoči dnevni glas. Ostali izglasavaju metu i Dželat pobeđuje. |
| `30-executioner-transforms.json` | 4 | Mafija noću eliminiše metu. Tester vidi privatnu poruku, postaje Luda i pobeđuje kada ga ostali izglasaju. |
| `31-executioner-dies-first.json` | 4 | Mafija prvo eliminiše Dželata. Kasnije izglasavanje mete ne donosi posebnu pobedu. |
| `32-executioner-simultaneous-deaths.json` | 4 | Dželat i meta stradaju iste noći. Transformacije nema. |
| `33-executioner-reconnect-rematch.json` | 4 | Vrati se u aplikaciju tokom jutarnje faze posle transformacije. Posle pobede Lude započni revanš sa svežim stanjem. |

Za ove postavke pokreni simulator sa odgovarajućim `--config` fajlom.
Opcioni `executionerTarget` u razvojnom JSON-u zadaje nadimak validnog
gradskog igrača. Kada nije zadat, server nasumično bira metu. Završni
ekran prikazuje početnu i konačnu ulogu svih igrača, a tajna meta i
privatni nalazi ostaju dostupni samo kroz privatne odgovore.

| JSON za oživljavanje i Mimica | Igrača | Očekivani ishod |
| --- | ---: | --- |
| `34-priest-revives-town.json` | 5 | Preskoči prvi dnevni glas. Druge noći oživi `Target`. |
| `35-priest-revives-mafia.json` | 6 | Druge noći oživi `Mafia A`, kojeg je prethodne noći eliminisao Šerif. |
| `36-priest-block-and-retry.json` | 5 | Druge i treće noći izaberi `Target`. Hipnoza blokira prvi pokušaj, a naredni uspeva. |
| `37-priest-dies-while-reviving.json` | 5 | Oživi `Target` druge noći. Oživljavanje uspeva dok Sveštenik strada. |
| `38-priest-revives-executioner.json` | 5 | Oživi `Target` druge noći. Vraća se kao Civil. |
| `39-mimic-random-target.json` | 5 | Ostavi izbor prazan. Server dodeljuje validnu tajnu metu. |
| `40-mimic-inherits-town.json` | 5 | Izaberi `Target`. Ujutru preuzimaš njegovu ulogu Doktora. |
| `41-mimic-inherits-mafia.json` | 4 | Izaberi `Target`. Ujutru postaješ Mafijaš. Glasaj za `Sheriff` i potom proveri revanš. |
| `42-mimic-day-transformation.json` | 5 | Izaberi `Target` i preskoči dnevni glas. Preuzimaš njegovu ulogu u rezultatima glasanja. |
| `43-mimic-revives-original.json` | 5 | Izaberi `Target`. Kada postaneš Sveštenik, oživi ga naredne noći. Vraća se kao Civil. |
| `44-mimic-silencer-partner.json` | 6 | Izaberi `Target`. Preuzimaš ulogu Kurve i njenog postojećeg partnera. |
| `45-revival-defers-town-win.json` | 6 | Druge noći oživi `Mafia A` dok poslednji živi mafijaš strada. Grad još ne pobeđuje. |
| `46-mimic-inherits-spent-revival.json` | 5 | Izaberi `Target`. Druge noći preuzimaš Sveštenika sa potrošenim oživljavanjem. |
| `47-revived-serial-spent-shield.json` | 5 | Treće noći oživi `Target`. Serijski ubica se vraća bez potrošenog štita. |

Na telefonu potvrdi jutarnje rezultate i preskoči eliminacioni glas
kada treba doći do sledeće noći, osim kada scenario navodi konkretan
glas. Razvojni JSON može zadati botovske poteze narednih noći preko
`laterNight`, gde je ključ broj runde. `repeatDayVotes` ponavlja
zadate dnevne glasove u narednim rundama.

U scenariju 24 Serijski ubica ujutru vidi privatnu poruku
„Tvoj štit je potrošen!“ i posle ponovnog povezivanja tokom iste
jutarnje faze. Scenariji 25 i 26 ostavljaju štit dostupnim, pa se
poruka ne pojavljuje. Privatna kartica i dalje prikazuje trenutno stanje
štita. Poruka ne iznosi podatke o napadaču ni napadu.

Blokirani igrač tokom jutarnjih rezultata dobija privatnu poruku
„Tvoja noćna sposobnost je blokirana.“ ako je imao validan noćni izbor
ili mafijaški glas. Poruka je dostupna i posle ponovnog povezivanja
dok traje ista jutarnja faza. Ne prikazuje se tokom dodatnog mafijaškog
glasanja i ne navodi uzrok ili izvor blokade. U scenariju 17 samo
zatvoreni mafijaš dobija poruku za svoj isključeni glas.

Možeš zadati postavu i u komandnoj liniji. U ovom primeru telefon dobija
Čistača, a botovi dobijaju uloge redom pod imenima `Bot 01`, `Bot 02` itd.

```sh
python3 backend/scripts/simulate_role_testing.py --room 123456 \
  --human-name Tester --human-role CLEANER \
  --bot-roles MAFIOSO DETECTIVE CIVILIAN DOCTOR
```

U sopstvenom JSON-u `human` i svaki član liste `bots` imaju `nickname`
i `role`. Opcioni `seed` menja determinističke izbore. Opcioni
`firstNight` mapira nadimak bota na tip akcije i listu nadimaka meta.
Prazna lista preskače tu akciju prve noći. Opcioni `firstDayVotes` mapira nadimak bota na dnevnu metu ili na `null` za preskakanje. Botovi automatski potvrđuju
faze, pokušavaju da preskoče diskusiju i glasaju.

Za restart simulatora pritisni Ctrl+C i ponovi komandu sa istim kodom
i postavom. Botovi zadržavaju sesije i već prihvaćene noćne izbore.
Revanš pokreni na telefonu. Ako je proces prekinut između serverske
prijave bota i čuvanja njegove sesije, koristi novu sobu. Simulator
odbija ponovno prijavljivanje igrača čiju sesiju ne može da povrati.
Restart backenda briše sobu iz memorije.

Lokalne postave su u `~/.local/state/mafija-role-testing/rooms`, a
privatne sesije botova u susednom direktorijumu `sessions`. Za drugu
lokaciju, postavi `MAFIJA_ROLE_TEST_DIR` jednako u terminalima 1 i 3.
`--state-dir` zasebno podešava direktorijum sesija. Pokretač nema HTTP
rutu za dodelu uloga. Telefon i botovi koriste redovne autentifikovane rute.

Zasebna HTTP provera svih 51 scenarija koristi isti razvojni backend
i kreira sopstvene testne sobe.

```sh
cd ~/Documents/MAFIJA
python3 backend/scripts/verify_role_testing.py
```

Praktični [plan testiranja](MANUAL_TEST_PLAN.md) pokriva svih
19 uloga, iPhone i Android, dodatne krugove i grupnu partiju.
Proširena automatizovana matrica koristi stvarne aplikacione HTTP rute
preko MockMvc-a, kontrolisani sat i tri stvarne loopback WebSocket veze.

```sh
cd backend
./mvnw -Dtest=ExpandedReleaseIntegrationTest test
```

Prošlo je 520 backend i 22 frontend testa, kao i 51 razvojni i 12
standardnih HTTP scenarija. Proširena matrica ima
13 testova, uključujući oba toka Kurvine transformacije. Zasebna HTTP
provera potvrdila je da Gradonačelnik preživljava prvu noć u novoj
postavi i daje dva glasa izabranoj meti. TypeScript, ESLint, Expo export
za iOS, Android i web, Python provere i `git diff --check` su prošli.
Provereno je i da produkcijski JAR ne sadrži razvojni pokretač,
konfiguraciju za dodelu testnih uloga ni razvojne scenarije.

### Rezultat praktičnog testiranja v0.2.0-alpha

Na iPhone-u je prošlo svih **25 od 25** pojedinačnih blokova, uključujući
naknadnu praktičnu proveru Gradonačelnikovog dvostrukog glasa.
Fizičko Android testiranje i grupna partija sa stvarnim igračima nisu
izvršeni za ovo izdanje. Odloženi su za v0.3.0-alpha.

Jutarnji rezultat prikazuje poruku o tajnosti uloge u jednini ili
množini, prema broju eliminisanih. Kurva po prelasku u Mafijaša dobija
privatno obaveštenje u jutarnjim rezultatima ili rezultatima glasanja.
Poruka je dostupna pri ponovnom povezivanju tokom iste faze rezultata.
Obe ciljane praktične regresione provere prošle su na iPhone-u.

## Current limitations

- Rooms and games live in backend memory. A backend restart clears them.
- Local play requires network access to the development backend. Production hosting and persistent room storage are still planned.
- Secure session restoration depends on the room still existing. Reopening the app and temporary Wi-Fi loss were tested on iPhone with bots. Physical Android checks remain pending. Dedicated foreground timer resynchronization checks are tracked separately.


### Otvorene praktične provere

Fizički Android, grupna partija sa stvarnim igračima i sinhronizacija
CUSTOM izmena na više fizičkih uređaja ostaju otvoreni. Evidencija i
ponovljivi koraci su u [planu manuelnih provera](MANUAL_TEST_PLAN.md).

### Redosled narednih izdanja

| Verzija | Obim |
| --- | --- |
| v0.4.0-alpha | Audio, muzika, atmosfera, zvučni efekti i narator. [Tehnička specifikacija](V0_4_SPECIFICATION.md) |
| v0.4.1-alpha | Funkcionalni Cinema Party TV za LAN sa postojećim identitetom aplikacije i potvrđenim Cinema Controller Mode-om. Etapa I je završna provera lokalnog kandidata. [Specifikacija](docs/CINEMA_PARTY_TV_SPECIFICATION.md) · [Pokretanje grupne partije](docs/CINEMA_PARTY_LAN_GUIDE.md) · [Release notes](docs/RELEASE_NOTES_V0_4_1_ALPHA.md) |
| v0.5.0-alpha | Kompletan UI/UX redizajn mobilnog i TV klijenta, tutorijal i šira integracija QR kodova. Etape A i B su vizuelno odobrene, a etapa C je fizički potvrđena sa 8/8. Etape D–H imaju lokalne checkpoint-e. Korisnik je odobrio svih 11 stavki etape I i prethodnih dorada. [LAN kandidat i završne provere](docs/RELEASE_NOTES_V0_5_0_ALPHA.md) · [Kako se igra i dosijei uloga](docs/V0_5_MOBILE_HELP.md). [Mobilni Design System](docs/V0_5_MOBILE_INVESTIGATION.md) · [Specifikacija etape A](docs/V0_5_CINEMA_INVESTIGATION.md) · [UI/UX backlog](UI_UX_BACKLOG.md) |
| v0.6.0-alpha | Etapa B je vizuelno odobrena. Ilustracije svih 19 uloga, karte Criminal Dossier i privatni Cinematic Flip imaju lokalne checkpointove C–E. Objedinjeni fizički pregled C–E, nativne ikone i splash ostaju otvoreni. F je naredna etapa po odobrenju. [Specifikacija A–J](docs/V0_6_SPECIFICATION.md) · [Evidencija ilustracija](docs/V0_6_ROLE_ILLUSTRATIONS.md) |
| v0.7.0-alpha i kasnije | Javna infrastruktura i dalji razvoj prema postojećem planu |
| v1.2 | Direktna Google Cast integracija. |

Etapa F završena je sa 14/14 fizičkih provera na iPhone-u i 159
prihvaćenih snimaka naracije. Etapa G je završena uz 27/27 manuelnih provera lokalnih audio podešavanja na iPhone-u. Etapa H je završena uz 34/34 fizičke provere sinhronizacije i oporavka
na dva iPhone-a. I obuhvata kompletnu fizičku regresiju, uključujući
Android i browser, a J izdanje v0.4.0-alpha.
[Plan završne regresije](docs/AUDIO_FINAL_REGRESSION_PLAN.md)
[Plan manuelnih provera](MANUAL_TEST_PLAN.md)

### Plan pripreme javne infrastrukture

Za v0.7.0-alpha planirani su životni vek i automatsko čišćenje soba,
autorizacija WebSocket pretplata, ograničavanje zahteva, produkcijski
HTTPS/WSS, merenje ponašanja pod sporim vezama i dodatno skeniranje
zavisnosti backenda i mobilne aplikacije.

`npm audit` je prijavio tri moderate zapisa iz istog Expo lanca
`expo → @expo/fingerprint → minimatch`. Najnoviji provereni
`@expo/fingerprint` 0.22.0 i dalje traži `minimatch ^10.2.6`,
dok je ispravka dostupna od 11.0.1. Prisilna zamena bi izašla iz
deklarisanog raspona. Zadržavamo postojeći SDK i lockfile dok ne
bude dostupna kompatibilna nadogradnja. Nalaz se odnosi na lanac
alata za fingerprint i nije potvrđeno da je dostižan iz partije.

### Završna pravila mafijaškog glasanja

Dodatna glasanja ograničena su na dva kruga od po 30 sekundi u svim
režimima. Drugi nerešen dodatni krug ili izostanak važećih glasova
završava noć bez mafijaškog napada, uz redovno razrešenje ostalih
akcija. Blokirani mafijaši tokom dodatnog glasanja vide iste kandidate
i mogu predati ili promeniti glas. Prikaz prenosi predate glasove,
a server isključuje blokirane glasove iz brojanja. Postojeće privatno
jutarnje obaveštenje ostaje na snazi.

HTTP scenariji 48–51 pokrivaju pobedu mete u prvom i drugom dodatnom
krugu, nerešen drugi dodatni krug i slučaj u kome se predaju samo
blokirani glasovi. U njima verifikator vodi glasove direktno preko API-ja
posle pripreme izolovane postave.
