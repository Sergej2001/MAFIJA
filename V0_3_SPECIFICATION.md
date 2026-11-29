# MAFIJA v0.3.0-alpha — tehnička specifikacija

Osnova je tag `v0.2.0-alpha`, commit `680f0cf456e1b4f1519ff24caab62aeddd01f0f7`. **Zahtev** označava pravilo iz zadatka ili već usvojeno pravilo iz [GAME_RULES.md](GAME_RULES.md). **Predlog** označava tehnički pristup za naredne etape. Implementirani su nova EXTENDED raspodela i CUSTOM podešavanja, uključujući trajanja i pravila faza, kao i dobrovoljni odlazak, prenos domaćinstva, prisustvo i mrežni oporavak. UI/UX redizajn, animacije, audio, Cinema Party i javna mrežna infrastruktura pripadaju kasnijim etapama.

## 1. Analiza trenutnog stanja

| Oblast | Nalaz u v0.2.0-alpha |
| --- | --- |
| Sobe i igrači | `RoomController`, `RoomService` i memorijski `RoomRepository` upravljaju šestocifrenim kodom, sesijama i spiskom. Kapacitet je 4–20, ulazak važi samo u `WAITING` uz slobodno mesto i jedinstven nadimak, a start zahteva domaćina i bar četiri prisutna igrača. Kapacitet se u lobiju ne može spustiti ispod trenutnog broja članova. |
| Podešavanja | `RoomSettings` sadrži `maxPlayers`, `discussionTime` i `gameMode`. `RoomService` validira kreiranje, a `GameRematchService` i `Room` validiraju izmene. Diskusija prima 60, 120 ili 180 sekundi. Mobilni `create-room.tsx` nudi dva režima, `lobby.tsx` prikazuje podešavanja, a `rematchService.updateSettings` postoji bez obrasca u lobiju. |
| Raspodela | `RoleAssignmentService` pravi fiksnu kompoziciju i meša redosled pomoću `SecureRandom`. CLASSIC ima obične mafijaše, Detektiva od četiri, Doktora od pet i Civile. EXTENDED dodaje Kurvu umesto jednog Mafijaša i Telohranitelja od osam, Ludu od deset i Gradonačelnika od jedanaest. |
| Katalog | `Role`, `Team`, `GameState`, noćni servisi i `RoleTransitions` podržavaju svih 19 uloga. Dodatnih 11 početnih uloga dodeljuju kontrolisane postave iz Maven test izvora. `GameState` bira početnog partnera Kurve i tajnu gradsku metu Dželata posle raspodele igračima. |
| Faze | `GameScheduler` poziva fazne servise pod koordinacijom brave sobe i tekućeg `gameId`. `GameState`, `ParallelNightState` i `DayState` računaju rokove iz serverskog sata. Noćno stanje zamrzava blokade i ostale izbore pri prvom roku proširene noći. U dodatnim krugovima samo neblokirani glasovi ulaze u zbir. |
| Dnevni tok | `DayPhaseService` vodi potvrde, diskusiju i glasanje. Većina za kraj diskusije je `⌊živi/2⌋ + 1`. `DayVotingService` filtrira glasače i mete, računa dvostruki glas Gradonačelnika i razlikuje eliminaciju, preskakanje, nerešeno i odsustvo glasova. Glasanje može završiti pre roka kada svi potrebni igrači glasaju. |
| Napuštanje i domaćin | `POST /api/rooms/{code}/leave` je trenutno dozvoljen samo u `WAITING`. `Room.removePlayer` prenosi domaćinstvo prvom preostalom po redosledu ulaska, a servis briše prazan lobi. Mobilna potvrda postoji u `lobby.tsx`. Aktivna partija nema dobrovoljni izlazak. |
| Ponovno povezivanje | `SessionResume`, `RoomContext` i SecureStore obnavljaju identitet preko autentifikovanog snimka sobe, partije i lične uloge. `useRoomWebSocket` koristi obaveštenja kao signal za HTTP osvežavanje, uz periodičnu proveru i trenutno osveženje pri povratku u prvi plan. Privremeni prekid čuva sesiju. |
| Revanš | Domaćin poziva `POST /api/rooms/{code}/game/reset` sa završenim `gameId`. `Room.resetGame` zadržava podešavanja i sesije članova, obnavlja njihov status i vraća sobu u `WAITING`. Novi start kreira novi `GameState` i identifikator. |
| Testovi | Release evidencija beleži 520 backend i 22 frontend testa, 51 razvojni i 12 standardnih HTTP scenarija i zasebnu HTTP proveru Gradonačelnika. U kodu su `RoleAssignmentServiceTest`, `ExpandedReleaseIntegrationTest`, `PhaseTimeoutServiceTest`, `DayVotingServiceTest`, `GameSessionProtectionTest`, `SessionSnapshotTest`, `GameRematchServiceTest` i testovi pojedinačnih uloga. `mobile/tests` pokriva red osvežavanja, privatne prikaze, Novinara i release regresije. Brojevi su istorijski rezultat izdanja. |

## 2. Režimi i zajednički uslovi

**Zahtev.** CLASSIC zadržava algoritam raspodele, postojeća pravila i podrazumevane rokove. Dobrovoljni izlazak i prenos domaćinstva su funkcije životnog ciklusa sobe. Usvojena pravila izlaska primenjuju se u svim režimima u etapi napuštanja partije.

**Zahtev.** Novi EXTENDED i CUSTOM koriste katalog od 19 uloga. Jedinstvenost specijalnih uloga i najviše jedna neutralna važe za početnu postavu. Kasniju ulogu, tim, oživljavanje i pobedu određuje postojeća logika. Mafijaška mesta pripadaju mafiji, neutralna uloga troši jedno od preostalih mesta, ostala pripadaju gradu. Kurva i Čistač zahtevaju drugog pripadnika mafije pri početnoj raspodeli. Dželat zahteva gradsku metu. Izvodljivost cele postave mora se utvrditi pre starta.

Ova specifikacija ima prednost nad ranijim opisom EXTENDED raspodele i CUSTOM neutralnog mesta u [GAME_RULES.md](GAME_RULES.md).

## 3. Algoritam raspodele

### EXTENDED

Za 4–6, 7–10, 11–14, 15–18 i 19–20 igrača dodeliti redom 1, 2, 3, 4 i 5 mafijaških mesta. Kurva i Čistač zahtevaju bar još jednog mafijaša. Svi drugi specijalisti bez posebnog preduslova mogu se pojaviti i u malim partijama. Doktor, Detektiv i običan Mafijaš su opcioni. Rezervisati najmanje jednog običnog Civila.

1. Zasebno izabrati neutralnu granu. Ispod osam igrača jedina je grana bez neutralnog. Od osam igrača, ako postoje validne postave sa neutralnom ulogom i bez nje, neutralna grana ima 50% verovatnoće. U njoj uniformno izabrati jednu od izvodljivih neutralnih uloga.
2. Za stvarni broj igrača `N`, mafijaška mesta `M`, neutralna mesta `U` i gradska mesta `T=N−M−U`, ukupan kapacitet za mafijaške i gradske specijaliste iznosi `S=M+T−1`. Neutralna uloga je izvan tog broja. Enumerisati validne parove podskupova jedinstvenih specijalista, poštujući zasebne kapacitete `M` i `T−1`.
3. Naći najveći ostvarivi globalni broj specijalista `K`. Uniformno izabrati ostvarivi broj iz raspona `min(⌈S/2⌉,K)…K`, pa uniformno jednu validnu kompoziciju te veličine. Timovi ne dobijaju zasebno izvučene kvote.
4. Popuniti preostala mesta odgovarajućim osnovnim ulogama, validirati celu postavu i nasumično rasporediti uloge igračima. Postojeći `GameState` bira partnera Kurve i tajnu gradsku metu Dželata. Domaćin unapred vidi režim i broj učesnika. Javne informacije ne uključuju izvučenu kompoziciju.

Na primer, za osam igrača i jednu neutralnu ulogu, `M=2`, `T=5`, `S=6` i `K=6`. Izbor obuhvata 3–6 mafijaških i gradskih specijalista ukupno. Za 20 igrača bez neutralne uloge `S=19`, ali katalog ograničava `K` na 13.

### CUSTOM

Domaćin bira `M` u rasponu `1…⌊(N−1)/2⌋` i status `OFF`, `RANDOM` ili `REQUIRED` za 17 specijalnih uloga. Mafijaš i Civil nemaju status i automatski popunjavaju preostala mesta svojih timova. Ako specijalisti popune sva mesta tima, njegova osnovna uloga može izostati. Početna vrednost je jedan mafijaš uz sve specijalne uloge na `OFF`.

Najviše jedna neutralna uloga, od osam igrača. Neutralnost se izvodi iz statusa uloga. Jedna obavezna neutralna mora ući, a više obaveznih, obavezna ispod praga i neizvodljiva obavezna grana odbijaju start. Bez obavezne neutralne, opcioni izbor ima 50% kad postoje obe validne grane. Ako je izvodljiva samo grana bez neutralne, koristiti nju. Ako je izvodljiva samo opciona neutralna grana ili ne postoji nijedna izvodljiva grana, odbiti start.

Najpre uvrstiti obavezne specijaliste. Kurva i Čistač zahtevaju najmanje još jednog mafijaša, a Dželat validnu gradsku metu. Za svaki tim odvojeno, neka je `S` broj mesta posle obaveznih specijalista, a `K` najveći ostvarivi broj opcionih specijalista u tom timu. Uniformno izabrati ostvarivi broj u rasponu `min(⌈S/2⌉,K)…K`, pa validnu kombinaciju te veličine. Popuniti ostatak osnovnim ulogama. Proveriti kompletnu postavu prema stvarnom broju igrača pod bravom sobe pre upisa igre i registracije tajmera.

## 4. Backend i API

CLASSIC i EXTENDED zadržavaju prethodne API ugovore. CUSTOM validacija pri čuvanju proverava tipove, kapacitet i konflikte nezavisne od trenutnog spiska. Start pod bravom sobe proverava stvarni spisak, zatim upisuje partiju i registruje tajmer. `GameState` čuva nepromenljiv snimak podešavanja, a `RoomSettings` je predložak za sledeći start.

| Površina | Ugovor |
| --- | --- |
| `POST /api/rooms`, `PUT /api/rooms/{code}/game/settings` | Prihvataju `gameMode: "CUSTOM"` i opciono `customRules` sa `mafiaCount`, `roleStatuses` i opcionim poljima `nightSeconds`, `votingSeconds`, `revealRoleOnElimination`, `allowDiscussionSkip` i `allowEliminationSkip`. Ako je objekat izostavljen ili `null`, koriste se jedan mafijaš i svih 17 specijalista na `OFF`. Ako je objekat poslat, potreban je ceo broj mafijaša i svih 17 statusa. Osnovne uloge nemaju status. `discussionTime` je i dalje zasebno polje. CUSTOM prihvata i 300 sekundi i koristi 120 ako je vrednost izostavljena ili `null`. |
| Lobi i start | Kreiranje vraća `201` i `room.settings.customRules`. Izmena i start vraćaju `200` i `settings.customRules`; javno čitanje sobe takođe prikazuje konfiguraciju. Izvučena kompozicija ne ulazi u ove odgovore. Izmena je dozvoljena domaćinu u `WAITING`. |
| CUSTOM validacija | Odgovor sadrži `code`, `message` i `field`. Nepodržana ili neizvodljiva konfiguracija pri čuvanju vraća `400`. Neizvodljiv start prema stvarnom spisku vraća `409` i `playerCount`. Operacije izvan ovlašćenja domaćina i dalje vraćaju `403`. |
| `POST /api/rooms/{code}/game/reset` | Domaćin šalje završeni `gameId`. Odgovor `200` vraća sobu u `WAITING` sa sačuvanim podešavanjima i praznim `gameId`. Sledeći uspešan start izdaje novi identifikator. |
| Aktivni izlazak | `POST /api/rooms/{code}/game/leave` sa autentifikovanom sesijom i `gameId`. Odgovor `202` znači da je namera zapisana, a ponavljanje istog zahteva vraća isti ishod dok potvrda može da se proveri. Stari `gameId` ne deluje na revanš. Postojeći izlaz iz lobija ostaje. |
| Faza i rezultati | Apsolutni `deadline` i `serverTime` ostaju izvor tajmera. CUSTOM `/day` vraća `allowDiscussionSkip` u diskusiji i `allowEliminationSkip` u glasanju. Zabranjeni skip zahtev vraća `403`. `/night/result` i `/day/vote-result` šalju opciono `role` samo u stavci eliminacije, iz događaja smrti u odgovarajućoj rundi i fazi. Oživljeni igrači i kandidati koriste prikaz bez uloge. |
| Privatni podaci | Autentifikovani snimak i postojeći privatni endpointi čuvaju uloge, izveštaje, ciljeve i mafijaške podatke po postojećim dozvolama. WebSocket šalje signal za osvežavanje. Javni prikaz sobe prenosi identitet i završeni status odlaska, bez privatnih podataka. |

Kodovi validacije su `CUSTOM_RULES_NOT_ALLOWED`, `CUSTOM_INVALID_RULES`, `CUSTOM_INVALID_PHASE_OPTION`, `CUSTOM_INVALID_ROLE_STATUSES`, `CUSTOM_TOO_FEW_PLAYERS`, `CUSTOM_INVALID_MAFIA_COUNT`, `CUSTOM_MULTIPLE_REQUIRED_NEUTRALS`, `CUSTOM_NEUTRAL_REQUIRES_EIGHT`, `CUSTOM_ROLE_REQUIRES_MAFIA_PARTNER`, `CUSTOM_REQUIRED_ROLES_EXCEED_CAPACITY` i `CUSTOM_NO_VALID_COMPOSITION`.

Ponovljiva provera živog CUSTOM API-ja pokreće se komandom `python3 backend/scripts/simulate_full_game.py --custom` nad standardnim backendom na `127.0.0.1:18080`, ili uz `--base-url` za drugu adresu. Scenario pokriva odbijeni start, dopunu spiska, javnu i privatnu vidljivost i revanš sa novim `gameId`. Opcija `--custom-phases` pokreće dva scenarija za rokove, skip opcije i otkrivanje uloga.

## 5. Tajmeri, opcije i faze

| Faza | CLASSIC i EXTENDED | CUSTOM |
| --- | --- | --- |
| Otkrivanje uloga | Do 30 s | Do 30 s |
| Noć | 30 s | 15, 30, 45 ili 60 s |
| Dodatno mafijaško glasanje | 30 s po krugu, najviše dva | Isto |
| Jutarnji rezultati | Do 15 s | Do 15 s |
| Diskusija | 60, 120 ili 180 s | 60, 120, 180 ili 300 s |
| Eliminaciono glasanje | Do 30 s | Do 15, 30, 45 ili 60 s |
| Rezultati glasanja | 10 s | 10 s |

**Zahtev.** Serverski sat i apsolutni rokovi imaju prednost nad lokalnim brojačem. Sačuvati ranije završavanje otkrivanja uloge i jutra kada su sve potrebne potvrde primljene. Sačuvati ranije zatvaranje dnevnog glasanja kada svi potrebni igrači glasaju. Uvesti podešavanje trajanja u konstrukciju `ParallelNightState` i `DayState`, uključujući prelaz iz diskusije posle većine. Svaka naredna faza dobija pun sopstveni rok. Dodatno mafijaško glasanje ostaje odvojeno od dnevnog i koristi postojeći ishod bez napada pri poslednjem nerešenom krugu ili odsustvu važećih glasova.

- **Otkrivanje uloge.** Kad je uključeno, javni jutarnji i dnevni rezultat prikazuju ulogu u trenutku eliminacije, iz `LifeEvent`. Povratak oživljenog igrača objavljuje se zasebno. Kad je isključeno, polje uloge izostaje. Završni pregled početnih i konačnih uloga ostaje dostupan po postojećim pravilima. Dobrovoljni odlazak ne prikazuje ulogu tokom igre ni kada je opcija uključena.
- **Preskakanje diskusije.** Kad je uključeno, ostaje stroga većina živih i mogućnost povlačenja glasa do prelaza. Ućutkani mogu glasati, a Gradonačelnik ima jedan glas. Kad je isključeno, server odbija zahtev i diskusija prelazi u glasanje po roku.
- **Preskakanje eliminacije.** Kad je uključeno, ostaje postojeća opcija glasanja, sa težinom dva za Gradonačelnika i sadašnjim poređenjem zbirova. Kad je isključeno, server odbija eksplicitan glas za preskakanje. Jednak najveći zbir ili nula važećih glasova daju `TIE` ili `NO_VOTES`, uz redovan prikaz rezultata i sledeću noć ako nema pobednika. Time se izbegava nasumična eliminacija ili uvođenje dnevnog dodatnog kruga. Odsustvo glasa ostaje moguće pri isteku roka.
- **Početne vrednosti CUSTOM.** Noć 30 s, diskusija 120 s, glasanje 30 s, otkrivanje uloga isključeno, oba preskakanja uključena. Jedan mafijaš, automatske osnovne uloge i ostale uloge `OFF`. Sačuvana podešavanja imaju prednost pri revanšu.

## 6. Dobrovoljni izlazak i domaćinstvo

**Zahtev.** Igrač potvrđuje izlazak i odmah se vraća na početni ekran. Server primenjuje posledicu na kraju tekuće faze. Odlazak je nepovratan za aktivnu partiju, ne donosi pobedu i ne dozvoljava oživljavanje. Mrežni prekid zadržava postojeće ponovno povezivanje. Odlazak domaćina prenosi domaćinstvo.

**Evidencija i redosled.** Odvojiti nameru izlaska i završen odlazak od oznake `alive`. Prihvatanje namere odmah blokira nove akcije, glasove, izmene i pristup privatnim podacima. Ranije prihvaćene akcije i glasovi zadržavaju postojeća pravila validnosti. Pod bravom sobe prvo razrešiti stvarne ishode faze, zatim grupno primeniti odlaske i njihove efekte, pa proveriti pobednike. Ranije prihvaćeni glasovi za diskusiju ostaju važeći. Namera sama ne predstavlja potvrdu ili glas.

**Noć.** Prvi rok i mafijaški međukrugovi deo su jedne logičke faze. Na prvom roku zamrznuti blokade i nemafijaške izbore po postojećim pravilima. Namera napuštanja ne briše te izbore, ne otključava ih i ne preračunava blokade. Prihvaćeni mafijaški glas važi u krugu u kom je podnet i broji se ako je neblokiran i inače validan. Već prihvaćen validan odlučujući glas ostaje važeći. Kada je potreban novi krug ili automatski izbor jedine mete, pravo na napad zahteva živog neblokiranog mafijaša koji ostaje u partiji. Odlazeći ne može glasati u novom krugu niti menjati prethodne izbore. Završni status odlaska primeniti posle razrešenja cele noći. U međukrugu automatski izabrati jedinu validnu metu kada postoji važeće pravo na mafijaški napad. Bez validne mete ili prava na napad preskočiti napad.

**Domaćinstvo.** Po prihvatanju namere odlaska domaćina izabrati najranije pridruženog povezanog člana bez namere ili završenog odlaska. Ako nema povezanih, izabrati najranije pridruženog preostalog člana. Eliminisani član može biti domaćin. Privremeni prekid sam po sebi ne pokreće prenos. Ako svi odu, završiti bez pobednika i ukloniti sobu i tajmere.

**Mobilni tok i mreža.** Potvrdom odmah vratiti igrača na početni ekran. Nameru pouzdano sačuvati lokalno i ponovno poslati po obnovi mreže ili ponovnom pokretanju. Vezati zahtev za originalnu sesiju i gameId, obraditi ga idempotentno, odbiti zastareli zahtev i sprečiti da kasni odgovor obriše novu sesiju. Izlazak iz `GAME_OVER` čuva zaključani rezultat. U `WAITING` otišli igrač može ući novom sesijom.

### API za odlazak i prisustvo

Ruta `POST /api/rooms/{code}/game/leave` dostupna je u standardnom backendu. Zahteva `X-Session-Token` i JSON telo sa
`gameId`. Uspeh i ponavljanje sa istom zadržanom sesijom vraćaju `202`
bez tela. Neispravan ID vraća `400`, tuđi ili uklonjeni token `401`,
zastarela partija `409`, a uklonjena soba `404`. Zadržani token odlazećeg
služi samo za ponavljanje zahteva u istoj partiji.

Namera odmah ukida pristup privatnim podacima i narednim akcijama.
Do granice faze ostaju važeći već prihvaćeni glasovi i izbori, kao i
postojeći skupovi potrebnih potvrda i glasača. Ako nedostaje potvrda
igrača koji odlazi, serverski rok završava fazu. Obrada grupe ne upisuje
događaj smrti. Oživljavanje igrača sa prihvaćenim odlaskom se preskače
bez trošenja sposobnosti. U `GAME_OVER` odlazak se primenjuje odmah,
a zaključani rezultat ostaje isti. Pri resetu se uklanja staro članstvo.

Prisustvo se evidentira kroz `POST /api/rooms/{code}/presence` sa
`X-Session-Token`, bez tela zahteva, uz odgovor `204`. Server vezuje signal
za člana sobe i smatra ga svežim 30 sekundi. Klijent šalje signal po ulasku ili nastavku sesije, zatim približno svakih 10 s
dok je u prvom planu, i ponovo odmah nakon oporavka mreže. Signal je
zajednički za istog autentifikovanog člana. Više veza ga obnavlja, a
zatvaranje stare veze ne poništava svež signal. Gubitak signala, star ili
anoniman WebSocket ne menja članstvo i ne pokreće prenos domaćinstva.

Na granici faze prvo se razrešavaju stvarne eliminacije, potom grupni
odlasci i njihove posledice po uloge, zatim pobeda. Odlazak uklanja metu
Mimic-a bez ponovnog izbora i pretvara živog Dželata koji ostaje u Ludu,
osim kada već odlučuje stvarna dnevna eliminacija mete. Kurva koja ostaje
postaje Mafijaš i dobija privatno obaveštenje. Odlazak može završiti
partiju i na granici otkrivanja uloge ili diskusije. Jutarnji i dnevni
rezultati zadržavaju prikaz stvarnih eliminacija.

Prihvaćeni mafijaški glasovi računaju se u tekućem krugu. Za sledeći
krug kandidati sa namerom odlaska izostaju, a jedina preostala meta
bira se automatski samo ako živ neblokirani mafijaš može glasati u
novom krugu. To ne ukida važeću većinu koja je nastala iz prethodno
prihvaćenih glasova u tekućem krugu. Zaključane noćne akcije se ne
otvaraju ponovo. Konačna obrada odlazaka ostaje na kraju noći.

Klijent pre lokalnog prekida sesije čuva originalni kod, gameId i token
u SecureStore-u. Ponovljeno slanje koristi originalni zapis i ne menja
novu sesiju. Dok zahtev ne stigne do servera, igrač je za server i dalje
član partije. Javni prikaz označava završeni odlazak poljem `departed`,
bez uloge i bez menjanja prethodno evidentirane eliminacije.

## 7. Granični slučajevi

| Slučaj | Usvojeno ponašanje |
| --- | --- |
| Dželatova meta ode | Živi Dželat koji ostaje postaje Luda. Ako je meta stvarno eliminisana na istoj granici, za interakciju važi stvarni uzrok eliminacije. |
| Mimicova meta ode | Sam odlazak ne prenosi ulogu i ne dodeljuje novu metu. Stvarna eliminacija na istoj granici zadržava pravilo nasleđivanja. |
| Kurvin partner ode | Kurva postaje običan Mafijaš. |
| Ranije prihvaćena akcija ili glas | Obraditi prema postojećim pravilima faze, uključujući blokade, zaštite i dvostruki glas Gradonačelnika. |
| Eliminacija i odlazak istog igrača | Stvarna eliminacija ima prednost za interakcije uloga. Odlazak ipak isključuje pobedu i kasnije oživljavanje, uključujući već eliminisanog posmatrača. |
| Posebna pobeda | Odlazeća Luda ili Dželat nemaju pravo na pobedu. Za podobne igrače važe postojeći uslovi i redosled prioriteta. |
| Nerešeno ili bez glasova | `TIE` ili `NO_VOTES` bez eliminacije i uz redovan prelaz, uključujući slučaj kada je preskakanje eliminacije isključeno. |
| Višestruki odlasci i poslednji član tima | Obraditi grupno pre konačne pobedničke provere. Isključiti otišle iz živih i iz liste dobitnika. Ako nema podobnog člana pobedničkog tima, ishod je `DRAW`. |

## 8. Uticaj na 19 uloga

| Uloga | Postojeće ponašanje i provera za v0.3 |
| --- | --- |
| Mafijaš | Običan popunjava mafijaška mesta kada konfiguracija dozvoljava. Svi živi specijalisti i dalje mogu voditi zajednički napad bez običnog Mafijaša. |
| Kurva | Zadržava izbor mete i negativan detektivski nalaz. Obavezna provera partnera pri startu, uz konverziju pri njegovom odlasku. |
| Čistač | Prikriva drugog živog mafijaša. Za početnu dodelu mora imati saigrača. Kasnije može ostati sam, uz praznu listu meta za prikrivanje. |
| Falsifikator | Menja detektivski nalaz za protivnika u istoj noći. Bez Detektiva ostaje validna uloga. |
| Doušnik | Čita stvarnu ulogu protivnika. Nalazi pripadaju vlasniku i ne objavljuju se uz izlazak ili eliminaciju. |
| Hipnotizer | Blokira izabranog živog protivnika. Sačuvati prvenstvo Tamničara i zamrznuti ishod blokada u mafijaškom međukrugu. |
| Civil | Zadržava sumnju i popunjava slobodna gradska mesta. Obavezan najmanje jedan u EXTENDED. |
| Doktor | Opcioni specijalista u EXTENDED, uključujući mala predvorja. Zadržava samolečenje i zaštitu od običnih napada. |
| Detektiv | Opcioni specijalista u EXTENDED. Privatni binarni nalaz zadržava uticaj Kurve, Čistača i Falsifikatora. |
| Novinar | Atomski izbor dve žive mete i privatno poređenje stvarnih timova. Pri daljem smanjenju broja živih izbor može biti nedostupan. |
| Tamničar | Zadržava zaštitu, blokadu i ograničenje uspešnog zatvaranja iste mete uzastopno. |
| Šerif | Zadržava opcioni napad i posledicu pogrešnog izbora. Odlazak je odvojen od kaznene smrti. |
| Sveštenik | Jednokratno oživljava ranije eliminisane. Otišli, uključujući ranije eliminisane koji su zatim otišli, izostaju iz meta i razrešenja. |
| Telohranitelj | Štiti metu uz žrtvu po postojećem redosledu zaštita. Događaj žrtve ostaje eliminacija. |
| Gradonačelnik | Dvostruk glas za eliminaciju i za eksplicitni skip kada je dozvoljen. Jedan glas za kraj diskusije. |
| Luda | Posebna pobeda samo za dnevno izglasavanje i samo dok je podobna za pobedu. |
| Serijski ubica | Zadržava nezavisan napad, jednokratni štit i pobedu kao poslednji živi. Odlaskom prestaje da odlaže timsku pobedu. |
| Dželat | Tajna gradska meta, prioritet posle Lude, konverzija pri noćnoj smrti mete. Za dobrovoljni odlazak mete važi pravilo iz graničnih slučajeva. |
| Mimic | Prva meta i preuzimanje uloge, tima i stanja sposobnosti pri smrti mete. Sam odlazak mete gasi vezu bez zamenske mete. |

Testirati postojeće slučajeve u kojima Mimic preuzme specijalnu ulogu, a Sveštenik potom oživi prethodnog nosioca. Statusi CUSTOM opisuju početnu dodelu. Kasnije transformacije u Mafijaša, Civila ili Ludu i povratak obične uloge rade prema postojećim pravilima čak i ako je ta uloga bila `OFF` za start.

## 9. Mobilni klijent i revanš

- Zajednički obrazac podešavanja u `create-room.tsx` i `lobby.tsx` koristi `types/room.ts`, `roomService` i `rematchService`. Domaćin uređuje u `WAITING`, ostali vide pravila. Prikazati trenutni broj igrača, predloženi raspon mafije i razlog odbijanja starta. Server presuđuje kada se sastav promeni između osveženja i starta.
- `DiscussionView` i `VotingView` koriste merodavne opcije partije. `DayTimer`, `NightActionView` i fazni hookovi koriste rok servera uključujući ponovno povezivanje. `DayResultsView` i `VoteResultsView` prikazuju ulogu samo kada je poslata. Domaćinstvo se čita iz osveženog stanja.
- Dodati potvrđeni izlazak na `game.tsx`, uključujući posmatrača, uz koordinaciju sa `RoomContext`, `SessionResume` i SecureStore redom operacija. Prekinuti osvežavanje stare sesije i uskladiti tekstove na srpskom i engleskom.
- Tekuća podešavanja sobe ostaju pri resetu kao početne vrednosti. Novi start pravi novi gameId iz trenutnog spiska i podešavanja. Očistiti sve akcije, rezultate, ciljeve, tajmere, privatnu istoriju i statuse odlaska prethodne partije. Ukloniti otišle iz članstva pri resetu, uz mogućnost da uđu u novi lobi novom sesijom. Lokalni zaostali zahtev za izlazak i stari fazni odgovori ne smeju menjati novu sesiju.

### Neutralne kontrole u CUSTOM obrascu

Ovo su ograničenja mobilnog obrasca. Server zadržava pravila raspodele iz odeljka 3 i proverava stvarni broj igrača pri startu.

- Bez obavezne neutralne uloge aktivne su sve četiri kontrole. Domaćin može označiti više uloga kao `RANDOM`, a server može dodeliti najviše jednu.
- Kada domaćin izabere `REQUIRED`, druge tri uloge prelaze na `OFF`, njihove kontrole su onemogućene i prikaz je zatamnjen. Kontrole obavezne uloge ostaju aktivne. Uklanjanje obaveznog statusa ponovo omogućava ostale kontrole uz zadržavanje njihovog `OFF` statusa.
- Kapacitet sobe manji od osam igrača isključuje sve neutralne uloge i njihove kontrole. Povećanje kapaciteta na osam ili više omogućava kontrole i zadržava `OFF`. Trenutni broj prisutnih igrača utiče na spremnost za start. Konfiguracija za buduće učesnike može se sačuvati i u nepotpunom lobiju.
- Učitavanje serverskih podešavanja čuva sve primljene statuse, uključujući kombinaciju `REQUIRED` i `RANDOM` neutralnih uloga. Izmena nacrta ili čuvanje normalizuje onemogućene statuse na `OFF`. Otkazivanje odbacuje nacrt, a revanš ponovo učitava sačuvana serverska podešavanja.

## 10. Bezbednosni i regresioni rizici

- Race starta, izmene, ulaska, izlaska i rokova. Koristiti istu bravu sobe, proveru identiteta sobe i gameId, finalizaciju intervala jednom i atomsku validaciju spiska pre starta.
- Otkrivanje izvučenih uloga kroz javni pregled podešavanja, izuzetke, tokene, WebSocket ili zajednički DTO. Testirati stvarni JSON po fazama iz perspektive domaćina, saigrača i posmatrača. Tajni ciljevi, istorija nalaza i tokeni ostaju van javnih odgovora i logova.
- Aktivni pristup nakon namere odlaska, ponovljeni zahtevi i asinhroni mobilni odgovori. Proveriti autorizaciju u svim postojećim privatnim čitanjima i upisima, uz zasebnu potvrdu ponovljenog zahteva.
- Konfiguracija bez rešenja, neuniformno izvlačenje zbog ponovljenih pokušaja, previše ili premalo neutralnih i postave bez meta. Proračunati ostvarive izbore pre izvlačenja i razlikovati nedostupnu pojedinačnu sposobnost od nevažećeg sastava.
- Nenamerna promena CLASSIC toka, zaključavanja mafijaških krugova i pobedničkog prioriteta. Sačuvati iste odluke za scenarije bez izlaska i novih opcija. Istorijske EXTENDED testove raspodele zameniti novim očekivanjima samo tamo gde je kompozicija promenjena. Zadržati kontrolisane postave za postojeće interakcije.
- Nestanak sobe pri restartu servera i isporuka namere tokom prekida. Obuhvat ostaje LAN i memorijski repozitorijum. Produkcijska autorizacija WebSocket pretplate i javna infrastruktura ostaju u kasnijem izdanju.

## 11. Plan testiranja

**Automatski.** Za svaki broj 4–20 proveriti CLASSIC sastav, sve EXTENDED pragove i invarijante i CUSTOM minimalni i maksimalni broj mafijaša. Kontrolisanim izvorom slučajnosti pokriti obe strane praga 50%, svaki ostvarivi broj specijalista, izbor kombinacije, slučajeve bez validne neutralne grane i sa samo neutralnom granom. Uporediti validaciju sa nezavisnom enumeracijom malih postava. Pokriti automatsko popunjavanje osnovnim ulogama, jedinstvenost, najviše jednu neutralnu, preduslove Kurve i Čistača i više obaveznih neutralnih uloga. U HTTP proveri promeniti sastav između čuvanja i starta i proveriti da odbijanje ostavlja lobi bez aktivnog tajmera.

Kontrolisanim satom proveriti sve opcije rokova, rani završetak potvrda, diskusiju i skip, oba mafijaška međukruga, isteke i zastarele zahteve. Pokriti oba stanja prekidača, ponašanje pri nula glasova i nerešenom zbiru, oživljavanje i ulogu iz trenutka stvarne smrti. Dodati determinističke scenarije izlaska za svaki red tabele, uključujući preklapanje sa rokom, izglasavanje odlazeće Lude, više namera, poslednjeg domaćina i ponovljen zahtev posle izgubljenog odgovora. Proveriti zabranu vraćanja i oživljavanja i timski rezultat bez otišlih. Testirati reset, novo podešavanje, novi gameId i nevažeće stare zahteve. Proširiti postojeću HTTP matricu i simulator za nasumični EXTENDED, CUSTOM i odobrene scenarije napuštanja. Ponoviti regresije svih uloga i provere izolacije test pokretača.

Na mobilnom pokriti korisnički obrazac, prikaz serverovih grešaka, dozvole domaćina, dugmad po opcijama, prikaz rezultata, obnavljanje sesije i zaštitu nove sesije od kasnog odgovora stare. Proći Maven suite, Node testove, TypeScript, ESLint, Python provere i Expo export za iOS, Android i web. Evidentirati provere po platformi.

**Praktično.** Koristiti [MANUAL_TEST_PLAN.md](MANUAL_TEST_PLAN.md) za odložene Android i grupne provere. Na fizičkom iPhone-u i Androidu proći kreiranje i izmenu CUSTOM sobe, krajnja trajanja, oba jezika, privatnost 19 uloga, Gradonačelnikov dvostruki glas, dva mafijaška međukruga i aktivni izlazak po fazama. Proveriti pozadinu, gašenje aplikacije, gubitak Wi-Fi veze, obnavljanje učesnika i posmatrača i potvrđeni izlazak sa izgubljenim odgovorom. Zabeležiti uređaj, postavu, fazu, očekivanje i ishod bez tokena ili privatnih uloga u deljenim logovima. U stvarnoj grupi od najmanje osam igrača odigrati novi EXTENDED i CUSTOM, uključiti različita pravila, prenos domaćinstva i revanš u istoj sobi, pa odigrati CLASSIC regresiju.

## 12. Redosled implementacije

1. Zapisati očekivane test slučajeve za usvojena pravila. Tehničke nejasnoće razrešiti pre odgovarajuće etape.
2. Uvesti serverov model podešavanja i čist validator postave. Implementirati i proveriti novi EXTENDED uz kompletnu CLASSIC regresiju.
3. Uvesti CUSTOM raspodelu i validaciju pri startu, obradu podešavanja u lobiju i zaštitu revanša.
4. Dodati serverske rokove i opcije, pa ih povezati sa mobilnim obrascem i prikazima rezultata.
5. Uvesti životni ciklus izlaska, prenos domaćinstva, ulogama specifične posledice, mrežni oporavak i mobilnu potvrdu.
6. Proširiti HTTP i automatizovane regresije, zatim završiti praktičnu i grupnu proveru.

## 13. Tehnička pitanja pre javne aktivacije

- Na uređajima potvrditi slanje signala odmah po obnovi sesije, isticanje
  posle 30 sekundi i prenos domaćinstva kada je starija veza ugašena posle
  obnove novije veze. Postojeća neautentifikovana pretplata na sobu nije
  signal prisustva.
- Potvrđeno pravilo međukruga i obrada konačnih HTTP odgovora klijenta su opisani u odeljku 6. Mobilni klijent završava obradu zahteva posle `202`, `400`, `401`, `404` ili `409` i ponavlja prolazne greške.
