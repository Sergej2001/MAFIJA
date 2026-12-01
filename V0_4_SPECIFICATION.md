# MAFIJA v0.4.0-alpha — audio sistem

Polazna verzija je `v0.3.0-alpha`, commit `c127844db7ff7325cf82cebc9a66239d43696c43`. Arhitektura etape A je odobrena. Etapa B isporučuje centralni sistem i izolovani tehnički pilot. Server i fazni događaji ulaze u naredne etape.

## Odobreni funkcionalni zahtevi

- Četiri nezavisne kategorije `MUSIC`, `AMBIENCE`, `SOUND_EFFECTS` i `NARRATOR`. Svaka ima jačinu i prekidač. Vibracije imaju zaseban prekidač.
- U partiji jedan izabrani uređaj reprodukuje javnu muziku, atmosferu, naraciju i javne efekte. Privatni efekti i vibracije ostaju lokalni.
- Domaćin je podrazumevani izbor i može promeniti audio uređaj u lobiju i partiji. Eliminisani igrač može biti izabran. Dobrovoljno otišli igrač gubi podobnost čim server primi nameru odlaska. Promena audio uređaja ne prenosi domaćinstvo. Novi domaćin može zadržati trenutni audio uređaj.
- Drugi igrač mora dati saglasnost za ulogu javnog audio uređaja i može je povući. Rezervni izbor je dostupni domaćin, zatim najranije pridruženi prisutni igrač sa saglasnošću. Ako nema podobnog uređaja, igra se nastavlja bez javnog zvuka.
- Javni jezik naratora je sobno podešavanje nezavisno od lokalnog jezika interfejsa. Domaćin ga menja i tokom partije, s primenom od sledeće rečenice.
- Javni zvuk može da svira u tihom režimu uz saglasnost. Privatni efekti poštuju tihi režim koliko platforma dozvoljava. Javni zvuk se gasi u pozadini i na zaključanom uređaju.
- Ciljevi pilota su pravo od 5 s uz obnovu na 2 s, crossfade 1,5 s i utišavanje muzike i atmosfere za 70% tokom naracije. Katalog cilja 8 muzičkih numera, 6 ambijenata, 35 efekata i po 75 naratorskih snimaka na srpskom i engleskom, sa ukupnim dodatnim budžetom do 30 MB.
- Srpski i engleski narator koriste lokalne snimke i varijacije. Postojeće tekstualne poruke ostaju. Nedostajući ili neispravan snimak preskače se.
- Audio je potrošač serverskih događaja. Ishod, tok faza, rokovi, privatnost uloga i postojeći režimi ostaju pod kontrolom igre.

## Nalaz u postojećoj arhitekturi

| Komponenta | Nalaz i mesto integracije |
| --- | --- |
| Expo i navigacija | Expo `~58.0.26`, React Native `0.88.1`, React `19.3.0`, Expo Router `~58.0.32`, React Native Web `~0.21.4`. `_layout.tsx` drži globalne provajdere iznad navigacije. Dugovečni audio provajder može biti unutar `RoomProvider`, van faznih ekrana koji se ponovo montiraju. |
| Sesija | `RoomContext` prihvata snimke samo za trenutne kredencijale. `SessionResume` usmerava obnovljenu sesiju na lobi ili igru. Audio koristi isti identitet i prekida sve stare redove i učitavanja kad se promeni sesija ili `gameId`. |
| Oporavak | `useRoomWebSocket` koristi `ROOM_UPDATED` kao signal za HTTP osvežavanje, rezervni polling na 3 s i trenutno osvežavanje pri povratku u prvi plan. `RoomRefreshQueue` grupiše osvežavanja i otkazuje zastarela. WS poruka sama ne pokreće zvuk. |
| Faze | `GameState` i fazni servisi čuvaju `gameId`, rundu, fazu i rezultate. `GameScheduler` proverava rokove na 500 ms pod bravom sobe. Promene mogu nastati i u HTTP komandama, pa evidenciju javnih audio događaja vezati za prihvaćene promene stanja, uključujući rane prelaze i start/revanš. |
| Prisustvo i domaćinstvo | Autentifikovani heartbeat radi približno na 10 s u prvom planu. Svežina traje 30 s. Prenos domaćinstva je serverski i zaseban. Prisustvo služi podobnosti za audio, a reprodukciju reguliše posebno vremenski ograničeno pravo. |
| Lokalizacija i skladište | `LanguageContext` pruža srpski i engleski interfejs. Postojeći SecureStore čuva kredencijale i odložene odlaske. Audio preference su odvojeni, verzionisani lokalni podaci. |

## Predlog biblioteka i kompatibilnost

| Biblioteka za SDK 58 | Namena i platforme |
| --- | --- |
| `expo-audio` `~58.0.12` | Uključen u odgovarajući Expo Go. Lokalni snimci, pojedinačni plejeri, loop, jačina i status na iOS-u, Androidu i webu. Browser može zahtevati korisnički gest za reprodukciju. Pozadinska reprodukcija izostaje iz predloženog obuhvata. |
| `expo-haptics` `~58.0.8` | iOS Taptic Engine i Android vibracije. Lokalna SDK 58 tabela navodi verziju, a stvarnu dostupnost u odgovarajućem Expo Go binarnom paketu potvrditi u etapi B. Web zavisi od podrške browsera, korisničkog gesta i vidljivosti dokumenta. Nedostupna vibracija se bezbedno preskače. |
| `@react-native-async-storage/async-storage` `2.2.0` | Predlog za trajne, nesenzitivne preference na iOS-u, Androidu i webu, uz verzionisani JSON i validaciju pri čitanju. SecureStore nastavlja da čuva sesijske tajne. |

Dokumentacija potvrđuje podršku API-ja. Etapa B proverava konkretne uređaje i pravi Expo Go runtime. Konfiguracija koja menja nativni binarni paket tražila bi development build. Playback-only implementacija koristi snimke bez pristupa mikrofonu. Za web je potrebna i zasebna provera postojeće restauracije sesije, jer SecureStore cilja nativne platforme. [Expo Audio SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/audio/) · [Expo Haptics SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/haptics/) · [Async Storage SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/async-storage/) · [SecureStore SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/)

## Predlog centralnog Audio Manager-a

- Jedan provajder prima prihvaćeni snimak sobe, pravo javne reprodukcije i lokalne preference. Adapter enkapsulira plejere i OS audio sesiju. Reducer odluka radi i uz lažni adapter i kontrolisani sat.
- Dva slota za muziku i dva za ambijente omogućavaju fade i crossfade. Za efekte koristiti mali ograničeni pool. Narator ima jedan plejer i red sa prioritetom i rokom važenja. Utišavanje muzike i atmosfere računa se kao multiplikator njihove trenutne podešene jačine. Promene jačine i prekidača primenjuju se odmah.
- Loopovi imaju montirane spojeve i stabilnu glasnoću. Meriti svaki format i platformu. Native loop i dobro montiran fajl mogu biti dovoljni, ali dokumentacija ne garantuje nečujne spojeve ili precizno zakazivanje. Za klip koji ne zadovolji probu razmotriti drugi format ili kontrolisano preklapanje. Uvođenje drugog audio engine-a zahteva odobrenje.
- Promena generacije sesije ili partije otkazuje fade, preload i red. Svaki asinhroni nastavak ponovo proverava generaciju, aktuelnu fazu i važeće pravo pre reprodukcije. Na odlasku, gubitku audio prava ili pozadini odmah zaustaviti javne plejere. Na napuštanju sobe osloboditi plejere, listenere i preloaded izvore. Uobičajena promena scene koristi fade dok pravo i dalje važi.
- Posle telefonskog poziva, prekida audio fokusa ili Bluetooth rute obnoviti pravo i aktuelni snimak pre ponovnog pokretanja aktuelnog ambijenta. Naracija prekinuta tokom poruke se podrazumevano ne ponavlja. Na webu ponuditi lokalni gest za omogućavanje zvuka, pa tek tada prijaviti spremnost.

## Predlog serverskog modela i prenosa

Odvojiti željenog člana (`preferredPlayerId`) od privremenog vlasnika reprodukcije. Stanje sobe sadrži izabrani jezik javnog naratora, reviziju dodele (`epoch`) i vlasnika prava (`playerId`, instanca reprodukcije, `expiresAt`). Sobna postavka opstaje kroz revanš, a svaki novi `gameId` uvodi novi opseg prava. Serverski sat odlučuje o izdavanju, isteku i zameni. Pravo izdavati pod bravom sobe samo autentifikovanom podobnom članu koji prijavi spremnost. Eliminacija sama ne utiče na podobnost.

Predloženi ugovor API-ja:

| Operacija | Ugovor |
| --- | --- |
| `PUT /api/rooms/{code}/audio/settings` | Domaćin menja preferirani `playerId` i javni `locale`, uz očekivani `gameId` (null za lobi) i reviziju podešavanja. Server validira ovlašćenje i članstvo. Zastareli kontekst vraća `409`. |
| Autentifikovani snimak sobe | Daje javnu audio scenu, željeni i stvarni uređaj i reviziju. Pravo sa rokom dobija samo vlasnik kroz zaseban poziv. Bez tajnih uloga, meta i tokena u audio podacima. |
| `POST /api/rooms/{code}/audio/lease` | Podoban uređaj traži ili obnavlja pravo uz instancu, očekivani `gameId` i za obnovu postojeću epohu. Odgovor sadrži `epoch`, `serverTime`, `expiresAt`. Zastarelo ili nedostupno pravo odbija se. |
| `POST /api/rooms/{code}/audio/release` | Vlasnik potvrđuje da je lokalno zaustavio reprodukciju, uz istu instancu, epohu i `gameId`. Zastarela potvrda ne gasi novo pravo. |

Pri ručnoj promeni, odlasku, gubitku spremnosti ili prekidu mreže server prestaje da produžava staro pravo. Novom uređaju daje pravo tek posle potvrđenog zaustavljanja starog ili isteka njegovog poslednjeg izdatog roka. Samo slanje WS signala ili promena `playerId` ne ukida pravo koje stari uređaj još smatra aktivnim. Uređaj koji je izgubio mrežu mora lokalno stati pre roka i bez nove poruke. Predlog za probu je pravo do 5 s i obnova približno svake 2 s, nezavisno od postojećeg heartbeat-a. Svežina prisustva je pomoć pri izboru, bez čekanja punih 30 s da bi se otkrio nestanak aktivnog prava.

Klijent iz vremena slanja zahteva na monotonom satu i preostalog trajanja koje vrati server izvodi konzervativni lokalni rok, uz sigurnosnu rezervu. Odgovor stare epohe ili generacije se odbacuje; odgovor primljen posle konzervativnog lokalnog roka ne može pokrenuti plejer. Pri povratku u prvi plan reprodukcija ostaje zaustavljena do novog prava. Isti igrač na dva klijenta dobija pravo samo za jednu instancu. Ako OS, browser ili suspendovan JS ne mogu pouzdano da zaustave plejer pre isteka, ta platforma ne može dobiti ulogu javnog uređaja dok se ne potvrdi pouzdano zaustavljanje. U mrežnoj particiji prioritet je najviše jedan kontrolisani izlaz, uz moguću kratku tišinu. Potpuna garancija ne obuhvata nezavisne ili modifikovane klijente.

Rezervni izbor je trenutni domaćin ako je podoban i spreman, pa najranije pridruženi podobni prisutni član sa saglasnošću. Posle automatskog prenosa aktivni uređaj ostaje do sledeće ručne promene ili gubitka prava. Gubitak audio prava ne menja status ni domaćinstvo.

## Predlog događaja i deduplikacije

Aktuelna scena se izvodi iz stanja sobe i partije. Za jednokratne događaje predložena je mala, ograničena serverska istorija javnih oznaka, jer HTTP snimak može preskočiti kratku fazu i iz same faze nije uvek moguće utvrditi eliminaciju ili oživljavanje. Događaj sadrži `roomId`, `gameId` ili identitet intervala lobija, rastući `seq`, tip, serversko vreme i najviše javni zbir ili već objavljen ishod. Podaci nastaju jednom na mestu prihvatanja prelaza ili javnog rezultata, pod postojećom bravom, bez čekanja na audio. Ulazak u lobi može biti lokalni efekat prve navigacije umesto zvuka za ulazak svakog člana.

Pri inicijalnom snimku, ponovnom povezivanju ili novoj dodeli javnog audio uređaja postaviti kursor na najnoviji `seq` i obnoviti samo tekuću scenu. Pri kontinuiranom radu prihvatiti nove događaje redom, uz kratko važenje i proveru aktuelnog konteksta. Za javne jednokratne događaje kompromis je da se pri prenosu može preskočiti rečenica umesto da se ponovi. Ključ `roomId + gameId/lobbyId + seq` sprečava duplikate pri ponovljenom snimku. Izbor varijante je stabilni hash ključa, tipa i jezika modulo broj dostupnih varijacija. Markirati događaj obrađen pre reprodukcije. Prekid ili nestanak fajla ne vraća događaj u red. Privatni efekti vezuju se za lokalno potvrđenu radnju i nikad za javni red. Ne praviti zvuk koji okolini otkriva vrstu privatne radnje.

## Predloženi katalog naratora i materijali

| Događaj | Srpski nacrt | English draft |
| --- | --- | --- |
| Ulazak u lobi | Dobro došli u lobi. | Welcome to the lobby. |
| Start | Partija počinje. | The game is starting. |
| Otkrivanje uloga | Pogledajte svoju ulogu. | Check your role. |
| Noć | Počinje noć. | Night begins. |
| Jutro | Svanulo je. | Dawn has arrived. |
| Jutarnji rezultati | Pogledajte jutarnje rezultate. | Check the morning results. |
| Diskusija | Vreme je za diskusiju. | It’s time to discuss. |
| Glasanje | Glasanje je otvoreno. | Voting is open. |
| Rezultat glasanja | Glasanje je završeno. | Voting has ended. |
| Eliminacija ili bez eliminacije | Igrač je eliminisan. / Niko nije eliminisan. | A player was eliminated. / No one was eliminated. |
| Oživljavanje | Igrač se vratio u partiju. | A player has returned to the game. |
| Kraj | Partija je završena. | The game has ended. |
| Pobednik | Grad / Mafija / Luda / Dželat / Serijski ubica je pobedio. / Nerešeno. | Town / Mafia / Jester / Executioner / Serial Killer wins. / It’s a draw. |
| Revanš | Lobi je spreman za revanš. | The lobby is ready for a rematch. |

Odabrati kratke varijacije po jeziku. Koristiti generičke rečenice bez imena i uloga tokom igre. Start i otkrivanje, jutro i rezultati, kraj i pobeda se po potrebi spajaju u jednu poruku da red ne ostane iza faze. Izgovor pobednika koristi samo zvanični objavljeni ishod.

Predložena struktura je `mobile/assets/audio/{music,ambience,effects,narrator/{sr,en}}` sa stabilnim imenima poput `night-start-01.mp3` i statičkim manifestom. Predložiti MP3 za mono govor i većinu efekata, AAC-LC/M4A ili MP3 za duže stereo staze nakon proba dekodera. Kratke loopove testirati i kao WAV ako kompresioni padding pravi čujan prelaz. Izvorne WAV mastere držati van aplikacionog paketa. Na 96 kb/s minut zauzima približno 0,72 MB, pre troška kontejnera. Budžet izmeriti pilot paketom za oba jezika i usvojiti pre snimanja celog kataloga.

Bundle sadrži lokalne fajlove za oba jezika i reprodukcija ne zahteva internet nakon instalacije ili učitavanja materijala. Expo Go i prvi web pristup mogu zahtevati pristup razvojnom serveru ili preuzimanje paketa. Učitati učestale kratke efekte i početnu scenu unapred, narednu scenu po potrebi, a ostatak učitavati lenjo i osloboditi posle korišćenja. Manifest prava beleži autora, izvor, datum, dozvole komercijalne upotrebe, obrade i distribucije, atribuciju i saglasnost glasovnog izvođača. Ne uključivati materijal bez evidentiranih prava.

## Podešavanja i otvorene odluke

- Predložene lokalne vrednosti su muzika 40%, atmosfera 35%, efekti 70%, narator 100%, vibracije uključene. Svaka kategorija podrazumevano uključena, jačina u opsegu 0–100. Proveriti restart, migraciju verzije podešavanja i neispravan zapis.
- Predlog je da soba pri kreiranju preuzme jezik interfejsa domaćina kao početni javni jezik. Izbor redanja klipova pri promeni jezika mora poštovati usvojeno pravilo od sledeće rečenice.
- Potvrditi da li rezervni uređaj ostaje posle povratka preferiranog, trajanje i prioritet naracije i ponašanje pri promeni Bluetooth rute.
- Potvrditi da li lokalni zvuk menija i lobija ostaje uključen kad uređaj nema javno pravo, kao i raspodelu varijacija i kriterijum čujnosti spoja po platformama.
- Ako pouzdano gašenje nativne reprodukcije pod suspendovanim JS-om zahteva drugi audio adapter ili nativni build, odluku doneti na osnovu rezultata prototipa.

## Etape i provere

| Etapa | Isporuka | Provera |
| --- | --- | --- |
| A | Analiza, specifikacija i grana | Status repozitorijuma, zvanične SDK reference, dokumentacioni diff |
| B | Pilot audio adapter, lokalne preference, vibracije i lifecycle | Jedinični testovi sa lažnim plejerom i satom, iOS/Android Expo Go i web autoplay, loop, fade, prekidi, resursi i veličina exporta |
| C | Izbor audio uređaja, pravo reprodukcije i sinhronizacija | Serverski testovi autentifikacije, isteka, simultanih zahteva, starog gameId i odlaska. Dva fizička uređaja, offline stari vlasnik, isti igrač na dva klijenta, pozadina i rezervni uređaj |
| D | Javni efekti, scene, lokalni efekti i dvojezična naracija | Stabilni identifikatori, duplikati i preskočene faze, restart i reconnect, stari događaji posle revanša, privatnost, nedostajući fajl i manifest licenci |
| E | LAN integracija i verifikacija izdanja | Backend, mobilni i HTTP testovi, TypeScript, ESLint, Python, Expo export, praktična provera na iPhone-u, Androidu i webu. Posebno regresije faznih rokova i sva tri režima |

Funkcionalni Cinema Party TV sa postojećim vizuelnim identitetom pripada v0.4.1-alpha. Kompletan UI/UX redizajn mobilnog i TV klijenta, tutorijal i šira integracija QR kodova pripadaju v0.5.0-alpha. Ilustracije, animacije, filmske scene i tranzicije za oba klijenta pripadaju v0.6.0-alpha. Plan za v0.7 i kasnije ostaje na snazi.

Uputstvo i ograničenja etape B su u [tehničkom pilotu](docs/AUDIO_PILOT.md).

### Potvrđeni rezultati etape B

Korisnik je potvrdio uspešan prolaz Audio pilota i Silent Mode-a na
fizičkom iPhone-u, uključujući **6/6** dodatnih provera trajnog čuvanja.
Centralni zapis primenjuje pojedinačne izmene na najnovije preference,
čeka učitavanje pre uređivanja i preskače zastarele upise na čekanju.

Expo Audio koristi jednu zajedničku iOS audio sesiju. Pilot proverava
javni i privatni režim odvojeno. Unapređenje slabijih vibracija ostaje
za etapu E. Sintetički zvukovi pripadaju pilotu i nisu odobreni za
finalnu igru. Biće zamenjeni kvalitetnim audio materijalima. Izvan
pilota očekuje se tišina do povezivanja zvuka sa događajima igre.
Fizički Android i browser praktične provere ostaju otvoreni.

### Implementirani ugovor etape C

- `GET /api/rooms/{code}/audio` je autentifikovani audio snimak sa
  kontekstom, revizijom izbora, zahtevom, članovima sa saglasnošću i
  spremnošću, aktivnim članom, kandidatom i stanjem prenosa.
- `POST /api/rooms/{code}/audio` prima `action`, `contextId` i
  `gameId`. `SELECT` traži `playerId` i očekivanu `revision`.
  `ACCEPT` i `DECLINE` koriste `requestId`, uz poseban pristanak
  domaćina bez zahteva. `WITHDRAW` važi samo za pošiljaoca.
- `READY` i `UNAVAILABLE` koriste jedinstveni `instanceId`.
  Spremnost je zasebna od autentifikovanog prisustva i ističe nakon
  5 s. Dodela i obnova koriste `ACQUIRE`, uz `epoch` i rastući
  `sequence` za obnovu. Ponovljena sekvenca vraća isti istek.
- `RELEASE` potvrđuje zaustavljanje za istu instancu, kontekst i epohu.
  Tačna potvrda stare dozvole može ukloniti ogradu čak i posle promene
  partije. U suprotnom server čeka originalni istek. Promena
  `gameId` i povratak u lobi rotiraju `contextId`. Audio i dalje
  koristi postojeće WS signale i rezervno proveravanje na oko 2 s.
- Mobilni klijent koristi monotono vreme slanja sa rezervom od 350 ms.
  Izolovani razvojni iOS pilot svira kratke, nepetljajuće klipove samo
  dok važi odobreno pravo. Podobnost ostalih platformi i bezbednost
  fizičkog prekida ostaju za proveru. Javni jezik naratora i mapiranje
  događaja partije ostaju za etapu D.

Uputstvo i kriterijumi fizičkog prenosa su u [pilotu prenosa](docs/AUDIO_HANDOFF_PILOT.md).

### Potvrđeni rezultati etape C

Korisnik je potvrdio **13/13** funkcionalnih provera iOS pilota, od
izbora uređaja i saglasnosti do prekida veze, povratka, tihog režima
i rada bez dostupnog uređaja. U testiranim scenarijima nije bilo
čujnog preklapanja. Precizno trajanje prenosa nije mereno. Fizički
Android i reprodukcija u browseru ostaju otvoreni.
[Spisak potvrđenih scenarija](docs/AUDIO_HANDOFF_PILOT.md)

### Muzičke scene etape D

Autentifikovani audio status dodaje `scene` sa fazom, rundom,
serverskim rokom glasanja i objavljenim pobednikom. Scene i klipovi
koriste javne podatke. U lobby-u i partiji reprodukcija je pod
postojećom audio dozvolom. Duge scene su dostupne za razvojnu proveru
na iOS-u uz `EXPO_PUBLIC_AUDIO_SCENES=1` i pristanak. Android i web
ostaju van javne reprodukcije. Početna tema radi lokalno van sobe.

Stalna scena se računa iz trenutnog stanja. Jednokratna jutarnja ili
završna scena pokreće se pri opaženom prelazu u istom kontekstu i sa
važećom dozvolom. Reconnect i prenos uspostavljaju početnu tačku bez
ponavljanja prošlih klipova. Glasanje koristi postojeći serverski sat.
Materijali i atribucije su u [audio kreditima](AUDIO_CREDITS.md), a
fizički koraci u [pilotu kompletne partije](docs/AUDIO_GAMEPLAY_PILOT.md).

Katalog etape D uključuje četiri obrađena CC0 ambijenta. Kiša prati noć
i ostaje kroz međukrugove. Jutarnje ptice su jednokratne, diskusija ima
tiho gradsko pozadinsko ozvučenje, a sat prati poslednjih 10 s važećeg
glasačkog roka. Slot za barski žamor je pripremljen u sceni lobija i
ostaje bez izvora dok se slušanjem ne potvrdi odsustvo razumljivog
govora i muzike trećih lica. Produkcijski katalog trenutno ima 15
fajlova i zauzima 6.323.948 bajtova.

Žamor bara je izostavljen iz produkcijskog kataloga etape D. Dosadašnji
manuelni utisci su pozitivni. Fizički prolaz cele partije, svih šest
završnih ishoda i prenosa dugih petlji odložen je za završno testiranje
v0.4. Fizički Android i reprodukcija u browseru ostaju otvoreni.
Duge javne scene ostaju dostupne samo uz postojeću razvojnu iOS zaštitu,
saglasnost i važeću audio dozvolu.

### Zvučni efekti i vibracije etape E

Audio katalog dodaje 25 CC0 efekata. Javni efekti prate uočene prelaze
i javne ishode. Audio status daje javni noćni rok, broj javno objavljenih
eliminacija i oživljavanja u jutarnjoj fazi i ishod dnevnog glasanja u
rezultatima glasanja. Javni zvuk ostaje ograničen saglasnošću, važećom
dozvolom i razvojnom iOS zaštitom. Reconnect i prenos uspostavljaju novu
polaznu tačku, a nevažeća dozvola zaustavlja red i tekući zvuk.

Lokalne akcije tokom noći nemaju zvuk ili vibraciju. Otkrivanje uloge
ima isti zvuk i obrazac za svih 19 uloga. Podešavanja kategorije zvučnih
efekata i vibracija ostaju nezavisna i koriste postojeće trajno
skladište. [Katalog izvora](AUDIO_CREDITS.md) i
[manuelni scenario](docs/AUDIO_EFFECTS_PILOT.md)

Svih 19 manuelnih provera etape E na fizičkom iPhone-u je prošlo.
Potvrđeni su objedinjena podešavanja i promena jezika, efekti interfejsa
i lobija, prelazi igre, privatnost noćnih akcija, efekti eliminacije,
glasanje, poslednje tri vibracije, završetak partije i nezavisno
isključivanje efekata i vibracija. Jačina vibracija je ocenjena kao
zadovoljavajuća. Postojeća muzika i ambijenti rade u potvrđenim
scenarijima. Odobreno je svih 25 postojećih CC0 efekata.

Fizički prenos zvuka između dva uređaja, duge petlje, svih šest
pojedinačnih završnica, Android i browser ostaju otvoreni za završno
testiranje v0.4. [Evidencija provera](MANUAL_TEST_PLAN.md)

### Dvojezični javni narator etape F

Narator koristi 159 lokalno upakovanih snimaka istog glasa. Jezik se
čuva u sobi kroz revanš, podrazumevano je srpski, a domaćin ga menja
preko autentifikovane audio komande sa važećim kontekstom i revizijom.
Sledeći snimak čita izabrani jezik kada dođe na red. Lokalni jezik
interfejsa i sačuvana podešavanja naratora ostaju nezavisni.

Najave se biraju pri opaženom javnom prelazu, po kontekstu, fazi, rundi
i kategoriji. Prva noć koristi duže varijante, a kasnije noći, jutro
i glasanje favorizuju kraće. Mafijaški međukrugovi ostaju deo iste logičke faze.
Stari red se prekida pri novom prelazu, a novi rok se proverava i posle
učitavanja snimka. Reconnect i prenos počinju od tihe polazne tačke.
Dobrovoljni odlazak, mete, privatni nalazi i pojedinačne sposobnosti
nemaju naratorske događaje.

Reprodukcija koristi postojeću saglasnost i javnu audio dozvolu unutar
razvojne iOS zaštite. Govor smanjuje muziku i ambijent na 30% trenutnog
nivoa, javne efekte na 20%, a po završetku vraća muziku i ambijent kroz
180 ms. Završnica prekida zastarele najave i koristi objavljenog pobednika
uz odgovarajuću muzičku temu. Faze i tekstualni prikaz ostaju nezavisni.
[Mapiranje i fizičke provere](docs/NARRATION_GENERATION.md)

Konačni aktivni katalog sadrži 159 lokalnih najava, 79 na srpskom i
80 na engleskom. Šesnaest srpskih snimaka zamenjeno je pojedinačno
potvrđenim verzijama. Srpski `dark_04` je arhiviran, a engleski ostaje
aktivan. Svaki jezik bira iz sopstvenih dostupnih varijanti istog javnog
događaja. Svih 159 aktivnih snimaka je prihvaćeno. Korisnik je izričito
potvrdio svih 80 engleskih snimaka i svih 14 završnih provera na
fizičkom iPhone-u. Paket sadrži 199 produkcijskih audio fajlova i
zauzima 11.251.355 B. [Rezultati fizičkih provera](MANUAL_TEST_PLAN.md)

### Etape G–J

| Etapa | Obim |
| --- | --- |
| G | Finalizacija lokalnih audio podešavanja i pristup iz lobija i partije. Završeno uz 27/27 provera na fizičkom iPhone-u. |
| H | Sinhronizacija i oporavak. Završeno uz 34/34 fizičke provere na dva iPhone-a. |
| I | Završena automatizovana regresija i 6/6 kritičnih fizičkih provera na dva iPhone-a za razvojni checkpoint. Puna fizička matrica ima [zasebne rokove](docs/AUDIO_FINAL_REGRESSION_PLAN.md#otvorene-provere-i-rokovi). |
| J | Izdanje v0.4.0-alpha. |

Dugme **Lični zvuk i vibracije** u audio panelu lobija i partije
proširuje iste lokalne kontrole koje koristi ekran podešavanja. Dugme
je dostupno svim igračima na prikazu lobija i partije, uključujući
period bez pristiglog sobnog audio snimka. Otvara se u postojećem ekranu bez promene
rute ili identiteta faznog prikaza. Klizač isključene kategorije
prikazuje sačuvanu jačinu. Reset obuhvata samo lokalni zvuk i vibracije.
Jezik naratora, saglasnost i glavni uređaj ostaju u sobnom panelu.
Lokalni SFX čeka uspešno učitavanje preferenci. Događaji iz tog perioda
se preskaču. Gašenje kategorije poništava prethodni zahtev za njenu
petlju, pa ponovno uključivanje obnavlja samo važeću petlju.
Jednokratni efekti i naracija zadržavaju pravila protiv ponavljanja.

Cinema Party TV ostaje zaseban plan za v0.4.1-alpha.
[Manuelna provera etape G](MANUAL_TEST_PLAN.md#v04-etapa-g--lokalna-audio-podešavanja)

### Plan verifikacije etape H

Postojeći pilot na iOS-u koristi serversko izdavanje i obnovu audio
dozvole i klijentsko zaustavljanje pri pozadini, gubitku dozvole ili
mrežnoj grešci. H proverava kompletan paket muzike, ambijenta, efekata
i naracije na dva fizička uređaja, uključujući prenos tokom petlje i
govora. Na oba uređaja porediti isti javni događaj i snimljene trenutke
zaustavljanja i početka. Očekivanja su odsustvo čujnog preklapanja,
obnova tekuće scene i odsustvo ponovljenih istorijskih najava.

Ponoviti sa prekidom i povratkom veze, zaključavanjem, pozadinom,
povlačenjem saglasnosti, odlaskom, eliminacijom i bez dostupne rezerve.
Automatizovane provere treba da pokriju zakašnjele odgovore, istek i
obnovu dozvole, ogradu pri prenosu i vraćanje na odgovarajuću scenu.
Fizička podrška za Android i browser procenjuje se odvojeno uz
postojeće razvojne zaštite, browser gest i ponašanje skrivenog taba.

H dodaje redosled READY i UNAVAILABLE po instanci i audio kontekstu.
Registrovanje nove instance traži aktuelnu reviziju. Zastareli redni
brojevi i penzionisane instance se odbijaju. Ponavljanje važeće
komande ne menja rok spremnosti. CANCEL_PROPOSAL traži domaćina,
tačan ID predloga i reviziju. Otkazivanje ostavlja saglasnost, scenu
i trenutnog vlasnika dozvole. Trajanje dozvole ostaje do 5 s.
Korisnik je potvrdio 34/34 fizičkih provera na dva iPhone-a, bez
prijavljenog preklapanja u potvrđenim scenarijima. Precizna vremena
nisu dostavljena. Ovaj rezultat ne garantuje trenutak nativnog stopa
u svim uslovima suspendovanja. Android i browser ostaju za etapu I,
uz postojeću razvojnu iOS zaštitu. [Plan etape I](docs/AUDIO_FINAL_REGRESSION_PLAN.md)
[Plan fizičke provere i ograničenja](docs/AUDIO_RECOVERY_TEST_PLAN.md)
