# Cinema Party TV — tehnička specifikacija v0.4.1

**Etape A–G implementirane · 1. decembar 2026.**

Polazna tačka je lokalni checkpoint `v0.4-alpha`
(`abd804e18b8d1898ac4afb58c7102e1a6f046d23`), grana
`feature/v0.4.1-cinema-party-tv`. Odluke etape A su odobrene. Detalji ugovora za naredne etape još se
razrađuju.

## 1. Proizvod i obuhvat

Cinema Party TV je opcioni LAN prikaz za CLASSIC, EXTENDED i CUSTOM.
Domaćin ga aktivira i opoziva iz telefonskog klijenta. Jedan upareni
Google Chrome na MacBook-u prikazuje igru na televizoru. Primarni put
je Screen Mirroring na Philips-u, a HDMI je alternativni put. Telefoni zadržavaju uloge, privatne akcije i glasanje.
TV sesija ima sopstveni identitet, van rostera, kapaciteta, kvoruma,
pravila prisustva igrača i prenosa domaćinstva.

Prikaz radi na srpskom i engleskom u 16:9, sa ciljnim rezolucijama
1920×1080 i 3840×2160. Koristiti krupan tekst, bezbedne margine, kontrast,
stabilan raspored i statički prikaz uz smanjeno kretanje. Fullscreen se
traži korisničkim gestom; običan prozor ostaje upotrebljiv. Duži nadimci
i roster od 20 igrača ne smeju sakriti fazu ili tajmer. Bootstrap,
uparivanje i greške imaju lokalizovane poruke. Audio ide iz browsera
preko izlaza izabranog u macOS-u. Screen Mirroring prikaz je potvrđen.
Fizički audio izlaz i HDMI ruta proveravaju se zasebno.

Van obuhvata su nativne Smart TV aplikacije, online multiplayer i
voice chat. Direktna Google Cast integracija planirana je za v1.2. Isključen Cinema režim zadržava
postojeći tok igre i zvuka.

## 2. Nalazi u checkpointu i izbor arhitekture

| Postojeće stanje | Posledica za TV |
| --- | --- |
| Backend vodi igru i rokove. `RoomResponse` nosi javni roster, podešavanja i gameId. Privatne akcije i izveštaji imaju zasebne autentifikovane rute. | Novi TV DTO je eksplicitna projekcija, sa sopstvenom autorizacijom. |
| `RoomWebSocketHandler` šalje signal `ROOM_UPDATED` pretplatnicima sa kodom sobe, bez TV autorizacije. | Prvi TV klijent koristi autentifikovani HTTP polling. Nema oslanjanja na ovu pretplatu za podatke, prisustvo ili potvrdu zaustavljanja. |
| `RoomAudioController` autentifikuje igrača. `RoomAudio` bira među igračima uz saglasnost, sveže prisustvo i READY. Dozvola traje 5 s uz obnavljanje, epoch, sequence i audio context. | Proširiti postojeći arbitar na tipizovane audio učesnike. TV dobija zaseban readiness i ovlašćenja. Audio lease ostaje jedinstven po sobi. |
| `RoomAudio.Scene` daje fazu, rok, broj smrti i oživljavanja, ishod glasanja i pobednika. Noćni rok prati i mafijaške međukrugove. | TV koristi posebnu, užu projekciju. Tajni međukrug ne resetuje javni prikaz niti generiše audio događaj. |
| `AudioManager`, `scenes.ts`, `narration.ts` i javni delovi audio efekata već upravljaju petljama i najavama. Expo adapter koristi nativni lifecycle. Javna reprodukcija je ograničena na uključeni iOS razvojni režim. | Ponovo koristiti audio logiku, kataloge i izvore, uz browser adapter. Postojeće Android i Expo web zaštite ostaju na snazi. |
| Odvojeni Expo web i LAN API origin padaju na browser preflight-u. | TV HTML, resursi i TV API moraju imati istu šemu, host i port. Same-origin je uslov za prvu browser integraciju. |

Odobren je mali odvojeni TV web klijent sa TypeScript-om i CSS-om.
On u build-u koristi zajedničke module koji ne zavise od React Native-a
i iste audio izvore. Web build sam pravi URL mapu resursa; nativni
`require()` katalog ostaje adapter za telefon. Bez kopiranja audio
fajlova u izvorni repozitorijum ili ponovnog generisanja klipova.
U LAN buildu backend servira TV statiku pod `/tv/` i API pod
`/api/cinema/`. U razvoju je dozvoljen loopback proxy koji prosleđuje
statiku i testni API na isti origin, uz izdvojene portove. Široka CORS
dozvola i javno izlaganje backend porta van pouzdane mreže su izvan plana.
Polazak od Expo web-a bi ponovo uveo mobilni routing, sesije, adapter i
platformske zaštite u površinu koja prikazuje samo javne podatke.

Granice modula su javni transport, projekcija prikaza, audio politika i
adapter reprodukcije. Budući Cast sender može ugovoriti novu receiver
sesiju, a Custom Web Receiver koristiti odobrenu javnu projekciju i
poseban adapter. Registracija, hosting, transport i uslovi pristupa
LAN serveru za Cast zahtevaju novu odluku i testiranje. AirPlay
mirroring u ovom obimu samo prenosi izlaz MacBook-a.
[Google Cast Web Receiver](https://developers.google.com/cast/docs/web_receiver)

## 3. Uparivanje, autorizacija i životni ciklus

1. Trenutni host, kroz postojeću autentifikaciju igrača, uključuje Cinema
   u lobiju ili tokom igre. Server otvara jedan zahtev za uparivanje
   vezan za identitet sobe i trenutnu generaciju Cinema režima.
2. Host privatno vidi jednokratni TV kod. Kod ima osam nasumičnih
   alfanumeričkih znakova bez dvosmislenih znakova, rok dva minuta,
   ograničenje po zahtevu, sobi i izvoru, i poništavanje pri izdavanju
   novog koda. TV unosi kod i host potvrđuje identifikovani pokušaj.
   Potrošnja koda i aktivacija jedne sesije su atomske. Javni QR služi
   isključivo pridruživanju igrača preko LAN URL-a i koda sobe.
3. TV dobija zasebnu nasumičnu autorizaciju od najmanje 128 bita.
   Predlog je neprozirni `HttpOnly`, `SameSite=Strict` cookie sa putanjom
   budućeg Cinema API-ja i zastavicom `Secure` na HTTPS-u. Server čuva
   digest i vezu sa sobom, generacijom režima i istekom. Mutacije
   proveravaju tačan Origin, metod i tip sadržaja. Odgovori sa sesijom
   i snimcima stanja imaju `Cache-Control: no-store`. Kod, cookie,
   tokeni, privatni podaci i sadržaj tela zahteva izostaju iz logova.
4. TV može preuzeti svoj snimak stanja i upravljati spremnošću i
   sopstvenom dozvolom. Svaka operacija proverava opseg i važenje
   autorizacije. TV nema igrački token, pristup drugim sobama, pravo
   starta, glasa, privatnog zahteva, uparivanja ili postavljanja zvuka.
   Provera uparivanja i upravljačke mutacije hosta važe pod bravom sobe.
5. Osvežavanje ili kratak prekid vraća prikaz dok TV autorizacija važi.
   Revanš zadržava TV sesiju, jezik i nivo sobe, ali menja gameId i audio
   kontekst. Rok je 30 minuta neaktivnosti i 8 sati apsolutno,
   uz čišćenje po isteku. Gubitak autorizacije, zatvaranje sobe, restart
   backend-a, ručni opoziv ili zamena TV-a zahtevaju novo uparivanje.
   Promena hosta poništava nedovršeno uparivanje; postojeći odobreni
   prikaz ostaje i samo novi host dobija upravljanje.
6. Pauza zvuka, deaktivacija Cinema režima i opoziv TV sesije su različite
   radnje. Kod deaktivacije autorizacija odmah prestaje, dok arbitar
   zadržava rok starog lease-a kao prepreku za drugog plejera dok ne
   istekne. Istek bezbednosnog roka ima prednost nad bržim fallbackom.
   Zdravi TV može ranije predati dozvolu tek posle potvrđenog lokalnog
   zaustavljanja i ograđene serverske predaje pre konačnog opoziva.

HTTP je odobren isključivo na kontrolisanom LAN-u i nosi rizik uvida i izmene
saobraćaja na mreži. Bezbednosni kriterijum za korišćenje van kontrolisanog
LAN-a uključuje HTTPS i zasebnu reviziju. Izbegavati spoljne skripte,
telemetriju i servise za generisanje QR koda.

## 4. Javni snimak, tajmeri i privatnost

Predloženi ugovor je verzionisan snimak sa `cinemaGeneration`,
`gameId`, rastućom `publicRevision`, `serverNow`, javnom fazom,
krugom, opcionalnim javnim rokom, objavljenim ishodima i sekvencom
javnog audio događaja. Prikaz i događaje izvesti iz autorizovanog
snimka pod istom bravom. Redni broj javnog događaja raste samo pri
odobrenoj javnoj promeni. Promene tajnih akcija, potvrda i privatnih
rezultata ne smeju uticati na payload, reviziju, ritam animacije ni
audio. Audio status ima zasebnu reviziju za ograde i spremnost.

| Faza | Sadržaj TV-a |
| --- | --- |
| Lobi | Kod i QR za igrače, javni roster, kapacitet i režim. Kod za TV se ne prikazuje. |
| Otkrivanje uloga | Neutralan uvod i javni rok. Bez karata i pojedinačnih potvrda. |
| Noć | Jedna scena po logičkoj noći sa velikim odbrojavanjem do osnovnog serverskog roka. Po isteku stoji na 0 s do sledeće javne faze. |
| Jutro | Objavljene eliminacije i oživljavanja. Imena i uloge samo u meri u kojoj su izričito javno objavljeni u tekućem režimu. Odlazak se ne pretvara u eliminaciju. |
| Diskusija i glasanje | Javno vreme faze, bez živih pojedinačnih glasova i privatnih akcija. |
| Ishod glasanja | Objavljen ishod i javno objavljena eliminacija samo kad postoji. Odvojeni su nerešeno glasanje i ishod bez eliminacije. |
| Završnica | Šest javnih ishoda i odgovarajuća scena. Od v0.5, kompletni završni dosijei se objavljuju pri autoritativnom završetku. Pravila otkrivanja pri eliminaciji ostaju važeća. |

Za sve ponovljene i zakašnjele odgovore proveriti generaciju, gameId,
redni broj i identitet zahteva. Predlog je jedan snapshot zahtev u letu
na oko jedne sekunde u vidljivom prozoru, uz povratak na svež snapshot
posle prekida. Tajmer prikazuje preostalo vreme na osnovu `serverNow`,
apsolutnog roka i monotonskog lokalnog sata, uz korekciju pri sledećem
snimku. Nula znači čekanje novog serverskog stanja. Zastareo prikaz
dobija oznaku prekida; TV nikada ne prelazi fazu samostalno. Skriveni
tab gasi audio spremnost i po povratku odmah čita stanje. Prvi snimak
posle prekida uspostavlja osnovu za tekuću scenu, bez istorijskih najava.

## 5. Audio dozvola i browser ponašanje

- Ključ učesnika je tip i stabilni ID igrača ili TV sesije. Komande
  uključuju sobu, audio context, gameId, instancu i sekvencu spremnosti.
  Zadržati revision, epoch, sekvencu obnove i postojeći istek od 5 s.
  Sekvence i opoziv proveravaju se server-side. Spremnost televizora
  meri se odvojeno od prisustva igrača.
- TV se prvo vidi bez zvuka. Eksplicitni klik **Uključi zvuk** pokušava
  otključavanje browser audio konteksta bez čujne najave. READY se
  šalje tek kad je TV odobren, vidljiv i audio kontekst zaista radi.
  Ako autoplay, kontekst ili izlaz zakaže, ekran ostaje funkcionalan i
  predaja telefonu ima prednost nad ponavljanjem pokušaja u petlji.
  [Autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)
  · [Page Visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)
- Predlog browser adaptera je Web Audio sa jednim zajedničkim izlazom
  za javne kanale, lokalnom monotonom ogradom i unapred zakazanim
  zatvaranjem izlaznog gain-a pre kraja server lease-a na vremenskoj
  osi AudioContext-a. Rok se obnavlja samo prihvaćenom dozvolom za
  istu generaciju. Pre nastavka suspendovanog konteksta izlaz ostaje
  zatvoren do nove dozvole. Gate mora obuhvatiti i izvore učitane
  posle promene konteksta. JavaScript timeout i `pagehide` služe kao
  dodatna zaštita. Običan timeout u skrivenom tabu sam nije dovoljan.
- Pri TV spremnosti i odobrenoj predaji server pokreće drenažu vlasnika.
  Novi vlasnik počinje tek nakon potvrde zaustavljanja prethodnog ili
  isteka ograđenog lease-a. Pri gubitku TV-a postojeći fallback bira
  saglasan, spreman, prisutan i platformski podržan telefon, sa
  prioritetom spremnog domaćina; bez kandidata partija ide u tišini.
  Kada se TV vrati tokom aktivne reprodukcije na telefonu, potreban je
  novi eksplicitni host zahtev za predaju. Time se izbegava prebacivanje
  pri kratkim prekidima. Prikaz se vraća automatski.
- Lokalni `pause` ili softverski RELEASE ne dokazuju fizičku tišinu na
  TV-u. Za HDMI i AirPlay meriti stvarni izlaz, uključujući bafer i
  slučaj kad browser ne vidi gubitak audio rute. Kvalifikovati svaku
  rutu zasebno. Ako kontrolisano gašenje i bezbedan razmak ne mogu da se
  potvrde, ta ruta koristi TV prikaz uz zvuk na telefonu. Za vreme
  prelaza prihvatljiva je pauza u javnom zvuku.
- Petlje ponovo pokreću aktuelnu scenu po sticanju dozvole. Uparivanje,
  handoff, reconnect i promena jezika postavljaju osnovu na poslednji
  viđeni događaj. Događaji u redu nose generaciju, kontekst, javnu
  sekvencu i rok. Stari događaji se odbacuju pri promeni konteksta;
  aktuelna rečenica završava na starom jeziku samo dok je dozvola
  važeća, sledeća koristi novi jezik. Nikad se ne reprizira propuštena
  najava. Koristiti postojeće mape, prioritete, ducking i SR/EN varijante.
- Host podešava javni jezik, master jačinu i nezavisne nivoe
  naratora, muzike, ambijenta i javnih efekata (0–100%). Master
  i nivoi kategorija važe i na fallback telefonu dok je Cinema aktivan.
  Jezik TV prikaza prati javni jezik nakon uparivanja. Lokalne
  preference i privatni UI efekti ostaju zasebni, uz postojeće ponašanje u tajnim fazama.
- Opoziv, skriven tab, promena sobe, revanš i gubitak dozvole trenutno
  zatvaraju izlaz i oslobađaju plejere, redove, rasporede, listenere i
  zastarela učitavanja. Koristiti ograničen keš dekodiranih resursa;
  ne dekodirati ceo katalog unapred. Ista lifecycle operacija može
  bezbedno da se ponovi. TV i telefon koriste isti serverski arbitar.

## 6. Granični scenariji

| Scenario | Očekivanje |
| --- | --- |
| Dva taba, paralelno uparivanje, istek koda ili obnova stare instance | Jedna prihvaćena TV sesija i jedna aktivna audio instanca; stari zahtev nema efekta. |
| Opoziv usred govora, prihvatanje u isto vreme ili stari host šalje komandu | Server odlučuje pod bravom. Stare revizije i ovlašćenja se odbijaju. |
| Skriven tab, gubitak Wi-Fi-ja, zatvaranje browsera, sleep Mac-a ili promena izlaza | Faze nastavljaju. Lokalna ograda i server lease štite predaju; u nedokazanoj audio ruti prikaz radi bez TV zvuka. |
| Telefon odlazi, diskonektuje se ili je eliminisan | Primeni postojeću audio podobnost i izbor rezervnog uređaja; eliminacija sama ne uvodi novo pravilo. |
| Zastareo snapshot, zakašnjeli audio fajl ili promena gameId-a | Stari prikaz ne vraća fazu. Fajl se oslobađa bez reprodukcije. Revanš ne zahteva novo uparivanje dok sesija važi. |
| Izlazak poslednjeg igrača ili restart servera | Sesija i sve buduće dozvole prestaju. TV prikazuje raskid, bez samostalnog uticaja na igru. |
| Noćni međukrug, privatni rezultat, smrt i oživljavanje u istoj noći | Samo odobreni javni ishod proizvodi vidljiv ili zvučni signal. |

## 7. Etape A–J

| Etapa | Ishod |
| --- | --- |
| A | Završena specifikacija i odobrene odluke. |
| B | Završen same-origin LAN prototip bez privatnih sesija i Chrome smoke test. |
| C | Završeni uparivanje, opoziv, kontrole hosta i izolovana TV autorizacija. |
| D | Uvedeni su javna projekcija, polling, tajmeri i igrački QR, uz automatizovane provere privatnosti. |
| E | Funkcionalan TV prikaz faza u postojećem vizuelnom identitetu aplikacije, fullscreen, 1080p/4K i SR/EN. Redizajn mobilnog i TV klijenta je u v0.5, a ilustracije, animacije, filmske scene i tranzicije u v0.6. |
| F | Završen Web Audio adapter, lokalna audio ograda i izolovani pilot sa originalnim katalogom. |
| G | Jedinstveni lease, fallback, reconnect, revanš, kontrole javnog zvuka i tiha instrumentalna muzika tokom diskusije. |
| H | Cinema Controller Mode, povratak na standardni prikaz, čišćenje resursa, regresije pod kvarovima i lokalna dijagnostika bez tajni. [Funkcionalni plan](#15-etapa-h--cinema-controller-mode) |
| I | Završna fizička integracija, uključujući Controller Mode, matricu režima i kvalifikaciju stvarnih audio izlaza. |
| J | Dokumentacija i odobrenje internog LAN izdanja na potvrđenim platformama. |

## 8. Plan testiranja i kriterijumi prihvatanja

1. **Backend i konkurentnost.** Testirati istek, jednokratnu upotrebu,
   pokušaje iz dve sobe i instance, pogrešan origin, opoziv, promenu
   hosta, revoke/renew i READY/UNAVAILABLE u oba redosleda, presek
   revoke/accept, reset i restart. Koristiti kontrolisani sat i dokaz
   da TV ne menja roster, broj glasova, fazu ili pravila. Automatizovati
   tvrdnju da u nijednom ispitivanom redosledu nema dve važeće dozvole.
2. **HTTP i privatnost.** Pokrenuti standardni JAR i TV build na jednom
   origin-u. Potvrditi da TV kredencijal nema pristup privatnim rutama
   i drugoj sobi. Za svih 19 uloga porediti snimke i audio događaje kod
   promena samo privatnih izbora, preskakanja, potvrde, nalaza i
   transformacije. Pregledati payload, logove, URL, keš, QR i animacije.
   Posebno testirati noćne međukrugove i odlazak bez otkrivanja uloge.
3. **Browser automatizacija.** Testirati blocked autoplay i korisnički
   gest, odbijeni ili suspendovani audio kontekst, skriveni tab,
   osvežavanje i povratak starih odgovora, tačno mapiranje šest ishoda
   na oba jezika, različit broj aktivnih SR/EN varijanti i odsustvo
   ponavljanja pri jeziku i revanšu. Testirati QR i prikaz sa 4 i 20
   igrača pri 1080p i 4K, bez preliva ključnih informacija. Odobreni
   prag za stabilni LAN je da vidljiv TV primeni javnu promenu u 2 s,
   a posle svežeg snimka odstupa od serverskog tajmera najviše 1 s.
4. **Fizički MacBook i TV, uz najmanje dva iPhone-a.** Prvo Chrome i
   Screen Mirroring; HDMI zasebno. Pokrenuti pune CLASSIC, EXTENDED
   i CUSTOM partije, uključujući noćni međukrug i revanš. Proveriti
   sinhronizaciju tajmera, jezik, jačinu, privatnost, stabilne petlje,
   predaju tokom muzike i govora, pad TV mreže, sleep, zatvaranje taba,
   opoziv i slučaj bez rezervnog telefona. Snimiti ili meriti fizički
   izlaz TV-a i telefona u istoj vremenskoj osnovi bez privatnog
   sadržaja. U svakom podržanom prelazu prethodni izlaz mora utihnuti
   pre novog, a rezervni nastaviti aktuelnu scenu bez stare replike.
   Bez dokaza o tišini ruta nije prihvaćena za javni TV zvuk.
5. **Resursi i celokupna regresija.** Najmanje tri uzastopne partije i
   jedna duga partija. Proveriti živu memoriju browsera, instance
   plejera, aktivne listenere i redove. Nativnu iPhone memoriju meriti
   zasebno na uređaju. Proveriti da nema upornog rasta nakon izlaska i
   ponovnog ulaska. Pokrenuti backend, frontend, Python, HTTP, build i
   integritet 199 postojećih audio fajlova, uključujući običnu igru sa
   isključenim Cinema režimom.

Rokovi checkpointa v0.4 ostaju važeći. Same-origin i browser sobna
regresija prethode prvoj Cinema integracionoj demonstraciji. Javna
reprodukcija na webu zahteva fizičku potvrdu. Duga i višepartijska
regresija, CLASSIC/EXTENDED, širi uzorak završnica i handoff tokom dugih
petlji dospevaju pre punog v0.4 audio izdanja ili najkasnije pre prve
distribucije v0.4.1 testerima ako se tamo nastave. Nativna memorija
dospeva pre prve distribucije v0.4.1 testerima. Kompletna Android
regresija dospeva pre distribucije koja Android navodi kao proverenu
audio platformu. Potvrđenih šest iPhone provera v0.4 čine osnovu,
bez pripisivanja tih rezultata TV klijentu.
[Plan završne regresije v0.4](AUDIO_FINAL_REGRESSION_PLAN.md#otvorene-provere-i-rokovi)

## 9. Zapis odluka etape A

Odobreni su zaseban TV klijent i same-origin Spring Boot distribucija,
sa lokalnim proxy-jem po potrebi. Referenca je Chrome na MacBook-u.
Kasnijom odlukom Screen Mirroring je postao primarni fizički put.
HDMI i stvarni audio izlazi kvalifikuju se odvojeno. HTTP važi
samo na kontrolisanom LAN-u. Van njega su potrebni HTTPS i dodatna
bezbednosna revizija.

Važe osam znakova i dva minuta za jednokratni kod, potvrda hosta,
ograničeni pokušaji, atomsko uparivanje i zasebna TV autorizacija.
Jedna TV sesija traje najviše osam sati ili do 30 minuta neaktivnosti.
Uparivanje radi i usred igre. Sesija preživljava promenu hosta i revanš,
a zamena uređaja je opoziva. Odobreni su javna projekcija, roster i
igrački QR sa rezervnim običnim kodom.

Hostov javni jezik i master i četiri jačine kategorija važe i na
Cinema fallback uređaju. Lokalne vrednosti telefona ostaju očuvane.
Po povratku konekcije prikaz se vraća automatski, a povratak zvuka traži
hostovu akciju. Za nepotvrđene audio rute dostupan je TV prikaz bez
javnog TV zvuka. Svi prethodni rokovi v0.4 ostaju.

**Cilj oporavka.** Na stabilnom LAN-u TV treba da prikaže javnu promenu
za najviše dve sekunde, uz odstupanje tajmera do jedne sekunde.
Kod neočekivanog gubitka TV-a cilj je obnovljen javni zvuk do sedam
sekundi ako je telefon već spreman. Preostali lease može potrošiti do
pet sekundi. Do približno dve sekunde tada ostaju za otkrivanje isteka,
zahtev i prihvatanje dozvole, bezbednosni razmak audio puta i početak
čujne reprodukcije. Ako se detekcija i istek preklapaju, ne treba ih
sabirati. Ako polling, učitavanje ili izlazni bafer utroše preostalo
vreme, cilj nije ostvariv u tom prelazu. Fizički meriti od prekida do
prvog čujnog zvuka sa spremnog telefona, uz odvojeno merenje poslednjeg
čujnog zvuka sa TV-a. Prijaviti svako prekoračenje i uzrok. Fizička
tišina ima prednost, bez skraćenja ograde radi dostizanja cilja.

## 10. Lokalno pokretanje etape B

Potreban je Node.js sa npm-om i Java 21. TV build se eksplicitno
generiše pre Maven pakovanja i profil ga smešta pod `static/tv/`
u JAR-u. Koristi `clean` pri promeni profila da prethodno generisani
resursi ne ostanu u `target/`.

```sh
cd ~/Documents/MAFIJA/tv
npm ci
npm run build

cd ~/Documents/MAFIJA/backend
./mvnw -Pcinema-tv clean package
java -jar target/backend-0.0.1-SNAPSHOT.jar --server.port=18082
```

Na istom MacBook-u otvori `http://127.0.0.1:18082/tv/` u Chrome-u.
Za drugi uređaj na kontrolisanom LAN-u zameni adresu LAN adresom
MacBook-a. Postojeća mobilna aplikacija koristi svoj uobičajeni
`EXPO_PUBLIC_API_URL` sa portom tog backenda. Razvojni web proxy ovde
nije potreban jer Spring Boot servira i ekran i zdravstvenu proveru.
Posle izmene TV izvora ponovi build i pakovanje, pa restartuj JAR.

U etapi B osnovni TV ekran pozivao je samo `GET /api/cinema/health` bez kredencijala.
Odgovor je `204 No Content`. Kad build nije uključen, TV ekran i
zdravstvena provera nisu dostupni. Etapa C koristi odvojene rute opisane
ispod.

### Rezultati etape B

- Chrome smoke na MacBook-u prošao je u viewportima 1920×1080 i
  3840×2160. HTML, CSS i JavaScript su učitani sa istog origin-a.
  Simulirani prekid health zahteva i oporavak promenili su status
  na ekranu. Mrežni trag sadrži samo statičke zahteve i javni health,
  bez privatnih ruta i kredencijala.
- JAR sa profilom sadrži TV statiku i standardnu konfiguraciju.
  Standardni JAR bez profila vraća 404 za TV ekran, resurse i health.
- Prošlo je 583 backend, 136 mobilnih i 20 Python testova, TypeScript,
  ESLint i HTTP audio i CUSTOM regresije nad JAR-om sa profilom.
- HDMI i AirPlay nisu fizički provereni u etapi B.

## 11. Etapa C – ugovor uparivanja

Koristi isti `cinema-tv` build i URL iz etape B. Na telefonu host u
lobiju ili tokom partije otvara **Cinema Party TV**, aktivira režim i
generiše kod. U Chrome-u na MacBook-u otvara prikazanu adresu i unosi
šestocifreni kod sobe i osmoznakovni TV kod. Host potvrđuje ili odbija
zahtev. Pri uspehu TV prikazuje samo kod povezane sobe. TV jezik se u
ovoj etapi bira na TV-u, a povezivanje sa sobnim javnim jezikom spada
u kasniju etapu kontrole reprodukcije.

| Ruta | Ugovor |
| --- | --- |
| `GET /api/rooms/{code}/cinema` | Samo trenutni host sa igračkim tokenom. Vraća stanje, privatni kod i njegov rok ili ID zahteva na čekanju, te serversko vreme. |
| `POST /api/rooms/{code}/cinema` | Ista ovlašćenja. JSON sa akcijom `ENABLE`, `DISABLE`, `ISSUE`, `REPLACE`, `APPROVE`, `DECLINE` ili `DISCONNECT`. Odobrenje i odbijanje traže aktuelni `attemptId`. |
| `POST /api/cinema/pair` | Same-origin JSON sa `roomCode` i `pairingCode`. Kod se odmah troši i odgovor `202` postavlja cookie za pokušaj. |
| `POST /api/cinema/session` | Same-origin prazan JSON objekat i TV cookie. Vraća stanje i samo kod sobe kada je autorizacija važeća. Ovo je i signal aktivnosti. |

Host i TV rute imaju `Cache-Control: no-store`. Odgovor na čitanje
opozvane sesije ne menja cookie, tako da zakašnjelo čitanje iz starog
taba ne može prebrisati kredencijal svežeg uparivanja. TV POST operacije traže
tačan Origin i JSON. Host POST sa browser Origin zaglavljem mora biti
same-origin. Nativni klijent bez tog zaglavlja koristi igrački token.
Cookie `mafija_tv` je host-only, `HttpOnly`, `SameSite=Strict`, sa
putanjom `/api/cinema` i atributom `Secure` kada se koristi HTTPS.
Cookie nosi oznaku sobe i nasumični 256-bitni kredencijal. Server čuva
digest. Rokovi autorizacije računaju se na serveru od potvrde, uz
najviše 30 minuta bez uspešnog zahteva i osam sati apsolutno.
Cookie traje do osam sati i dva minuta od pokušaja kako ne bi skratio
rok ako host potvrdi pred istek koda. Server i dalje odbija istekli
kredencijal. Kod ili zahtev važi dva minuta od izdavanja koda.

Po sobi je dozvoljeno 12 pokušaja u 60 sekundi, nezavisno od rotacije
koda. Ograničenje izvora je 20 pokušaja u fiksnom minutnom prozoru po
bucket-u adrese direktnog klijenta. Tabela je fiksne veličine. Adrese
koje dele bucket mogu deliti i limit. Ako se kasnije koristi razvojni
proxy bez dodatne integracije, njegovi klijenti dele adresu proxy-ja.
Paralelni pokušaji i host komande se obrađuju pod bravom sobe. Novi
kod poništava prethodni i pokušaj na čekanju. Zamena odmah opoziva
stari TV i izdaje nov kod. Diskonektovanje zadržava aktiviran Cinema
režim, a deaktivacija opoziva sesiju i zatvara uparivanje. Promena
hosta poništava kod i pokušaj. Odobreni TV ostaje kroz promenu hosta
i revanš. Zatvorena soba ili restart backenda poništavaju pristup.

Chrome tok je ponovljiv bez fizičkog TV-a. U izolovanom okruženju
pokreni prethodno generisan JAR i Chrome u odvojenim terminalima.
Komande koristi sa korena repozitorijuma:

```sh
java -jar backend/target/backend-0.0.1-SNAPSHOT.jar \
  --server.address=127.0.0.1 --server.port=18486
```

```sh
CHROME_PROFILE="$(mktemp -d /tmp/mafija-cinema-chrome.XXXXXX)"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless --remote-debugging-port=18491 --user-data-dir="$CHROME_PROFILE" about:blank
```

```sh
node tv/scripts/smoke-pairing.mjs
```

Za druge portove koristi `CINEMA_ORIGIN` i `CINEMA_CHROME_DEBUG`.
`CINEMA_SERVER_LOG` može pokazivati na log izdvojenog backend procesa
radi dodatne provere da se testni kredencijali ne pojavljuju u logu.
Skripta kreira privremene testne sobe, pa je pokreći na testnom JAR-u.

Prošlo je 591 backend test, uključujući osam novih testova životnog
ciklusa, 137 mobilnih i 20 Python testova, kao i TV build, mobilni
TypeScript, ESLint i Expo izvoz za iOS, Android i web. Postojeće audio
i CUSTOM HTTP regresije takođe su prošle. Chrome smoke je potvrdio SR/EN prikaz, uparivanje,
odbijanje, odobravanje, osvežavanje, zamenu, opoziv, zatvaranje sobe,
izolaciju soba, Origin, cookie, keširanje i odsustvo poverljivih
podataka u logu tokom testa. U etapi C nije sprovedena fizička provera
televizora.

## 12. Etapa D – javna projekcija

Pokretanje koristi iste komande i `cinema-tv` profil iz odeljka 10.
Nakon uparivanja iz odeljka 11, `/tv/` automatski prikazuje javni
lobi ili aktuelnu fazu. TV ostaje zasebni učesnik u autorizaciji i
nikada se ne dodaje u igrački roster.

### HTTP ugovor

`POST /api/cinema/snapshot` prima prazan JSON objekat, tačan Origin
i postojeći TV cookie. Zahtev je signal aktivnosti TV sesije. Odgovor
je `200 OK` uz `Cache-Control: no-store`. Nevažeći ili još uvek
neodobren kredencijal daje `401`, a pogrešan Origin daje `403`.
Provera sesije i presek stanja izvršavaju se pod istom bravom sobe.
Izvor zahteva ne može zadati sobu kroz payload, putanju ili query.

| Polje | Semantika |
| --- | --- |
| `schemaVersion` | Verzija ugovora, trenutno 1. |
| `cinemaGeneration` | UUID odobrene TV sesije. Isti kroz promenu hosta, reconnect i revanš. Novo odobrenje dobija nov UUID. |
| `publicRevision` | Rastući broj po sobi kada se dozvoljeni snimak razlikuje od prethodnog. Samo novo serversko vreme ne menja reviziju. |
| `audioSequence` | Rastući broj po sobi kada sledeći snimak otkrije nov javni kontekst igre, faze ili kruga. Nema reda istorijskih događaja. |
| `serverNow` | Serversko vreme za računanje prikazanog tajmera. |
| `state` | `roomCode`, `mode`, `capacity`, `gameId`, `phase`, `round`, `deadline`, `roster`, `morning`, `ballot` i `winner`. |

Roster nosi samo nadimak i javne oznake domaćina, stanja u igri i
konačnog odlaska. U sva tri režima, `state.deadline` u noći objavljuje
početni rok koji server utvrdi pri ulasku u tu noć. Privatne akcije,
potvrde i mafijaški međukrugovi ne menjaju rok, reviziju ni audio
sekvencu. Posle osnovnog roka TV prikazuje 0 s do javnog prelaza. Jutro sadrži objavljene eliminacije i
oživljavanja. Dnevni rezultat sadrži vrstu ishoda i dozvoljenu
eliminaciju. Postojeće pravilo otkrivanja uloge važi samo za stvarnu
eliminaciju, u odgovarajućem rezultatu ako je opcija uključena.
TV dobija završne dosijee isključivo uz autoritativni `GAME_OVER` i
odgovarajući `gameId`. Aditivno polje `state.finalDossiers` izostaje iz
aktivnih faza i lobija. Dosije sadrži samo nadimak, završnu ulogu,
završni tim i završni status. TV nema pojedinačne glasove, tajne
rezultate, izvor oživljavanja, mete, istoriju sposobnosti ili tokene u
projekciji. Svaki od šest ishoda ima zasebnu SR i EN oznaku.

### Polling i QR

Browser pokreće najviše jedan snapshot zahtev u letu, u redovnom
intervalu oko jedne sekunde. Za ponovnu primenu proverava identitet
zahteva, verziju ugovora, generaciju, javnu reviziju, audio sekvencu
i gameId. Monotonski lokalni sat meri interval od prijema serverskog
vremena do isteka javnog roka. Na nuli se prikazuje čekanje, dok samo
novi server snapshot može da promeni fazu. Prekid sakriva prethodni
prikaz i pokušava oporavak. Opoziv vraća TV na uparivanje. Obično
osvežavanje i revanš koriste važeću autorizaciju.

QR se generiše lokalno iz `mobile://join-room?roomCode=…`, a mobilni
ekran predpopunjava validan šestocifreni kod. Igrač i dalje unosi
nadimak i potvrđuje pridruživanje. Za okruženje bez registrovane
`mobile://` šeme, uključujući Expo Go, koristi se numerički kod
prikazan pored QR-a. QR ne sadrži TV kod, token ni autorizaciju i
prikazuje se samo u lobiju. Fizičko očitavanje kamerom ostaje
otvoreno. JavaScript za QR se pakuje sa TV klijentom (MIT).

### Provere

Komande iz etape C za `smoke-pairing.mjs` sada pokreću i stvarnu
CUSTOM partiju od lobija do završnice, početka revanša, osvežavanja
i opoziva. Uzorak testira osnovni noćni rok i odbrojavanje svih vremenski
ograničenih javnih faza, prekid i nastavak polling-a,
javni QR, rostere od 4 i 20 igrača i oba jezika. Preostali javni
ishodi su predstavljeni kontrolisanim testovima. Posebni JUnit
testovi porede snimke i brojače za svih 19 uloga, privatne potvrde,
međukrugove, transformaciju, objavljene smrti, oživljavanje i odlazak.
Frontend TV testovi proveravaju zastarele odgovore, stare gameId-jeve,
tačnost računanja vremena i sadržaj QR linka.

```sh
cd ~/Documents/MAFIJA/tv
npm ci
npm run build
node --test tests/*.test.mjs
```

Ova etapa koristi funkcionalni prikaz. Etapa E ga usklađuje sa mobilnim stilom. Filmske tranzicije su u v0.6.
Browser audio, kontrola javnog zvuka i handoff ostaju za kasnije etape.

Završne kolekcije imaju 627 backend, 138 mobilnih, 20 Python i
4 TV testa. Prošli su TypeScript, ESLint, TV build i Expo izvoz za
iOS, Android i web. Razvojna matrica je prošla 51/51 scenarija uloga
i 4/4 CUSTOM scenarija. U Chrome-u je odigrana prava CUSTOM završnica
pobedom grada, a prikaz svih šest pobednika na oba jezika dodatno je
proveren preko kontrolisanih snimaka stanja.
Standardna HTTP matrica završila je 16/16 CLASSIC i EXTENDED partija.
Prošle su i standardne provere audio mehanizma, CUSTOM opcija faza,
prisustva, odlaska i revanša. U Chrome instanci meren je najviše jedan
aktivan snapshot fetch, a uzorkovane javne promene i tajmer prošli su
pragove od dve i jedne sekunde na lokalnom testu. Provera razmaka u
izmenama je prošla.

## 13. Etapa E – TV interfejs i prva fizička provera

Vizuelni uzor je mobilni `Colors` katalog i postojeće lobby, game,
day timer i action kontrole. TV koristi istu tamnu osnovu, dnevnu i
noćnu pozadinu, zlatne naslove, svetli tekst i bordure kartica, sa
sistemskom sans-serif tipografijom. Fazni sadržaj i tajmer dobijaju
levu karticu, roster desnu, a igrački QR zasebnu karticu u lobiju.
Imena se prelamaju unutar kartice. Mobilni interfejs nije menjan.
Fullscreen dugme ulazi i izlazi na korisnički klik, ažurira tekst i
stanje posle izlaska preko Esc i zadržava običan prikaz ako browser
odbije zahtev. [Fullscreen API](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen)

Vizuelni roadmap važi za oba klijenta. v0.4.1 koristi postojeći
identitet, v0.5 donosi kompletan UI/UX redizajn, a v0.6 ilustracije,
animacije, filmske scene i tranzicije. Noć ostaje neutralna i bez
brojača. Projekcija, pravila privatnosti, autorizacija i audio opseg
ostaju u granicama etapa C i D.

### MacBook i Philips preko HDMI-ja

1. Spoji HDMI kabl, na Philips-u izaberi ispravan HDMI ulaz i u macOS
   Display Settings izaberi 1920×1080 ili 3840×2160 ako je dostupno.
   Za prošireni prikaz premesti Chrome prozor na Philips pre ulaska
   u fullscreen. Po potrebi proveri da ivice radne površine nisu
   odsečene zbog skaliranja na televizoru.
2. Poveži MacBook i telefon ili telefone na isti kontrolisani Wi-Fi.
   Proveri IPv4 adresu MacBook-a i koristi je isto u Metro konfiguraciji
   i pri otvaranju TV prikaza.

```sh
ipconfig getifaddr en0
```

U prvom terminalu izgradi TV i pokreni JAR:

```sh
cd ~/Documents/MAFIJA/tv
npm ci
npm run build

cd ~/Documents/MAFIJA/backend
./mvnw -Pcinema-tv clean package
java -jar target/backend-0.0.1-SNAPSHOT.jar --server.address=0.0.0.0 --server.port=18082
```

U drugom terminalu pokreni Expo. Ako je rezultat prethodne komande
prazan, umesto izraza iz komande upiši IPv4 adresu MacBook-a na
aktivnom LAN interfejsu.

```sh
cd ~/Documents/MAFIJA/mobile
LAN_IP="$(ipconfig getifaddr en0)"
EXPO_PUBLIC_API_URL="http://${LAN_IP}:18082/api" npx expo start --lan --port 18083 --clear
```

Na telefonu skeniraj Metro QR kroz Expo Go i napravi CLASSIC sobu za
četiri igrača. Na MacBook-u otvori TV prikaz:

```sh
open -a "Google Chrome" http://127.0.0.1:18082/tv/
```

Host uključuje Cinema Party TV, generiše kod i potvrđuje TV zahtev. Na više fizičkih telefona možeš
koristiti bilo koju kombinaciju telefona i botova koja popunjava sobu.
Za jedan telefon i tri bota zameni kod u sledećoj komandi.

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_players.py --room 123456 --bots 3 --skip-discussion \\
  --base-url http://127.0.0.1:18082/api/rooms
```

### Checklista za Philips

- [ ] Uđi u fullscreen, izađi dugmetom i ponovo probaj izlazak preko Esc.
- [ ] Sa udaljenosti sa koje ćete igrati pročitaj šifru sobe, najduže
  nadimke, fazu i tajmer. Proveri dostupne rezolucije i obe lokalizacije.
- [ ] U lobiju proveri QR i običan kod. Expo Go koristi običan kod.
  Na instaliranom buildu proveri da QR predpopunjava polje sobe.
- [ ] Odigraj partiju do kraja. Uporedi javne faze sa telefonom i proveri
  da noć odbrojava do osnovnog roka i da privatne akcije ne menjaju TV prikaz.
- [ ] Tokom vidljivog tajmera isključi i vrati mrežu browseru. Po
  povratku proveri aktuelnu fazu i tajmer. Pokreni revanš bez
  ponovnog uparivanja i na kraju opozovi TV kroz host panel.

HDMI koraci ostaju za alternativnu rutu. Screen Mirroring je sada primarni put. TV audio i audio
handoff su etape F i G. Provera čitljivosti na stvarnoj udaljenosti i
fizičko skeniranje QR koda ostaju otvoreni do korisničke potvrde.

### Lokalna galerija

Chrome smoke iz odeljka 11 može sačuvati PNG snimke. Postavi
`CINEMA_SCREENSHOTS` na lokalni direktorijum van repozitorijuma:

```sh
CINEMA_SCREENSHOTS="$(mktemp -d /tmp/mafija-cinema-review.XXXXXX)"
export CINEMA_SCREENSHOTS
node tv/scripts/smoke-pairing.mjs
open "$CINEMA_SCREENSHOTS"
```

### Automatizovana provera

Chrome je odigrao stvarnu CUSTOM partiju kroz sve javne faze i
revanš. Prošao je i fullscreen ulaz i izlaz dugmetom na oba jezika,
1080p i 4K sa 4 i 20 igrača i dugim nadimcima, proveru tajmera i
neutralne noći, reconnect i opoziv. Objavljene eliminacije, oživljavanje,
tri ishoda glasanja bez eliminacije i svih šest završnica prikazani
su i preko kontrolisanih javnih snapshotova. Sačuvano je 27 lokalnih
PNG snimaka. Uparivanje, zahtevi, dozvoljeni podaci i tačnost tajmera
prošli su istu regresiju kao u etapi D.

Završni rezultat je 789 uspešnih testova (627 backend, 138 mobilnih,
20 Python i 4 TV). Prošli su TypeScript, ESLint, TV build, Expo export
za iOS, Android i web i `git diff --check`. Standardna HTTP matrica
je prošla 16/16 partija, razvojna 51/51 scenarija uloga i 4/4 CUSTOM
scenarija. Prošle su i standardne provere audio mehanizma, CUSTOM
opcija faza, prisustva, odlaska i revanša.

## 14. Etapa F – browser audio

TV build direktno preuzima `AudioManager`, preferencije, mapiranje
scena, dvojezičnu naraciju i javne efekte iz mobilnih izvora. Dve
reference na mobilne tipove prilagode se pri generisanju browser
modula. Mobilni Expo adapter i postojeće podrazumevano ponašanje
ostaju isti. TV koristi opcioni filter dostupnosti trake, tako da ne
pokušava da učita ranije isključeni žamor bara.

Build izvlači putanje iz postojećih kataloga, proverava podudarnost
sa listom aktivne naracije i kopira **199 originalnih M4A fajlova**
pod `/tv/audio/`. U repozitorijumu ostaje jedan skup izvora. Postoji
159 naracija, 25 efekata i 15 muzika i ambijenata. Pilot koristi samo
postojeće javno mapiranje faza i sintetičke javne događaje. Običan TV
ekran i stvarna partija nemaju vezu sa browser reprodukcijom. Iz
standardnog JAR-a izostavljene su pilot stranica i njena ulazna skripta.

### Lokalna dozvola i resursi

- Eksplicitni browser gest poziva `AudioContext.resume()`. Odbijeni ili
  predugi zahtev ostavlja izlaz zatvoren. Skriven tab, suspendovanje i
  zatvaranje prekidaju reprodukciju. Posle skrivanja ili suspendovanja
  potreban je novi gest.
- Svi kanali prolaze kroz odvojene jačine, zajednički master i jedan
  izlazni gain koji je podrazumevano nula. Kontrolni izvor dozvole
  dobija stop termin na satu AudioContext-a pre nego što se poveže
  sa gain-om. Svaka obnova ima sopstveni stop termin. Preklopljeni
  kontrolni signali ograničavaju se na jedan, bez pojačavanja miksa.
  Prozor je najviše pet sekundi, skraćen za najmanje 80 ms ili za
  veći prijavljeni izlazni i obradni period uz dva render kvanta.
  Ovo je konzervativni softverski budžet, bez potvrde stvarnog HDMI
  ili AirPlay bafera. [Web Audio API](https://www.w3.org/TR/webaudio/)
- Opoziv odvaja kontrolne izvore, abortira zahteve i oslobađa plejere
  i redove. Dekodiranje koje browser završi posle opoziva ne može
  stvoriti plejer ni popuniti keš. LRU ima najviše 12 stavki i 64 MiB
  dekodiranih podataka. Aktivni plejeri drže svoje bafere dok traju.
  Nema dekodiranja unapred. Pri zatvaranju stranice gasi se AudioContext.
  [decodeAudioData](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData)
- Promena jezika utiče na naredne stavke, bez ponavljanja događaja.
  Prva scena u novom kontekstu uspostavlja osnovu sa važećim petljama.
  Privatni noćni rok se odbacuje. Ponavljanje iste sekvence ili
  zakašnjela sekvenca ne pokreću novu najavu. Prioriteti, redovi i
  ducking koriste postojeću logiku.

### Izolovani lokalni pilot

Standardni TV build je `npm run build`. Za simulirani zvuk
izgradi odvojeni paket i pokreni ga na loopback adresi:

```sh
cd ~/Documents/MAFIJA/tv
npm ci
npm run build -- --audio-pilot

cd ~/Documents/MAFIJA/backend
./mvnw -Pcinema-tv clean package "-Dcinema.tv.dist=$PWD/../tv/dist-audio-pilot"
java -jar target/backend-0.0.1-SNAPSHOT.jar --server.address=127.0.0.1 --server.port=18485
```

Otvori `http://127.0.0.1:18485/tv/audio-pilot.html` i klikni
**Otključaj browser audio**. Promeni simuliranu javnu fazu, jezike i
četiri jačine ili pusti da lokalna dozvola istekne. Pilot radi samo na
loopback adresi i ne kontaktira API igre. Za nastavak obične LAN igre
ponovo napravi standardni build i spakuj čist JAR po odeljku 10.
Za ponovljivi Chrome test koristi test profil sa DevTools portom
18492 i izvrši `node tv/scripts/smoke-audio.mjs` sa korena repozitorijuma.

### Granica etape G

Serverska TV autorizacija zvuka, audio ownership, handoff klijenti,
fallback na telefon i host kontrole javnih jačina uvode se u etapi G.
Završna fizička provera Philips prikaza i audio izlaza sledi u I, nakon G i H. Web Audio
uzorci i softversko gašenje ne određuju trenutak kada stvarni zvučnici
utihnu. HDMI i AirPlay se kvalifikuju zasebno pre uključivanja
pojedinačnih ruta za javni zvuk.

### Rezultati

Prošlo je 799 testova u kolekcijama. To su 627 backend, 138 mobilnih,
20 Python i 14 TV testova. Standardna HTTP matrica je prošla 16/16
partija, kao i 51/51 razvojni scenario uloga i 4/4 razvojna CUSTOM
scenarija. Prošle su i standardne provere audio dozvola, CUSTOM
opcija faza, prisustva, odlaska i revanša. TV build, TypeScript,
ESLint, Expo izvoz za tri platforme i provera razmaka su uspešni.

Chrome je proverio stvarne Web Audio uzorke, oba jezika, petlje,
kategorije, master, ducking, javne efekte, simulirano odbijanje
autoplay-a, suspendovanje, skriveni tab i čišćenje. Tokom testa
isteka JavaScript glavna nit bila je blokirana 5,3 sekunde. Na kraju
istog zadatka analizator iza ograde čitao je nulte uzorke, pre
nego što su zakasneli JavaScript tajmeri mogli da očiste plejere.
Standardni Chrome tok stvarne CUSTOM partije prošao je bez audio
zahteva, a obe pilot rute vraćaju 404 u običnom JAR-u.

Svih 199 originala i fajlova serviranih preko pilot JAR-a poređeni
su SHA-256 digestom. Standardni JAR sadrži iste bajtove, a macOS AAC
dekoder uspešno je dekodirao sve fajlove. Fizički Philips, HDMI i
AirPlay ostaju otvoreni za završnu fizičku proveru u etapi I.

## 15. Etapa H – Cinema Controller Mode

Kada je Cinema Party uključen i upareni TV ima svežu vezu za javni
prikaz, soba prelazi u Controller Mode za sve telefone. TV ostaje
centralni javni ekran za faze, tajmere, jutarnje rezultate, diskusiju,
ishode glasanja, eliminacije i pobednika. TV audio dozvola i odluka
o glavnom audio uređaju ne određuju ovaj režim. Povezani TV bez
zvuka i dalje može da bude centralni javni ekran.

### Zajedničko stanje i oporavak

- Backend izvodi aktivni prikaz iz uključenog Cinema režima i svežeg,
  autorizovanog signala TV klijenta za prikaz. Važeći upareni cookie
  omogućava kasnije ponovno povezivanje. Svežina veze za prikaz ima
  kraći, zaseban rok od trajanja autorizacije TV sesije.
- Telefoni dobijaju samo zajednički status kroz postojeće osvežavanje
  sesije, kao `cinemaControllerActive` u autentifikovanom odgovoru
  `GET /api/rooms/{code}/game/session`, bez TV kredencijala.
  Gubitak TV veze, opoziv i ručno
  isključivanje Cinema režima vraćaju standardni prikaz na svim
  telefonima. Povratak autorizovanog TV-a ponovo aktivira Controller
  Mode dok je Cinema režim uključen. Autorizovani snapshot u
  vidljivom tabu obnavlja signal na približno jednu sekundu. Signal
  ističe nakon pet sekundi, a postojeći telefonski polling je tri
  sekunde. Ručni DISABLE poništava i signal i TV autorizaciju.
  Provera je nezavisna od spremnosti, saglasnosti i vlasništva zvuka.
- Prelaz menja prezentaciju, uz postojeći `gameId`, identitet faze i
  serverski rok. Vidljivost javnih panela menja se bez ponovnog
  montiranja komponenti koje čuvaju metu, glas ili privatni rezultat.
  Zadržati i izbor koji je igrač napravio, a još ga nije poslao.
  Potvrde i akcije već prihvaćene na serveru ostaju važeće.

### Prikaz na telefonu

| Faza | Kontroler igrača |
| --- | --- |
| Otkrivanje uloge | Sopstvena privatna karta i postojeća potvrda, sa kratkim indikatorom faze i vremena. |
| Noć | Samo dozvoljene akcije, izbor mete, potrebne potvrde i postojeći privatni podaci. Mali indikator vremena za vremenski ograničenu akciju. |
| Jutro | Privatni nalazi, obaveštenja i potrebna potvrda. Javni jutarnji rezime je na TV-u. |
| Diskusija | Dostupne individualne kontrole, uključujući preskakanje kada ga pravila dozvoljavaju. |
| Glasanje | Postojeći izbor, potvrda ili izmena glasa i mali indikator tajmera. |
| Rezultat, završnica i stanja čekanja | Neutralna poruka „Prati igru na televizoru.” / “Follow the game on the TV” kada igrač nema dostupnu radnju. Zadržati dozvoljene kontrole, uključujući revanš za hosta, pristup sopstvenoj ulozi i privatnim rezultatima, podešavanja i odlazak. |

Ponovo koristiti komponente igre, host panel i postojeću SR/EN
lokalizaciju. Mobilni aplikativni prikaz ostaje funkcionalan kada
TV nema javni zvuk. TV projekcija zadržava postojeću listu dozvoljenih
javnih podataka, uključujući neutralnu noć bez privatnih međukrugova.
Zbir glasova po kandidatu i broj preskočenih glasova prikazuju se
tek u `VOTE_RESULTS`. Identitet glasača ostaje van TV projekcije.

### Kriterijumi za završetak H

1. Aktiviranje, opoziv, diskonekcija i ponovno povezivanje TV-a
   daju isto stanje prikaza hostu i ostalim igračima. Testirati i TV
   bez audio dozvole, kao i telefon koji drži javni zvuk.
2. Tokom izbora noćne mete i dnevnog glasa prekinuti TV vezu i vratiti je.
   Proveriti isti serverski rok, očuvan lokalni nacrt i prihvaćeni
   izbor. Ponoviti sa otvorenim privatnim rezultatom.
3. Proveriti opoziv i ručnu deaktivaciju, promenu hosta, revanš i dolazak
   zakašnjelog signala stare TV sesije. Standardna igra bez Cinema
   nastavlja da koristi puni prikaz.
4. Proveriti da TV API i prikaz i dalje ne dobijaju privatne radnje,
   potvrde, rezultate, izabrane mete ili neobjavljene glasove.

Fizička matrica etape I uključuje isti uzorak na Philips-u sa
najmanje dva telefona. Etapa H je implementirana. Konačni funkcionalni rezultat fizičke provere je 18/18, uz istoriju
17/18 i naknadnih 5/5 za TV tajmer.

Automatizovana regresija H obuhvata 633 backend, 142 mobile, 20 Python
i 14 TV testova. Chrome proba nad same-origin JAR-om obuhvata CUSTOM
partiju, prekid i obnovu TV prikaza, privatnu noćnu akciju, očuvan
poslati glas i serverski rok, revanš, ručno isključenje i vidljivost
dugmeta za zvuk nakon osvežavanja sa važećom sesijom. Mobilni testovi
proveravaju stabilan identitet komponenti koje čuvaju lokalni nacrt.
Očuvanje neposlatog izbora na fizičkom iPhone-u proverava se u kratkoj
proceduri H.

## 16. Etapa G – muzika tokom dnevne diskusije

Trenutna DISCUSSION scena koristi samo `city.m4a` na relativnom nivou
0,13 pre etape G. Za G je odobrena ponovna upotreba postojeće petlje
`lobby.m4a`, odlomka numere **I Knew a Guy** Kevina MacLeoda u
trajanju od 51,10 s. Autor navodi spori noir jazz za bas, bubnjeve i
vibrafon, bez vokala u navedenoj postavi. Ista petlja već služi
lobiju. Upotreba u diskusiji zadržava tu prepoznatljivu temu, bez
novog materijala i troška. Licenca CC BY 4.0 dozvoljava komercijalnu
distribuciju uz atribuciju. [Preslušavanje originala](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100199)
· [Licenca](https://creativecommons.org/licenses/by/4.0/)
· [Postojeća atribucija](../AUDIO_CREDITS.md)

U zajedničkom mapiranju DISCUSSION scena dobija instrumentalnu
MUSIC petlju na **0,35** korisnički podešenog MUSIC nivoa i zadržava
`city.m4a` na **0,25** podešenog AMBIENCE nivoa. To su početni nivoi
za proveru razumljivosti razgovora uz oba sloja. Važe postojeći
prekidači, jačine, narrator ducking i fade prelazi. U Cinema režimu
primenjuje se i postojeći plan sobnog miksa iz G. Nema posebnog
klizača za diskusiju. Pri prelasku na glasanje DISCUSSION petlja se
gasi postojećim prelazom i ostaje samo odgovarajuća scena glasanja.
Gubitak audio dozvole odmah gasi izlaz po pravilima audio ograde.

U običnoj LAN partiji i Cinema režimu petlju i ambijent reprodukuje
samo ovlašćeni glavni audio uređaj. Spremni telefon koji preuzme zvuk
u toku diskusije pokreće aktuelnu petlju, bez stare najave faze.
Automatizovane provere pokrivaju nivoe, prekidače, ducking, prelazak
na glasanje i izostanak duple reprodukcije pri handoff-u. Fizička
provera obuhvata razgovor preko istovremene muzike i grada,
čujnost spoja petlje i izlazak iz diskusije na telefonu i TV-u.
Odobreni odlomak, nivoi i prelazi primenjeni su u zajedničkom mapiranju u etapi G.

## 17. Etapa G – serverski TV zvuk

Povezana TV sesija koristi sopstvenu generaciju kao identitet audio
uređaja u istom sobnom arbitru koji već izdaje telefonske dozvole.
TV ne ulazi u roster i nikada nije automatski rezervni uređaj.
Upareni Chrome posle lokalnog gesta šalje READY. Host u postojećem
sobnom audio panelu bira spreman TV. Do TV prihvatanja host može da
otkaže predlog. Povratak zvuka na TV posle diskonekcije traži novu
host odluku. Svež, odobren isti browser može zadržati izbor pri
promeni gameId-a, uz novu dozvolu i prazne redove. Novi browser
ili nova instanca po ponovnom otključavanju nemaju tu prednost.

`POST /api/cinema/audio` koristi postojeći same-origin TV cookie.
Prazan JSON vraća status zvuka. Komande su ograničene na READY,
UNAVAILABLE, ACCEPT za sopstveni aktuelni predlog i ACQUIRE.
TV odgovor ima svoju generaciju, javni gameId i audio context,
reviziju, zastavice vlasnika, kandidata i drenaže, ID sopstvenog
predloga, jezik, miks i eventualnu dozvolu. Zvuk prati postojeći
javni snapshot. Audio odgovor izostavlja rolu, privatne podatke,
igrački roster i interni noćni rok. Host komande SELECT_TV i
SET_CINEMA_MIX prolaze postojeću proveru igračkog tokena, hosta i
revizije. Prethodni mobilni ugovor ostaje isti kad Cinema nije aktivan.

TV dozvola se obnavlja dok su stanje, kontekst i browser spremni.
Promena konteksta, skrivanje, suspendovanje, mrežna greška i opoziv
zatvaraju izlaz i otkazuju stara učitavanja. Kod odlaska TV-a arbitar
zadržava njegovu dozvolu do isteka od pet sekundi. Browser ne šalje
prevremeni RELEASE jer softversko gašenje ne dokazuje da je fizički
izlaz utihnuo. Spreman iOS telefon potom automatski preuzima
reprodukciju. Bez spremnog telefona partija nastavlja u tišini.
Cilj oporavka od sedam sekundi ostaje fizička mera. Na čekanje utiču
ostatak TV dozvole, telefonski polling i učitavanje scene.

Host podešava jezik, master i četiri sobne kategorije. TV primenjuje
sobne vrednosti. Na telefonu koji preuzima Cinema zvuk sobne
vrednosti se množe sa postojećim lokalnim nivoima i prekidačima.
Lokalne preference se ne upisuju niti menjaju. DISCUSSION koristi
odobreni `lobby.m4a` na 35% MUSIC nivoa i `city.m4a` na 25%
AMBIENCE nivoa, uz postojeći ducking i fade. Glasanje nastavlja
sopstvenu scenu. Cinema telefonski fallback tokom noći takođe
izostavlja signal roka koji bi mogao otkriti tajni međukrug.

TV zvuk je eksperimentalan i zahteva eksplicitnu zastavicu servera.
Pre fizičke kvalifikacije Web Audio uzorci potvrđuju samo izlazni
graf browsera. Ako samo mirroring ruta padne, dok su MacBook, browser
i mreža i dalje aktivni, browser možda nema signal da je fizički
izlaz promenjen. U takvom slučaju ručno zaustavi TV zvuk ili zatvori
TV tab, pa potvrdi fallback na telefonu. Isključenje MacBook Wi-Fi-ja
nije izolovani TV test kada isti MacBook pokreće backend.

### Automatizovana verifikacija etape G

Početni checkpoint `b0e73e8` prošao je 799 testova. Etapa G prošla je
806 testova (632 backend, 140 mobile, 20 Python i 14 TV), standardnu
HTTP matricu 16/16, TypeScript, ESLint, TV build, Expo export za iOS,
Android i web i `git diff --check`. Chrome nad same-origin JAR-om
prošao je stvarnu CUSTOM partiju sa SR/EN zvukom, javnim miksom i
predajom dozvole u oba smera. Odvojeno su provereni gubitak veze
browsera i skrivanje taba, kao i osvežavanje stranice. Fizičko
preklapanje izlaza, nivo diskusije i vreme povratka zvuka ostaju za
slušnu proveru.

### Fizički probni scenario – jedan iPhone i Philips

U prvom Mac terminalu pokreni standardni TV build sa eksplicitnim
eksperimentalnim TV zvukom na kontrolisanom LAN-u:

```sh
cd ~/Documents/MAFIJA/tv
npm ci
npm run build

cd ~/Documents/MAFIJA/backend
./mvnw -Pcinema-tv clean package
java -jar target/backend-0.0.1-SNAPSHOT.jar \
  --server.address=0.0.0.0 --server.port=18082 \
  --mafija.cinema.tv-audio-experimental=true
```

Drugi terminal pokreće postojeći iOS javni audio režim i Expo.
Ako je `LAN_IP` prazan, unesi IPv4 adresu aktivnog Wi-Fi interfejsa.

```sh
cd ~/Documents/MAFIJA/mobile
LAN_IP="$(ipconfig getifaddr en0)"
EXPO_PUBLIC_AUDIO_SCENES=1 EXPO_PUBLIC_AUDIO_DIAGNOSTICS=1 \
  EXPO_PUBLIC_API_URL="http://${LAN_IP}:18082/api" \
  npx expo start --lan --port 18083 --clear
```

```sh
open -a "Google Chrome" http://127.0.0.1:18082/tv/
```

1. U macOS Control Center uključi **Screen Mirroring** na Philips
   The One. Proveri da slika ide na televizor. Proveri izabrani
   fizički audio izlaz u macOS-u. Priguši ga pre početka.
2. U Expo Go napravi CUSTOM sobu za 4 igrača. Ostavi 1 mafijaša, sve
   specijaliste OFF, noć 15 s, diskusiju 60 s i glasanje 15 s. Ostavi
   oba preskakanja uključena. Iz **Cinema Party TV** upari Chrome i
   potvrdi zahtev na telefonu.
3. Na iPhone-u otvori **Audio podešavanja sobe**, daj saglasnost i
   uključi eksperimentalnu reprodukciju kako bi telefon mogao da
   bude rezerva. Prvo proveri zvuk na telefonu. U Chrome-u klikni
   **Otključaj TV zvuk** i sačekaj **TV je spreman**. U host panelu
   **Audio podešavanja sobe** izaberi **Prebaci zvuk na TV**.
   Telefon mora potpuno da utihne pre prvog zvuka sa Philips-a.
4. Pokreni tri bota u trećem terminalu sa stvarnim kodom sobe.
   Startuj na telefonu. Tokom diskusije proveri tihi jazz, ambijent
   grada i razumljivost razgovora. Probaj jezik i **Javni miks sobe**.
   U jednoj petlji i tokom govora probaj povratak na iPhone dugmetom
   za izbor tog telefona u sobnom audio panelu. Ponovo izaberi TV.
5. Dok TV ima zvuk prebaci Chrome na drugi tab ili zatvori TV tab.
   Igra nastavlja, audio treba da se vrati spremnom iPhone-u tek
   kada prethodni izlaz utihne. Po povratku proveri da nema stare
   najave. Otključaj zvuk i ponovo izaberi TV iz host panela.
6. Pređi na glasanje i proveri izlazak petlje diskusije. Ako čuješ
   paralelni zvuk, zaostalu najavu ili neprihvatljivo čekanje,
   zabeleži fazu i oba izlaza. Za grupnu partiju koristi TV prikaz
   sa zvukom na telefonu dok se prijavljeni problem ne razjasni.

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_players.py --room 123456 --bots 3 \
  --base-url http://127.0.0.1:18082/api/rooms
```

Korisnik je ranije potvrdio sliku stvarne CLASSIC partije u Chrome-u
i Screen Mirroring na Philips-u. Fizički zvuk i slušna predaja potvrđeni su u 15 provera. Etapa H uključuje Cinema Controller Mode, a puna
fizička provera je u etapi I. Direktni Google Cast ostaje za v1.2.

### Potvrda fizičke provere G

Korisnik je potvrdio 15/15 na iPhone-u, MacBook Air M1 i Philips The One
preko Screen Mirroringa. Precizna latencija i vreme prenosa nisu mereni.

1. Početna muzika na telefonu.
2. Telefon potpuno utihne pri predaji TV-u.
3. Muzika na Philips-u.
4. Narator i javni efekti na Philips-u.
5. TV potpuno utihne pri predaji telefonu.
6. I Knew a Guy tokom diskusije.
7. Muzika i ambijent ne ometaju razgovor.
8. Petlja diskusije završava se pri glasanju.
9. Promena jačine TV zvuka.
10. Promena jezika naratora od sledeće najave.
11. Predaja tokom govora bez duple reprodukcije.
12. Fallback na telefon pri skrivanju taba.
13. Fallback na telefon pri zatvaranju taba.
14. Nema ponavljanja prethodnih najava.
15. Ručni povratak TV zvuka nakon ponovnog povezivanja.

U običnom Chrome profilu dugme za zvuk nije bilo prikazano iako je
TV bio uparen i serverska zastavica uključena. Incognito prozor je
radio. Tačan uzrok na korisničkom profilu ostaje nepotvrđen. Stariji
TV build može prikazati lobi iz važeće sesije bez novog dugmeta.
HTML se sada servira uz `Cache-Control: no-store`, a skripte i stilovi
nose verziju builda. Sesijski cookie zadržava postojeći životni vek.
Chrome regresija proverava ponovno učitavanje sa postojećim cookiejem.
Ako je ranije otvoreni tab i dalje na starom buildu, jednom upotrebi
Cmd+Shift+R u običnom prozoru i proveri da li se opcija pojavila.


### Kratka fizička provera H

Koristi iste terminale i CUSTOM sobu za četiri igrača iz
[probnog scenarija G](#fizički-probni-scenario--jedan-iphone-i-philips).
Za H ostavi zvuk na iPhone-u. U sobi postavi noć i glasanje na 60 s
kako bi ostalo vremena za promenu režima. Sačekaj da Chrome prikaže
lobi, a zatim pokreni partiju.

1. Potvrdi svoju ulogu na iPhone-u i proveri da TV prikazuje neutralan
   početak. Tokom noći izaberi metu i ostavi izbor neposlat.
2. Sakrij TV tab. Sačekaj povratak punog prikaza na iPhone-u i proveri
   da se ista meta i isti preostali rok zadržavaju. Vrati tab, pa
   potvrdi izbor i ponovi promenu prikaza sa prihvaćenim izborom.
3. Na TV-u proveri javne jutarnje rezultate. Za proveru privatnog
   nalaza u dodatnoj CUSTOM partiji postavi Detektiva na REQUIRED dok
   je soba u lobiju. Proveru uradi u partiji u kojoj je Detektiv na
   iPhone-u. Tokom glasanja ponovi predaju prikaza sa neposlatim i sa
   poslatim glasom.
4. Proveri čitljivost faze, tajmera, rostera i ishoda sa mesta
   gledanja na Philips-u. Prebaci SR/EN. Na telefonu proveri neutralnu
   poruku kada nema radnje i dostupnost revanša po završetku.
5. Isključi Screen Mirroring uz otvoren Chrome. Ako Chrome ostane
   povezan, na telefonu izaberi **Cinema Party TV → Deaktiviraj**.
   Pun prikaz treba da se vrati. Ponovo aktiviraj i upari TV. Proveri
   i revanš bez ponovnog uparivanja kada sesija nije opozvana.

### Ponovna fizička provera prve noći

Fizički rezultat etape H za prethodni build ostaje **17/18**.
Korisnik je razjasnio da se prijava odnosila na televizor. Odsustvo
brojeva tada je odgovaralo prethodnoj specifikaciji.

Novi TV prikaz odbrojava do osnovnog serverskog roka svake noći.
Na isteku ostaje `0 s` do sledećeg javnog stanja. Privatni međukrugovi
ne resetuju tajmer. Kompaktni privatni tajmer na iPhone-u i dalje
koristi monotonski sat i stvarni rok dozvoljene akcije.

Koristi iste komande, uparivanje i tri bota kao u kratkoj proveri H.
U CUSTOM sobi postavi noć na 60 s. Nakon poslednje potvrde uloge
proveri da na TV-u iz daljine možeš pročitati odbrojavanje i da je
na početku usklađeno s privatnim tajmerom na iPhone-u. Proveri
odbrojavanje jutra, diskusije, glasanja i rezultata. Pokreni revanš
u istoj sobi i proveri da prva noć ponovo dobije pun rok. Ako se
dogodi mafijaški međukrug, očekuj da TV ostane na `0 s` do javnog
prelaza.

Korisnik je na iPhone-u, MacBook Air M1 i Philips The One preko
Screen Mirroringa potvrdio **5/5** ciljanih provera: odbrojavanje prve
noći, čitljivost i odbrojavanje sa kauča, prelaz na jutro, odbrojavanje
narednih noći i prve noći revanša. Funkcionalni zbir etape H je
**18/18**. Ponašanje tokom mafijaških međukrugova pokriveno je
automatizovanim testovima. Fizička provera tog slučaja nije potvrđena.

## 18. Etapa I – provera lokalnog kandidata

Komande za kontrolisani LAN, Expo Go za iOS i Android, Screen Mirroring,
ručni oporavak i proba pre prve partije su u
[uputstvu za Cinema Party](CINEMA_PARTY_LAN_GUIDE.md).
[Release notes](RELEASE_NOTES_V0_4_1_ALPHA.md) navode potvrđene i
otvorene provere. Potvrde G i H važe za navedenu postavku.
Stvarna grupna partija i otvorene fizičke provere iz odeljka 8
ostaju zasebne stavke sa postojećim rokovima.
