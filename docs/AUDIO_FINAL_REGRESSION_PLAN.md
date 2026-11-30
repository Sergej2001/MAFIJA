# Etapa I — završna regresija v0.4 audio sistema

Korisnik je potvrdio svih šest kritičnih fizičkih provera na dva iPhone-a.
Detaljna fizička matrica ostaje otvorena prema rokovima ispod.

## Kritična provera za razvojni checkpoint v0.4-alpha

Ovo je aktivni fizički plan za prelazak na **planiranje** v0.4.1
Cinema Party TV. Detaljna matrica ispod ostaje plan za punu regresiju.
Rezultati etapa F, G i H i automatizovane regresije ostaju važeći.
Korisnik je na dva fizička iPhone-a potvrdio **6/6** stavki ove skraćene provere.

### Pokretanje na dva iPhone-a

Poveži Mac i oba iPhone-a na isti Wi-Fi. Pripremi Expo Go i odvojene
sesije. Koristi tri terminala. Portovi 18082 i 18083 odvajaju ovaj
test od postojećeg Role Testing servera i Metro-a na 8082 i 8083.

**Terminal 1 — razvojni backend.** Zapiši putanju koju komanda ispiše.
Trebaće i simulatoru u terminalu 3.

```sh
cd ~/Documents/MAFIJA/backend
export MAFIJA_ROLE_TEST_DIR="$(mktemp -d /tmp/mafija-checkpoint.XXXXXX)"
chmod 700 "$MAFIJA_ROLE_TEST_DIR"
printf '%s\n' "$MAFIJA_ROLE_TEST_DIR"
./mvnw spring-boot:test-run \
  -Dspring-boot.run.main-class=com.mafija.roletesting.RoleTestingApplication \
  '-Dspring-boot.run.jvmArguments=-Dmafija.role-testing.port=18082'
```

**Terminal 2 — Expo za oba telefona.**

```sh
cd ~/Documents/MAFIJA/mobile
LAN_IP="$(ipconfig getifaddr en0)"
if [ -n "$LAN_IP" ]; then
  EXPO_PUBLIC_AUDIO_SCENES=1 EXPO_PUBLIC_AUDIO_DIAGNOSTICS=1 \
    EXPO_PUBLIC_API_URL="http://${LAN_IP}:18082/api" \
    npx expo start --lan --port 18083 --clear
else
  printf '%s\n' 'Upiši IPv4 adresu Mac-a na aktivnom LAN interfejsu u LAN_IP.'
fi
```

Skeniraj isti QR kod na oba telefona. A kao `Tester` kreira novu
CUSTOM sobu za šest igrača. Postavi jednog mafijaša, Detektiva REQUIRED
i sve ostale specijaliste OFF. Rokovi su noć 60 s, diskusija 120 s,
glasanje 45 s. Otkrivanje uloga je uključeno, oba preskakanja isključena.
B ulazi kao `Observer`. Na oba telefona uključi lokalne audio
kategorije i vibracije. A u sobnom audio panelu daje saglasnost i
uključuje eksperimentalnu reprodukciju. Za ovaj uzorak A ostaje
jedini uređaj sa saglasnošću. Na početku postavi jezik naratora na SR.

**Terminal 3 — četiri bota.** Zameni putanju i šifru stvarnim vrednostima.

```sh
cd ~/Documents/MAFIJA/backend
export MAFIJA_ROLE_TEST_DIR=/tmp/mafija-checkpoint.ZAMENI
export MAFIJA_ROLE_TEST_PORT=18082
ROOM=123456
python3 scripts/simulate_role_testing.py --room "$ROOM" \
  --config scripts/manual_test_scenarios/audio-handoff-phases.json \
  --state-dir "$MAFIJA_ROLE_TEST_DIR/sessions"
```

Pokreni partiju tek kad je u lobiju šest igrača i simulator javi da
je soba spremna.

### Checklista

| Korak | Izvršenje i očekivanje | Status |
| --- | --- | --- |
| 1. Lobi i start | A čuje javnu scenu, B nema paralelni javni zvuk. Pokreni partiju, potvrdi obe karte i sačekaj srpsku noćnu najavu. | Prošlo |
| 2. Privatnost | Sačekaj kraj javne najave. B kao Detektiv bira i menja metu, zatim potvrđuje privatni izbor ako kontrola to nudi. Na A ne nastaje signal povezan sa radnjom. Na B izbor, potvrda i prikaz nalaza ne proizvode prepoznatljiv SFX ili vibraciju. Odvoji redovnu javnu jutarnju najavu od privatnog nalaza. | Prošlo |
| 3. Jezik i jačina | Tokom noći, posle SR najave, A prebaci sobnog naratora na EN. Sledeća javna najava koristi EN. U ličnom panelu A spusti muziku na 0%, vrati je na čujnu vrednost i promeni jačinu ambijenta posebno. Faza i tajmer nastavljaju, a promene se čuju samo na odgovarajućoj kategoriji. | Prošlo |
| 4. Završetak | Potvrdi jutro na oba telefona. Bot mafijaš uklanja Civil A. Sačekaj diskusiju, pa A i B glasaju za igrača `Mafia`. Proveri pobedu grada, odgovarajuću EN najavu i muzičku završnicu. | Prošlo |
| 5. Revanš | A vrati sobu u lobi. Proveri da je prethodna završnica prestala i da su ostali isti igrači, EN narator i lokalne jačine. Kada se simulator sam završi na povratku u lobi, ponovi komandu iz terminala 3 sa istom šifrom i direktorijumom. Pokreni revanš i proveri novi gameId, nove karte i aktuelnu scenu. Drugu partiju je dovoljno pokrenuti do prve čujne scene. | Prošlo |
| 6. Izlazak | Dok se na A čuje sobna scena, A potvrđuje napuštanje aktivne partije. Proveri povratak na početni ekran i prestanak sobne muzike, ambijenta i najava na A, uz dopuštenu lokalnu muziku početnog ekrana. B proverava da igra i dalje prikazuje važeću fazu. | Prošlo |

Po jednom tokom prve partije i revanša pročitaj samo javni gameId.
Pokreni komandu u zasebnom terminalu sa stvarnim kodom sobe i uporedi
dve prikazane vrednosti.

```sh
ROOM=123456
curl -fsS "http://127.0.0.1:18082/api/rooms/$ROOM" \
  | python3 -c 'import json, sys; print(json.load(sys.stdin)["gameId"])'
```

Ako neki korak odstupi, zabeleži korak, fazu, telefon i šta se čulo.
Posebno prijavi signal privatne radnje, paralelni javni zvuk, pogrešnu
ili ponovljenu najavu i sobni zvuk posle izlaska. Takav nalaz blokira
checkpoint dok se ne razjasni. Fizički kriterijum checkpointa je ispunjen.
Puna fizička regresija i objava izdanja imaju zasebne kriterijume.

### Otvorene provere i rokovi

| Odložena provera | Rok |
| --- | --- |
| Duga CUSTOM i tri uzastopne partije, kompletne fizičke CLASSIC i EXTENDED, širi uzorak šest završnica i handoff tokom dugih petlji | Pre objave punog v0.4.0-alpha audio izdanja. Ako se te provere nastave u v0.4.1, najkasnije pre njegove prve distribucije testerima. |
| Merenje nativne memorije i ponovljeno oslobađanje resursa | Pre prve distribucije v0.4.1 testerima. Ako skraćeni test pokaže zaostali zvuk ili ponovljiv rast resursa, istražiti pre checkpointa. |
| Kompletna fizička Android audio regresija | Pre prve distribucije koja Android navodi kao proverenu platformu za audio. Javna audio reprodukcija ostaje isključena do posebne potvrde. |
| Web proxy, browser sobna regresija i javni audio na webu | Pre prve integracione demonstracije Cinema Party TV ako bude zavisio od browser pristupa API-ju. Javni audio zahteva i fizičku proveru platformskih zaštita pre uključivanja. |

Dosadašnji web pokušaj potvrdio je samo da lokalni proxy prosleđuje
početnu stranicu Metro-a. Browser audio i sobni tok nisu završeni.
Standardni backend i dalje nema CORS dozvolu za odvojeni browser origin.
Na ovom Mac-u pronađeni su Xcode Command Line Tools bez `simctl`,
dok Android SDK i emulator nisu pronađeni u uobičajenom okruženju.
To ne blokira planiranje Cinema Party TV. Ako plan izabere browser kao
TV klijent, same-origin pristup postaje uslov za integracionu demonstraciju.

## Ponovna upotreba potvrđenih rezultata

C je potvrdila izolovani iOS pilot. E je potvrdila 19/19 provera efekata
i vibracija, F 14/14 provera naratora i prihvatljivost 159 aktivnih klipova,
G 27/27 provera podešavanja, a H 34/34 provera prenosa i oporavka na dva
iPhone-a. U I ponoviti kratke end-to-end uzorke na kandidatu za izdanje.
Punu matricu pojedinačne funkcije ponoviti kada se njen put reprodukcije
promenio, kada ciljna platforma tek ulazi u obuhvat ili kada uzorak padne.
[Potvrđeni rezultati](../MANUAL_TEST_PLAN.md)

## Uslovi i matrica

Zabeležiti Git hash, tip izvoza, model uređaja, OS i browser, broj
učesnika i LAN uslove. Koristiti odvojene sesije. Standardni backend
koristiti za nedeterminističke kompletne igre, a Role Testing za
kontrolisane ishode i uloge. [Komande i kontrolisane postave](AUDIO_RECOVERY_TEST_PLAN.md)

| Provera | Izvršenje i očekivanje |
| --- | --- |
| CLASSIC | Odigrati kompletnu partiju kroz lobi, noć, diskusiju, glasanje i završnicu. Proveriti muzičke scene, ambijent, SFX, vibracije, govorne najave i nepromenjene rokove. |
| EXTENDED | Odigrati kompletnu partiju, uključujući mafijaški međukrug. Javni zvuk prati jednu logičku noć, uz zaštitu privatnih akcija i bez dodatne noćne najave. |
| CUSTOM | Proveriti kratak i dug rok, opcije preskakanja i otkrivanje uloga. Pri kratkim rokovima ostaje važeća scena, a zastarela najava se odbacuje. |
| Muzika i ambijenti | Proveriti promenu scene, spoj dugih petlji, nezavisno utišavanje i povratak u tekuću scenu. |
| Efekti, vibracije i lokalne preference | Uzorkovati javne prelaze i lokalne kontrole. Proveriti 0/100%, odvojene prekidače, reset, ponovno pokretanje i odsustvo privatnog zvuka i vibracija. |
| Narator i sobne preference | Proveriti srpski i engleski u igri, promenu jezika između rečenica, ducking i vraćanje nivoa. Domaćin upravlja jezikom i predlogom, a saglasnost i jačine zadržavaju svoj opseg. |
| Završnice | Na kontrolisanim postavama proveriti MAFIA, TOWN, SERIAL_KILLER, JESTER, EXECUTIONER i DRAW. Oba jezika moraju koristiti odgovarajući javni ishod i muzičku temu. Ponovo preslušati klipove samo ako se izvor promenio ili se pojavi greška. |
| Revanš i više partija | Ista soba kroz najmanje tri uzastopne partije. Proveriti novi gameId, očuvanje sobnog jezika i lokalnih preferenci, zaustavljanje starog reda i svežu reprodukciju. |
| Privatnost 19 uloga | Osloniti se na automatizovanu matricu svih uloga i kontrolisane noćne scenarije. Na uređajima uzorkovati mafijaški međukrug, tajne izbore, privatne nalaze i promene uloga. U slučaju sumnje proširiti proveru na svaki relevantan par uloga. |
| Sinhronizacija i oporavak | Ponoviti ključni prenos tokom muzike i govora, prekid mreže bez potvrde i zaključavanje. Istorijske najave se ne ponavljaju i samo jedan zvučnik reprodukuje javni zvuk. |
| Duga partija i resursi | U najmanje jednoj dužoj partiji sa više krugova zabeležiti memoriju i broj aktivnih plejera pri ulasku, posle više prelaza, pri revanšu i nakon napuštanja sobe. Ponoviti kroz tri partije. Očekivanje je oslobađanje starih plejera i odsustvo trajnog rasta broja plejera ili memorije kroz ponavljanja. |

## Android i web

Prvo testirati lokalnu reprodukciju na fizičkom Android uređaju i u
browseru uz postojeće zaštite. Android provera uključuje audio fokus,
pozadinu, zaključavanje, povratak i prekid mreže. Browser provera
uključuje eksplicitni korisnički gest, odbijeno pokretanje, promenu
taba, skriveni tab i brz povratak. Proveriti da igra, prikaz i privatnost
rade i kada zvuk ostane nedostupan.

Za eventualno uključivanje javnog zvuka potrebna je zasebna odluka
na osnovu fizičkih rezultata. U kontrolisanom testu kandidat mora
početi tek uz saglasnost, spremnost i važeću dozvolu, prestati pre
preuzimanja drugog uređaja pri gubitku fokusa, pozadini, skrivenom tabu
i isteku, i obnoviti samo aktuelnu scenu. Čujno preklapanje, zaostali
zvuk ili ponovno čitanje starog događaja blokiraju uključivanje na datoj
platformi. Izvoz paketa sam ne potvrđuje fizičku reprodukciju.

## Kriterijumi spremnosti za puno audio izdanje

- Kompletni backend, frontend, Python i relevantni HTTP testovi prolaze,
  zajedno sa TypeScript-om, ESLint-om, Expo exportom i proverom paketa.
- Kandidat za izdanje prolazi kompletnu igru u sva tri režima, svih
  šest završnica, revanš, fizički uzorak privatnosti i regresiju resursa.
- Javni zvuk ne menja tok ili rokove igre. U podržanim fizički proverenim
  scenarijima nema preklapanja ni istorijske najave.
- Aktivni audio katalog, veličina i atribucije odgovaraju izdanju.
  Dokumentacija navodi potvrđene platforme, otvorene scenarije i zaštite
  koje važe za nepodržanu javnu reprodukciju.
- Za interni LAN alpha obavezni su fizički iPhone integracioni uzorak,
  duga partija i tri uzastopne partije, bez reprodukcije tuđih privatnih
  događaja, preklapanja javnog zvuka ili zaostalih plejera. Sumnja na
  trajni rast resursa traži istragu pre izdanja.
- Javna reprodukcija na Androidu i webu može ostati isključena i
  dokumentovana uz jasno deklarisan iOS razvojni obuhvat. Ako fizičko
  merenje nativne memorije nije dostupno, evidentirati ograničenje
  merenja i eksplicitno potvrditi obuhvat izdanja. Uočeni gubici
  resursa ili problemi koji utiču na podržani iPhone tretiraju se
  kao mogući blokeri.
- Za eventualne neuspehe posebno se odlučuje da li blokiraju izdanje.
  Prelaz u J i objava izdanja zahtevaju odobrenje korisnika.

## Automatizovani rezultati etape I

- Prošlo je 583 backend, 136 frontend i 20 Python testova, kao i TypeScript, ESLint, Python provera sintakse i Expo export za iOS, Android i web.
- HTTP provere su prošle redosled audio dozvole i predaje, 16/16 standardnih CLASSIC i EXTENDED partija, 51/51 razvojnih scenarija, 4/4 razvojnih CUSTOM scenarija, standardni CUSTOM od kreiranja do revanša, obe konfiguracije opcija faza, prisustvo, odlazak i ponovno pridruživanje.
- Dekodirano je svih 199 produkcijskih audio fajlova, ukupno 11.251.355 B. Izvoz sadrži 79 aktivnih SR i 80 aktivnih EN najava.
- Testovi životnog ciklusa pokrivaju zastarelo učitavanje, oslobađanje plejera, uklanjanje listenera i tajmera i čišćenje redova između tri konteksta partije. Merenje nativne memorije i čujnog prestanka zvuka ostaje deo fizičke provere.

## Izvršni redosled fizičkih provera

Koristi dva iPhone-a A i B za javni zvuk. A je domaćin. Na oba uključi
odgovarajuće lokalne kategorije i razvojnu spremnost. A daje saglasnost,
B prihvata prvi zahtev i posle prebacivanja na A ostaje spremna rezerva.
Zabeleži scenario, fazu, vidljivog vlasnika zvuka i stvarni ishod.

### Obične CLASSIC i EXTENDED partije i tri uzastopne igre

U prvom terminalu pokreni standardni backend. U drugom pokreni Metro.
Ovi portovi služe kao primer odvojen od uobičajenih 8080 i 8081.

```sh
cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:run '-Dspring-boot.run.arguments=--server.port=18080 --server.address=0.0.0.0'
```

```sh
cd ~/Documents/MAFIJA/mobile
EXPO_PUBLIC_AUDIO_SCENES=1 EXPO_PUBLIC_AUDIO_DIAGNOSTICS=1 \
  EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):18080/api" \
  npx expo start --lan --port 8083 --clear
```

1. A kreira CLASSIC sobu za šest igrača i dodaje B pre simulatora.
   U trećem terminalu zameni kod sobe. Pokreni partiju na telefonu.
2. Zadrži ista četiri bota i dva telefona. Posle završnice pokreni
   revanš, odigraj drugu partiju, pa ponovi za treću. Zapiši redom
   tri različita gameId-a po tragu simulatora, bez kopiranja tokena.
   Proveri da se stari zvuk ne ponavlja i da lobi i početak nove
   igre imaju pripadajuću scenu. Posle treće partije napusti sobu.
3. Za EXTENDED otvori novu sobu za osam igrača. B ulazi pre
   simulatora. Odigraj partiju i otvori revanš. Ako nasumična postava
   ne proizvede mafijaški međukrug, uzorak zameni postojećom
   kontrolisanom postavom za dva dodatna kruga. Puna CLASSIC i
   EXTENDED provera koristi običnu automatsku dodelu.

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_players.py --room 123456 --bots 4 \
  --base-url http://127.0.0.1:18080/api/rooms
python3 scripts/simulate_players.py --room 654321 --bots 6 \
  --base-url http://127.0.0.1:18080/api/rooms
```

Komande za CLASSIC i EXTENDED pokreni odvojeno sa stvarnim kodovima
soba. Simulator ostaje aktivan tokom revanša. `Ctrl+C` ga zaustavlja.

### Duga CUSTOM partija i privatni uzorak

Pokreni postojeći razvojni backend i Expo sa portovima 8082/8083,
prema [komandama etape H](AUDIO_RECOVERY_TEST_PLAN.md#pokretanje-dva-iphone-a-sa-četiri-bota).
Ako Metro za obične partije koristi isti port, zaustavi ga pre
pokretanja Role Testing Metro-a. A kao `Tester` kreira CUSTOM sobu
za šest igrača. B ulazi kao `Observer`. Jedan mafijaš, Detektiv
REQUIRED, ostale specijalne uloge OFF, otkrivanje uključeno,
preskakanje diskusije isključeno i preskakanje eliminacije uključeno.
Rokovi su noć 60 s, diskusija 180 s i glasanje 60 s.

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_role_testing.py --room 123456 \
  --config scripts/manual_test_scenarios/audio-regression-long.json
```

1. Potvrdi uloge i jutarnje rezultate na oba telefona. Prve dve noći
   bot mafijaš ne bira metu, a prva dva dana botovi preskaču
   eliminaciju. A i B takođe biraju preskakanje. Ne preskači diskusiju.
   Očekuju se najmanje tri logičke noći.
2. Tokom prve noćne petlje B menja privatnu metu Detektiva. Javni zvuk
   nastavlja bez novih signala o radnji. Tokom druge noći prenesi javni
   zvuk A → B, pa proveri da li nova noćna scena ostaje aktuelna bez
   prethodne najave. Promeni jačinu i jezik između najava.
3. Treće noći bot cilja Civil A. Živi civilni botovi zatim glasaju za
   Mafiju. A i B glasaju za Mafiju. Sačekaj pobedu grada i proveri
   završnu temu i glas. Otvori revanš. Kontrolisani simulator sa dva
   telefona tada završava rad. Za novu kontrolisanu partiju koristi
   svežu sobu. Za tri istosobne partije koristi obični simulator.
4. Za kratak CUSTOM uzorak ponovi `custom-detective-short.json` po
   uputstvu iz manuelnog plana. Zasebno proveri ubrzano glasanje i
   da privatni nalaz ne pokrene javni zvuk. Za precizne ishode koji
   odstupaju od uzorka koristi postojeće kontrolisane scenarije.
   [Uputstvo za postojeće postave](../MANUAL_TEST_PLAN.md)

### iPhone — beleženje resursa

1. Sa istom verzijom Expo Go i istim uređajem zabeleži osnovno stanje
   na početnom ekranu. U dugoj partiji obeleži ulazak, noći 1–3, prenos,
   kraj, revanš i izlazak. Ponovi iste tačke kroz tri obične partije.
2. Koristi razvojni trag `native-play-called` i `native-release-called`
   za sled poziva. Trag ne broji svaki nativni objekat kreiran pre
   učitavanja. U testu simuliranog adaptera broj živih objekata je
   egzaktan samo unutar testa. Nemoj izjednačiti razliku logova sa
   nativnom memorijom ni sa brojem svih nativnih plejera.
3. Ako je dostupna JS heap dijagnostika, snimi stanje na istim tačkama.
   Nativnu memoriju posebno prati pomoću Xcode Instruments Allocations
   ili VM Tracker na odgovarajućem profilabilnom buildu fizičkog uređaja.
   Merenje Expo Go procesa označi kao memoriju celog host procesa.
   Koristi iste prozore mirovanja pre i posle svake partije i zabeleži
   Memory Footprint zasebno od živih alokacija i JS heap-a.
4. Očekivanje je da se posle napuštanja sobe i kraja fade-a ugase javni
   plejeri, a da se povratak na početni ekran ustali uz jedini lokalni
   izvor ako je muzika uključena. U stabilnim tačkama nema ponovljivog
   rasta kroz tri igre. Ako alat nije dostupan, zabeleži nedostajuće
   merenje. [Apple Instruments](https://developer.apple.com/documentation/Xcode/gathering-information-about-memory-use)

### Android — fizički lokalni audio

Koristi standardni backend i Expo komande iz obične partije. Otvori
aplikaciju na fizičkom Androidu, pokreni lokalnu muziku na početnom
ekranu, izazovi SFX otvaranjem menija i proveri lokalne vibracije.
Promeni svaku jačinu i probaj 0/100%, ugasi i ponovo pokreni aplikaciju.
Proveri ponašanje uz drugu audio aplikaciju, zaključavanje, pozadinu,
prekid veze i povratak. Zabeleži prestanak i nastavak stvarnog zvuka.
Android ostaje izvan javne dodele tokom ove provere. Trenutni
`mixWithOthers` režim prema Expo dokumentaciji na Androidu ne traži
audio fokus ni događaj gubitka fokusa, pa se taj signal ne može uzeti
kao zaštita za budući javni audio. [Expo Audio SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/audio/)

### Web — fizički browser

Pokreni standardni backend. Na Mac-u otvori browser preko:

```sh
cd ~/Documents/MAFIJA/mobile
EXPO_PUBLIC_API_URL=http://127.0.0.1:18080/api npx expo start --web --port 8084 --clear
```

U svežem profilu prvo učitaj stranicu bez gesta. Ako browser odbije
autoplay, igra i podešavanja treba da ostanu dostupni. Zatim izazovi
lokalni SFX klikom i proveri muziku po povratku na početni ekran.
Promeni jačinu, prebaci tab, sačekaj dok je skriven, vrati tab i osveži
stranicu. Proveri očuvanje preferenci, prestanak skrivenog zvuka i da
se posle povratka ne gomilaju plejeri. Zabeleži browser i njegovu
autoplay politiku. Javni audio ostaje isključen na webu.
[Autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)
· [Page Visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)

### Potvrđeno ograničenje web sobe

Standardni LAN JAR vratio je HTTP 200 na browser preflight za
`/api/rooms` sa web portom 8084, ali odgovor nema
`Access-Control-Allow-Origin`. Odvojeni Expo i API origin zato nisu
upotrebljivi za browser sobne zahteve pod uobičajenom browser zaštitom.
Lokalne audio provere iz prethodnog odeljka i dalje se mogu sprovesti.
Za sobnu web regresiju prvo odobriti same-origin razvojni proxy ili
usko ograničenu CORS konfiguraciju za eksplicitne razvojne origine.
Zatim proveriti kreiranje sobe, autentifikovane zahteve i obnavljanje
stanja. Javna audio dozvola ostaje zasebna odluka. Web sobna igra je
trenutno dokumentovano ograničenje ovog LAN kandidata.
