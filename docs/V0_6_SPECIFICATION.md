# MAFIJA v0.6 — Visual Identity, Illustrations & Animations

Etapa A definiše plan na grani `feature/v0.6-illustrations-animations`.
Polazni `v0.5.0-alpha` je lokalni LAN kandidat na commitu
`7155ac5c1a34c5ba01a0a28f38fa456790ef4224`. Evidencija sadrži 851/851
automatizovanih testova, 72/72 HTTP scenarija i otvorene fizičke provere
za iOS, Android, Philips TV i stvarnu grupu. One se prenose u plan
završne provere. [Release notes v0.5](RELEASE_NOTES_V0_5_0_ALPHA.md#otvorene-fizičke-provere)

Obim v0.6 je vizuelni sloj mobilne aplikacije i Cinema Party TV-a.
Polazna tačka je odobreni Criminal Investigation izgled. Pravila igre,
autoritet servera, autorizacija, rokovi, audio lease i javna audio sekvenca
ostaju postojeći. Na početku svake vizuelne etape odobravaju se predloženi
uzorci, a na kraju stvarni prikaz.

## Odobreni kreativni pravac i stanje etape B

**Etapa B je završena uz korisničko vizuelno odobrenje.** Potvrđeni su
samostalni logo, mobilni početni ekran, splash, app icon i Cinema Party
TV lobi. Fizička provera nativnih ikona i splash-a na iOS-u i Androidu
ostaje otvorena.

Korisnik je odobrio **Cinematic Noir**, vizuelne reference iz perioda
**1920–1940** i **umerene filmske animacije**. Odobreni raspored i
Criminal Investigation UI/UX ostaju osnova prikaza.

Samostalni logo sastoji se od centralnog metalik slova **M**,
nakrivljenog crnog šešira sa crvenom trakom i originalnog lovorovog
venca. Maska providnosti zadržava originalne RGB piksele znaka i
uklanja podlogu, ukrase i okvir, uključujući prostor između listova,
slova i šešira. Uređajske varijante izvode se iz tog providnog znaka.

[Odobrena poleđina karte](../mobile/assets/visual/originals/mafija-role-card-back.png)
je zaseban resurs za etapu D, sačuvan bajt za bajt, 1025 × 1534 px, sa SHA-256
`f292da17464500906ccd17a0b99dc0c42911ffbfc9a4755be35f06d5dffdabe1`.
Poleđina sadrži puni art deco okvir i crnu, tamnocrvenu i metalik
srebrno-zlatnu paletu. Ostaje u arhivi grafike do etape D.

Brending je povezan sa početnim ekranom, Expo konfiguracijom i
zaglavljem TV lobija i uparivanja. TV dobija marku i favicon iz
istog direktorijuma kao telefon. Ikone imaju namensku tamnu podlogu
i margine prema sistemu. Oba splash-a koriste centriran providni znak
i natpis **MAFIJA** ispod. Za proveru hladnog starta i sistemskih maski
koristi [fizički test plan](../MANUAL_TEST_PLAN.md#v06-etapa-b--nativni-brending).

Devet izvedenih fajlova zauzima ukupno 720.350 B, uključujući
punu bezgubitnu verziju za grafički pregled. Početni ekran i TV lobi
koriste kompaktni izvoz. TV znak i favicon zajedno zauzimaju 26.066 B.
Kod punog providnog PNG-a provereno je da svih 132.153 vidljivih ili
delimično vidljivih piksela zadržava iste RGB vrednosti kao izvor.
Prošli su 654 backend, 161 mobilni i 15 TV testova, TypeScript,
ESLint, TV build, Expo export za iOS, Android i web i `git diff --check`.
Chrome provera obuhvatila je 240 rasporeda, 30 javnih varijanti ishoda
i celu CUSTOM Cinema partiju sa TV zvukom nad upakovanim JAR-om.
Prikazi splash-a i ikona za odobrenje su simulacije. Fizički izgled
na iOS-u, Androidu i Philips TV-u ostaje za proveru.

## Etapa C — ilustracije uloga

Integrisano je 19 od 19 odobrenih ilustracija. Isporučuje se 38 WebP
fajlova ukupne veličine 2,92 MiB, uključujući 362 KiB minijatura za TV.
Checkpoint etape C beleži 832 uspešna automatizovana testa. Objedinjeni
fizički pregled i konačno vizuelno odobrenje C–E ostaju otvoreni.
[Evidencija ilustracija](V0_6_ROLE_ILLUSTRATIONS.md)

## Etapa D — Criminal Dossier

Korisnik je odobrio koncept B, Criminal Dossier. Zajednički RoleCard
koristi odobrenu ilustraciju, papir sa teksturom, oznaku tima i broj
dosijea iz redosleda zajedničkog kataloga. Naziv i tim dolaze iz SR/EN
prevoda. Sposobnost i uslov pobede nalaze se u zasebnom dokumentu.
Završni dosijei zadržavaju kompaktni prikaz.

Obe strane koriste isti okvir sa odnosom izvornog PNG-a 1025:1534.
Poleđina je identična za svih 19 uloga i koristi originalni fajl.
Automatizovano su provereni svi prednji prikazi u oba jezika, jedinstvena
poleđina, dimenzije okvira, timske boje i odvajanje teksta sposobnosti.
Prošlo je 163 mobilna testa, TypeScript i ESLint. Fizička i konačna
vizuelna provera čeka objedinjeni prolaz C–E.

## Etapa E — privatni Cinematic Flip

Mobilni prikaz tokom `ROLE_REVEAL` prvo postavlja zajedničku poleđinu.
Prednja strana montira se nakon dodira karte ili dugmeta za otkrivanje.
Reanimated okreće kartu za 180° oko vertikalne ose tokom približno 1100 ms.
Na prednjoj strani kratko se pojavljuje prigušena boja tima. Opis sposobnosti
i uslov pobede postaju vidljivi po završetku pokreta. Igrač može odmah
potvrditi ulogu ili izabrati „Prikaži odmah“.

Server i dalje određuje trenutak prelaska faze i rok za potvrdu. Animacija
se prekida pri izlasku iz faze, a zahtev za trenutno otvaranje, Reduced
Motion, pozadina, istek ili gubitak veze završavaju tekući pokret. U okviru
otvorenog prikaza stanje se pamti prema ID-ju sobe, igrača i partije.
Nova partija dobija istu neutralnu poleđinu. Privatna ilustracija koristi
trenutnu autorizovanu ulogu koju je vratio server.

Dodir za otkrivanje pokreće postojeći lokalni zvuk i haptički efekat prema
ličnim preferencama, jednako za sva tri tima. TV nema pristup toj
interakciji ili povratnoj informaciji. Ponovno iscrtavanje i preskakanje
animacije ne ponavljaju efekat.

Automatizovano su provereni normalni pokret, neposredna potvrda, prekid i
Reduced Motion, privatna i lokalno podesiva povratna informacija, svih 19
karata na oba jezika i regresije C–E. Prošlo je 654 backend, 164 mobilna
i 16 TV testova, uz 21 dodatni Python test. Prošli su TypeScript, ESLint,
TV build i Expo export za iOS, Android i web. Chrome je proverio detalje
svih 19 uloga u SR/EN, privatni preklop i potvrdu, završne dosijee u
stvarnim CUSTOM partijama sa 6 i 20 igrača, 240 TV rasporeda i 30
varijanti javnih događaja i završnica. Fizički i konačni vizuelni pregled
sledi prema [objedinjenom planu](../MANUAL_TEST_PLAN.md#v06--objedinjena-fizička-provera-etapa-ce).

Korisnik je u objedinjenom pregledu odobrio 9 od 11 stavki. Raspored
početnog otkrivanja je zbijen, sa prilagodljivom kartom, opisom ispod nje
i potvrdom u fiksnom podnožju unutar safe area prostora.

Tokom aktivnih dnevnih i noćnih faza mala neutralna karta stoji u
zaglavlju. Private Role Peek koristi trenutnu autorizovanu ulogu i
prikazuje je samo dok je prst zadržan. Kompaktni dosije koristi kadriranu
minijaturu uz naziv uloge, sa celim opisom sposobnosti i uslovom pobede
odmah ispod, bez skrolovanja. Otvaranje traje 240 ms, a pri
otpuštanju ili prekidu odmah se uklanja ceo privatni prikaz. Promena
faze, uloge ili partije, gubitak veze, pozadina i gubitak fokusa ekrana
poništavaju držanje. Reduced Motion uklanja pokret, a VoiceOver i
TalkBack mogu na zahtev pročitati naziv, sposobnost i uslov pobede.
Nema aplikacijskog zvuka, vibracije ni serverske komande. Privatni
nalazi su dostupni preko zasebne kontrole.

Posle ove dorade prošlo je 165 mobilnih i 16 TV testova. Prošli su
TypeScript, ESLint i Expo export za iOS, Android i web. Chrome je
proverio produkcijski tok na 320 × 568 i 430 × 932, SR/EN, držanje,
puštanje i otkazivanje dodira, očuvanje neposlatog izbora noću i pri
glasanju, javni TV prikaz bez promena i neutralnu poleđinu posle revanša.

Lobi i partija koriste isto mobilno zaglavlje sa centriranim MAFIJA
logom. U lobiju je strelica za povratak levo, a meni desno. U partiji
je meni levo, a privatna karta desno. Dugme **⋯** otvara vertikalni
meni preko ekrana, sa zvukom, podešavanjima i TV kontrolom za domaćina.
Zvuk, podešavanja i privatni nalazi zatvaraju se znakom **×**.
Strelica iz lobija otvara postojeću potvrdu izlaska.

Korisnik je potvrdio da je testirao dorađeni mobilni prikaz i da radi.
Odobren je lokalni checkpoint. Zasebna fizička potvrda privatnosti
sa uparenim TV-om ostaje otvorena.

### Nastavak nakon pauze

Prvo evidentirati rezultate fizičkog pregleda C–E. Po odobrenju nastaviti
etapu F iz checkpointa E na istoj grani. Za F polazni događaji su
autoritativne promene javne faze i runde. Najpre proveriti prelaz na
diskusiju i glasanje, bez vezivanja završetka prikaza za serverski tajmer
ili audio. Primeni isti princip oporavka i Reduced Motion kao u etapi E.

## Gde se grafika danas prikazuje

| Površina | Izvor i trenutno ponašanje |
| --- | --- |
| Mobilni `PlayerDossier` i `PlayerDossierGrid` | [dossiers.tsx](../mobile/src/components/investigation/dossiers.tsx) crta glavu i ramena od React Native elemenata, sa okvirom od 68 ili 44 dp iz [theme.ts](../mobile/src/components/investigation/theme.ts). Isti dosije koriste lobi, noćne i dnevne mete, diskusija, jutro, rezultati glasanja i završnica. Crveni X i oznaka odlaska pripadaju statusu kartice. |
| Mobilna karta uloge | [RoleCard.tsx](../mobile/src/components/investigation/RoleCard.tsx) koristi zajedničku poleđinu i ilustrovanu prednju stranu prema ID-ju uloge. [game.tsx](../mobile/src/app/game.tsx) koristi autorizovanu privatnu ulogu za otkrivanje i za lični dosije. |
| Javna arhiva uloga | [HelpContent.tsx](../mobile/src/components/help/HelpContent.tsx) koristi minijature u mreži i `RoleCard` u detalju. [roleDossiers.ts](../mobile/src/i18n/roleDossiers.ts) mapira svih 19 ID-jeva na statički opis i tim, a lokalizovani nazivi dolaze iz `gameTranslations`. Zapisi arhive nemaju veze sa dodelama igračima. |
| Završni mobilni dosijei | [GameOverResultView.tsx](../mobile/src/components/game/GameOverResultView.tsx) koristi `finalRole`, `finalTeam` i `finalStatus` iz autentifikovanog rezultata. Prikaz minijature, teksta i boje ograničen je na odgovarajući `gameId` i završenu sobu. |
| TV dosijei | [investigation.ts](../tv/src/investigation.ts) gradi običnu i završnu mrežu i izdvojene kartice. [board.ts](../tv/src/board.ts) koristi javnu projekciju. Minijature su dostupne uz dozvoljeno javno otkrivanje uloge u jutarnjem ili glasačkom ishodu i za sve završne uloge pri `GAME_OVER`. Ostali prikazi zadržavaju neutralni portret. |
| Logo i identitet | [Mobilni početni ekran](../mobile/src/app/index.tsx) prikazuje kompaktni znak i postojeći tekstualni naslov. [TV HTML](../tv/src/index.html) koristi isti znak u lobiju i pri uparivanju. Postojeći prikaz aktivnih faza zadržava tekstualno zaglavlje. Web favicon i nativne ikone koriste namenske izvoze. |

Autoritativni ključ kataloga ilustracija je [serverski enum Role](../backend/src/main/java/com/mafija/backend/model/Role.java).
Lokalizovani tekst ostaje u interfejsu. Arhiva prima katalog ID, privatni
prikaz trenutni autorizovani ID, a završni prikaz autoritativni
`finalRole`. U slučaju transformacije prikazuje se uloga koju je
server vratio za taj prikaz.

### Pakovanje po platformama

- Aplikacija je na Expo SDK 58. [app.json](../mobile/app.json) koristi
  PNG od 1024 × 1024 za opštu i iOS ikonu, tri kvadratna adaptivna
  Android sloja od 1024 px i PNG favicon od 48 px. Nativni splash
  koristi pozadinu `#0A0607`, samostalni znak i naziv aplikacije na
  obe platforme, sa širim marginama na Androidu. Expo Router generiše server
  web export. Nativne ikone i splash odobravaju se u sopstvenom nativnom
  buildu, uz hladan start na oba sistema. Expo Go i web ne potvrđuju nativni
  izgled. [Expo konfiguracija](https://docs.expo.dev/versions/v58.0.0/config/app/) · [Expo ikone i splash](https://docs.expo.dev/develop/user-interface/splash-screen-and-app-icon/)
- Mobile registruje oba WebP izvoza kroz literalni Metro
  `require.context()` ograničen na isporučne fajlove uloga. Isti
  katalog koristi se u iOS, Android i web exportu. Dekodiranje na
  fizičkim iOS i Android uređajima ostaje za proveru.
  [Expo statički resursi](https://docs.expo.dev/develop/user-interface/assets/)
- [TV build](../tv/scripts/build.mjs) kopira dva postojeća PNG fajla
  brendinga i 19 odobrenih minijatura u `tv/dist/visual/`. Proverava
  digest i pojedinačni budžet minijature pre kopiranja. Maven profil
  `cinema-tv` pakuje resurse pod `/tv/visual/`, sa verzionisanim
  URL-ovima. Arhivski PNG originali ostaju odvojeni od isporuke.
- [Zajednički katalog](../mobile/assets/visual/index.json) beleži
  serverske ID-jeve, izvorna imena i digest sva tri fajla po ulozi.
  Automatizovana provera potvrđuje skup uloga, dimenzije i budžete.
  [Evidencija isporuke etape C](V0_6_ROLE_ILLUSTRATIONS.md)

## Inventar i predloženi budžeti

Dimenzije su u pikselima, veličine u KiB po fajlu. Limiti su ciljevi za
prototip. Lokalne radne originale čuvati odvojeno od optimizovanih
isporuka. U matrice tema, kartice i grafiku ne upisivati lokalizovani
tekst, nadimak ili identitet igrača.

| Resurs i predložena putanja | Format, dimenzije i providnost | Maksimum | Optimizacija i upotreba |
| --- | --- | ---: | --- |
| `brand/mafija-logo.png`, `brand/mafija-mark.png` | PNG 651 × 595 i PNG 256 × 256, oba sa alfom | 360 / 60 | Izvorni pikseli izdvojenog znaka u većem izvozu za pregled i izradu manjih varijanti. Kompaktni PNG za mobilni početni ekran, TV lobi i uparivanje. |
| `brand/mafija-app-icon.png` | Neproziran PNG 1024 × 1024, 1:1 | 220 | Opšta i iOS ikona iz odobrenog rasterskog izvora. |
| `brand/mafija-android-{foreground,background,monochrome}.png` | 3 PNG sloja od 1024 × 1024, 1:1. Foreground i monochrome sa alfom, background neproziran | 100 / 100 / 40 | Znak unutar sigurne zone adaptivne maske. Proveriti kružne, kvadratne i tematske launcher prikaze. |
| `brand/mafija-splash-{ios,android}.png` | PNG 512 × 512, 1:1, alfa. Pozadinu zadaje Expo konfiguracija | 80 po platformi | Centriran samostalni logo sa natpisom MAFIJA. Android ima dodatne sistemske margine. |
| `brand/mafija-favicon.png` | PNG 48 × 48, 1:1, alfa | 12 | Zajednički izvozni izvor za TV favicon i Expo web. Proveriti čitljivost u tabu pri 16 i 32 px. |
| `roles/<slug>-portrait.webp` × 19 | WebP 768 × 1024, 3:4, neproziran | 160 | sRGB, lice u zoni kvadratnog izreza. Mobilni privatni dosije i detalj arhive. Izvedeno iz dostavljenih PNG originala odobrenih u etapi C. |
| `roles/<slug>-thumb.webp` × 19 | WebP 256 × 256, 1:1, neproziran | 32 | Izrez iz istog ilustrativnog mastera, proveriti čitljivost na 44 dp i u 4K TV mreži. Mobilna arhiva, dozvoljeni javni prikazi i završne mreže oba klijenta. |
| `originals/mafija-role-card-back.png` | Arhivski PNG 1025 × 1534, neproziran, izvorni uspravni odnos oko 2:3 | Izvor 2.373.761 B | Odobrena poleđina za etapu D. Budžet i izvedeni prikaz utvrditi u toj etapi. Izvor se čuva neizmenjen. |
| Okviri i statusi | Postojeći RN/CSS slojevi. Tamponi i statusi prate postojeći prilagodljivi raspored | 0 | Ponovo koristiti neutralnu siluetu, X, znak odlaska i pečate. Osvetljenje i prelazi iz programskih slojeva uz iste boje i tipografiju. |
| Opciono `fx/paper-grain.webp` | Tiling WebP 256 × 256, 1:1, neproziran | 16 | Samo ako postojeća programska tekstura nije dovoljna za odobreni uzorak. Porediti čitljivost i trošak iscrtavanja na oba klijenta. |

Putanje `brand/`, `roles/` i `fx/` nastavljaju se na
`mobile/assets/visual/`. Predloženi identifikatori i slugovi za 38
isporučnih ilustracija:

| Tim | ID → slug |
| --- | --- |
| Mafija (6) | `MAFIOSO` → `mafioso`, `SILENCER` → `silencer`, `CLEANER` → `cleaner`, `FRAMER` → `framer`, `INFORMANT` → `informant`, `HYPNOTIST` → `hypnotist` |
| Grad (9) | `CIVILIAN` → `civilian`, `DOCTOR` → `doctor`, `DETECTIVE` → `detective`, `JOURNALIST` → `journalist`, `JAILOR` → `jailor`, `SHERIFF` → `sheriff`, `PRIEST` → `priest`, `BODYGUARD` → `bodyguard`, `MAYOR` → `mayor` |
| Neutralni (4) | `JESTER` → `jester`, `SERIAL_KILLER` → `serial-killer`, `EXECUTIONER` → `executioner`, `MIMIC` → `mimic` |

## Pravila prikaza i privatnosti

| Izvor podataka | Dozvoljeni prikaz |
| --- | --- |
| Javni roster, lista meta, glasači i neutralni TV prikaz otkrivanja | Neutralna silueta. Status boji samo postojeće javne indikatore. Izbor mete, potvrda, spremnost i blokada ne menjaju TV animaciju. |
| Autorizovani lični dosije | Samo trenutna privatna uloga vlasnika sesije za odgovarajući `gameId`. Pri zatvaranju, gubitku autorizacije, odlasku ili promeni partije prikaz i njegovi efekti se uklanjaju. |
| Arhiva uloga | Statičke kataloške ilustracije i opisi, bez mapiranja na igrače ili prethodni lični dosije. |
| Objavljena eliminacija | Ilustracija samo u kontekstu javnog rezultata kada isti autorizovani payload već sadrži objavljenu ulogu tog igrača. Predlog za prvi prolaz je neutralna silueta u aktivnim rosterima, uz ilustraciju samo na rezultatu koji je dozvoljen pravilima sobe. Dobrovoljni odlazak ne objavljuje ulogu. |
| Završni mobilni i TV dosijei | Tek nakon serverskog `GAME_OVER` i validnog `gameId` koristiti `finalRole`, `finalTeam` i postojeći status. Nerešen rezultat, eliminacija ili odlazak ne menjaju uslov za objavljivanje. |

Statička ilustracija jeste javno umetničko delo. Povezivanje ilustracije
sa igračem je podatak o partiji. Javni DOM, skriveni slojevi, pristupačno
stablo, URL zahtevi, logovi, analitika i animacioni ključevi ne smeju
odati vezu između igrača i neobjavljene uloge. TV nikad ne učitava
portret uslovljen skrivenom dodelom. Dekodiranje koje završi nakon
promene sesije, TV generacije ili partije odbacuje se pri prikazu.
Nedostajući ili oštećeni asset zamenjuje neutralna silueta istih dimenzija.

## Tehnički pristup animacijama

Mobilni `package.json` već sadrži `react-native-reanimated` 4.7.1,
`react-native-worklets` 0.13.0 i `react-native-gesture-handler` 3.3.x.
Expo Router već ima navigacioni `fade`. Predlog je Reanimated za
`transform` i `opacity` u mobilnom interfejsu i CSS tranzicije ili
otkazivi Web Animations API na TV-u. TV je TypeScript/CSS, sa postojećom
kratkom tranzicijom dugmeta. Za osnovni obim nisu potrebni Lottie, video
sekvence ili novi animacioni paketi. [Expo SDK 58 i Reanimated](https://docs.expo.dev/versions/v58.0.0/sdk/reanimated/)

- **Cinematic Flip** je lokalna, jednokratna prezentacija privatne karte,
  okvirno 0–480 ms poleđina ka ivici, 480–850 ms lice ka frontalnom
  položaju, 850–1100 ms blag tonalni završetak. Predlog je eksplicitno
  otvaranje u okviru postojeće faze uz dostupno trenutno otkrivanje.
  Poleđina je neutralna. Svetlo tima se pojavljuje tek na otvorenom
  privatnom licu. Treba proveriti krajnje uglove, backface i ponašanje
  web fallbacka u prototipu. Ako se faza promeni, pokret se otkazuje
  i aktivne kontrole su odmah dostupne. Postojeća potvrda uloge ostaje
  korisnička akcija i nezavisna je od završetka animacije.
- **Promene faze** koriste plitku promenu osvetljenja ili opacity sloja
  od 160–240 ms uz odmah vidljiv naslov i tajmer. Mobilni ključ
  prezentacije koristi postojeću sobu, sesiju, `gameId`, rundu i fazu,
  bez trajnog upisa identifikatora. TV ključ koristi `cinemaGeneration`,
  `gameId`, javnu fazu i javnu rundu. `publicRevision` služi prihvatu
  stanja. Promene revizije u istoj fazi, jezik i pojedinačni otkucaji
  tajmera ne pokreću ponovo scenu. Noćni međukrugovi zadržavaju isti
  javni izgled i postojeće ponašanje tajmera.
- **Rezultati, eliminacije i završnica** koriste kratko isticanje već
  objavljenog X-a, izveštaja ili pečata, okvirno 180–300 ms. Jedan
  efekat na grupi sprečava niz od 20 nezavisnih animacija. Ishodi
  nerešeno, bez eliminacije, oživljavanje i odlazak zadržavaju svoje
  tekstualne i vizuelne statuse. Promena slabijeg ili punog mobilnog
  prikaza u Controller Mode-u ne ponavlja događaj.
- **Oporavak i zvuk** počinju prikazom trenutno prihvaćenog stanja posle
  reconnect-a, povratka u foreground, refresh-a TV-a ili uključivanja
  prikaza usred faze. Rezultati prikaza se ne čekaju pre sledećeg poll-a,
  unosa, serverskog roka ili audio handoffa. Sloj animacije nema svoje
  zvučne okidače. Nema poziva serveru, reseta faze niti emitovanja
  audio događaja iz animacionih callbackova. Prekinuti pokreti i
  privremeni slojevi uklanjaju se pri promeni faze, autorizacije ili
  prikaza stranice.
- **Reduced Motion** koristi trenutno stanje sistema i promenu tokom
  rada. Nativno proveriti `AccessibilityInfo.isReduceMotionEnabled` i
  `reduceMotionChanged`, a na webu i TV-u `prefers-reduced-motion`.
  Aktivna preferenca ili još neučitana postavka daju odmah čitljivo
  završno stanje bez 3D preklopa, pomeranja ili ukrasnog bljeska.
  Sloj dekoracije ne hvata unos ili fokus. Dve strane karte nikad nisu
  istovremeno izložene čitaču ekrana. Koristiti tekst i simbole uz
  boje tima. Izbegavati stroboskop i jaka ponavljana treperenja.
  [React Native AccessibilityInfo](https://reactnative.dev/docs/accessibilityinfo) ·
  [MDN Reduced Motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion) ·
  [W3C dostupnost i treperenje](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)

### Performanse i kriterijumi merenja

- 19 portreta i 19 minijatura imaju zbirni kompresovani plafon od
  3,56 MiB. TV koristi samo minijature za roster i završnicu, do
  608 KiB jedinstvenih fajlova u paketu. Nativni ikonografski izvozi
  imaju odvojene budžete iz tabele. Merenje veličine radi se i na
  konačnom Expo izvozu i na JAR-u, uz poređenje sa v0.5.
- Jedan portret 768 × 1024 u RGBA je oko 3 MiB dekodiranih piksela.
  Dvadeset jedinstvenih minijatura 256 × 256 ima oko 5 MiB piksela.
  To su procene rastera, bez dekoderskih, GPU i keš kopija. Učitavati
  samo veličinu potrebnu prikazu, uz stabilne dimenzije, neutralni
  fallback i ograničenu pripremu narednih vidljivih slika.
- Porediti v0.5 i v0.6 na istom release buildu i hardveru. Predloženi
  budžeti su najviše 10% rasta medijane hladnog starta i najviše
  10% rasta p95 vremena iscrtavanja pri 20 igrača. Na uređaju od 60 Hz
  cilj je 16,7 ms po kadru, uz posebno beleženje preskočenih kadrova
  i zastoja dužih od 50 ms. Odbrojavanje, slanje akcije i audio prelaz
  ne smeju čekati animaciju. Ako se budžet prekorači, prvo smanjiti
  broj slojeva, izbegavati blur/filter animacije i preći na statički
  prikaz ili jednostavniji fade.
- Profili za hladan start, Flip, skrolovanje arhive i 20 završnih
  dosijea, uz tri uzastopne partije/revanša i TV reconnect. Zabeležiti
  uređaj, OS, browser, rezoluciju, režim, broj ponavljanja, medijanu,
  p95 i memoriju pre, tokom i posle ciklusa. Proveriti da resursi ne
  rastu kroz cikluse. Predloženi alati su Instruments, Android Studio
  Profiler i Chrome Performance. Ove brojke su ciljevi i procene
  etape A. Stvarna merenja dolaze u etapi I.

## Etape A–J

| Etapa i cilj | Tehnički zadaci, zavisnosti i potrebni resursi | Kriterijum prihvatanja | Automatizovane i fizičke provere | Korisničko vizuelno odobrenje |
| --- | --- | --- | --- | --- |
| **A — Priprema i specifikacija.** Fiksirati polaznu verziju i tehničke granice. | Verifikovati v0.5 i evidenciju, napraviti anotirani tag i novu granu. Popisati prikaze, pakovanje, privatnost i budžete. Zavisi od v0.5 checkpointa. Resursi su postojeći ekran, teme i release evidencija. | Tag vodi na v0.5, plan A–J i kataloški inventar dostupni su na v0.6, fizičke provere ostaju otvorene. | Git status, tip i cilj taga, sadržaj dokumentacije, Markdown veze i diff. Fizički rezultati se samo prenose iz v0.5. | Odobrenje obima, pravca brendinga i početnih budžeta pre B. |
| **B — Finalni logo i brending.** Primeniti odabrani originalni znak u postojećoj temi. | Potvrditi i sačuvati original. Izvesti transparentni i mali prikaz, klijentske logotipe, iOS ikonu, adaptivnu Android ikonu, favicon i splash. Integrisati na razvojnoj grani i pripremiti odvojene prikaze za odobrenje. Zavisi od A i dostupnosti originala. | Očuvani oblik slova M, ugao šešira i proporcije venca. Prikazi čitljivi u oba jezika i na maloj ikoni, uz postojeći raspored i kontrole. | Provera metapodataka, putanja i budžeta, Expo export i TV build posle integracije. Nativni hladan start, launcher maska i splash na iOS-u i Androidu, Chrome favicon i Philips TV zaglavlje. | Korisnik je odobrio svih pet prikaza. Fizičke provere ostaju otvorene. |
| **C — Ilustracije 19 uloga.** Ujednačiti likove unutar odobrenog sveta. | Odobriti uzorke iz sva tri tima. Pripremiti 19 mastera, 19 portreta i 19 minijatura, manifest, validaciju i evidenciju prava. Zavisi od stilske odluke B. [Plan za C](V0_6_ROLE_ILLUSTRATIONS.md) | Svaki serverski ID ima dva derivata, lik je prepoznatljiv u malom formatu, raspored je dosledan i prava su dokumentovana. Zajednički fajlovi imaju iste bajtove u oba klijenta. | Test pokrivenosti enum-a, dekodiranja, dimenzija, budžeta, hash-a i fallbacka. Pregled na malom telefonu i TV-u iz realne udaljenosti. | Kontrolna tabla uzoraka pre izrade ostatka, zatim odobrenje svih 19 likova i njihovih izreza. |
| **D — Dizajn karata uloga.** Smestiti portrete u postojeće dosijee. | Proširiti deljene mobilne dosijee i TV karticu preko eksplicitnog vizuelnog izvora. Prilagoditi odobrenu poleđinu prikazu karte. Definisati portret, tipografiju, polja svojstava i kompaktne prikaze. Zavisi od C. Resursi su portreti, minijature i postojeći pečati i statusi. | Ispravan portret u arhivi, privatnom dosijeu i završnici. Tokom igre neutralan roster i tačan kontekst javnih eliminacija. Glasanje, potvrde i čitanje teksta ostaju dostupni. | 19 uloga, oba jezika, transformacije, 4–20 igrača, dugi nazivi, disabled i nedostajući asset. VoiceOver i TalkBack, veliki tekst, aktivna partija i završnica na TV-u. | Odobrenje primene poleđine, privatne karte, kataloške kartice i završnog dosijea pre Flip-a. |
| **E — Cinematic Flip.** Uvesti kontrolisano privatno otkrivanje. | Prototip od oko 1,1 s sa trenutno dostupnim otkrivanjem, neutralnom poleđinom i blagim timskim svetlom na licu. Otkazivanje pri odlasku i novom stanju. Zavisi od D. Resursi su karta i tri stilizovana timska svetla. | Samo vlasnik vidi ulogu, potvrda se šalje postojećim putem, aktivne kontrole i tajmeri ostaju dostupni. Reduced Motion daje statički rezultat. | Test inicijalnog stanja, ulaska pred istek, brzog dodira, pozadine, reconnect-a, isteka i revanša. iPhone i Android uz VoiceOver/TalkBack i promenjeno podešavanje pokreta tokom rada. | Odobrenje tempa, tačke otkrivanja, načina preskakanja, svetla i statičkog prikaza. |
| **F — Animacije faza igre.** Obeležiti promene bez ometanja akcija. | Veži mobilne efekte za prihvaćenu fazu, rundu i igru. Koristi postojeće pozadine i rasvetu, sloj dekoracije bez fokusa i animiranje opacity/transform. Zavisi od D i obrazaca otkazivanja iz E. | Novi naslov, tajmer i akcije stižu u istom prikazu. Nema ponavljanja pri osvežavanju, promeni jezika, navigaciji u pomoć ili Controller Mode prebacivanju. | Kontrolisani događaji i vreme, podudarni rokovi i payload, privatna meta i glas, reconnect, kratke i uzastopne faze. Puna obična i Cinema partija na fizičkim uređajima. | Odobrenje intenziteta i čitljivosti svih prelaza u kontekstu cele partije. |
| **G — Eliminacije, rezultati i završnica.** Vizuelno istaknuti javni ishod. | Veži efekat za objavljene jutarnje i glasačke događaje i serverski rezultat. Koristi postojeći X, oznaku odlaska, izveštaj i pečat uz završne portrete. Zavisi od D i F. | Svih šest završnih ishoda, oživljavanje, nerešeno i izostanak eliminacije ostaju razlikovani. Prikaz i revanš su odmah dostupni, a privatni nalazi zadržavaju postojeće granice. | Test svih ishoda, statusa, transformacija i ponovljenih odgovora. Fizički pregled jutra, rezultata i završnice sa 6 i 20 igrača na malom i većem ekranu. | Odobrenje efekta eliminacije i oživljavanja, svih završnih prikaza i pečata. |
| **H — Cinema Party TV animacije.** Preneti odabrane javne efekte na veliki ekran. | Koristi samo prihvaćeni javni snapshot. Očuvaj čitljivost tajmera, mrežu, fullscreen i TV autorizaciju. Dodaj CSS ili otkazive Web animacije. Zavisi od B–G. Resursi su TV logo, minijature i postojeće javne komponente. | Sve faze čitljive u 16:9. Skriveni tab, prekid veze, opoziv i revanš očiste slojeve. Privatne akcije i međukrugovi ne stvaraju vidljiv ili čujan signal. | Chrome nad JAR-om, 720p/1080p/4K, 4/6/12/16/20, SR/EN, fullscreen, svih šest ishoda, handoff i fallback. Philips preko Screen Mirroringa, uz potvrdu odvojenih prikaza i stvarnog audio izlaza. | Odobrenje čitljivosti tajmera, scene i završne mreže sa udaljenosti na TV-u. |
| **I — Performanse i pristupačnost.** Proveriti ciljeve na realnim uređajima. | Uporedi v0.5 i v0.6, izmeri render, memoriju i hladni start. Optimizuj opterećenje i proveri Reduced Motion, fokus i lokalizaciju. Zavisi od H. Resursi su finalni derivati i ponovljivi profili. | Budžeti su ispunjeni ili postoji odobren jednostavniji prikaz. Čitljiv statički put, stabilan fokus, unos i tajmeri. | Provere kontrasta, Reduced Motion politika i budžeta builda. Stari i novi iOS/Android, veliki tekst, VoiceOver/TalkBack, Chrome/Philips, merenja posle više revanša. | Odobrenje statičkog prikaza i svake vidljive prilagodbe radi performansi. |
| **J — Završna regresija i LAN kandidat.** Potvrditi stabilan integrisani rezultat. | Pokrenuti postojeće i nove suite, uporediti slike i distribucioni paket, dokumentovati rezultate, atribucije i otvorena pitanja. Zavisi od I i svih potrebnih vizuelnih odobrenja. Resursi su testni snimci i release notes. | Pokrivene 19 uloga, šest ishoda, tri režima, 4–20 igrača, sva privatna ograničenja i javni audio. Fizički rezultati evidentirani po uređaju, uključujući prenete v0.5 stavke koje su izvršene. | Backend, mobile, TV, Python i HTTP, TS, ESLint, Expo i JAR export, Chrome i integritet asseta. Grupna obična i Cinema partija, reconnect i revanš na stvarnim uređajima. | Korisničko odobrenje integrisane verzije i posebna odluka o lokalnom checkpointu ili izdanju. |

### Matrica za završni prolaz

1. Test kataloga i pakovanja proverava oba derivata svake uloge, logotipe i
   iste sadržaje između buildova. Eksplicitno proveriti da radni originali
   i razvojne prikazne postave nisu deo produkcijskog JAR-a.
2. Privatnost se proverava nad stvarnim JAR-om i kontrolisanim postavama.
   Za svih 19 uloga porediti stanje, DOM, pristupačno stablo i mrežne
   zahteve TV-a pre i posle privatne akcije, uključujući blokade,
   transformacije, potvrde i mafijaške međukrugove. Proveriti oba režima
   otkrivanja uloga pri eliminaciji, svih šest završnih ishoda, opoziv,
   izolaciju među sobama i zastareli `gameId`.
3. UI provere pokrivaju SR/EN, širine 320–768 px, nativnu tastaturu,
   veliki font i Safe Area, TV 720p/1080p/4K i rostere 4/6/12/16/20.
   Čuvati slike statičkog i animiranog prikaza na ključnim tačkama.
4. Instrumentirati odsustvo novih poziva, izmene serverskih rokova i
   ponavljanja audio događaja pri promeni faze, pauzi browsera i
   reconnect-u. Zadržati stvarne provere lease-a, fallback-a i punog
   mobilnog prikaza u Controller Mode-u.
5. Fizička potvrda je posebna od Chrome simulacije i Expo exporta.
   Zabeležiti modele uređaja, verzije, audio rutu, Reduced Motion i
   status svake provere. Koristiti postojeći [manuelni test plan](../MANUAL_TEST_PLAN.md)
   i [LAN uputstvo](RELEASE_NOTES_V0_5_0_ALPHA.md#lokalno-pokretanje).

## Otvorene odluke

| Odluka | Predlog za odobrenje | Potrebno pre |
| --- | --- | --- |
| Ilustracije | Odobriti medijum i nivo stilizacije, kompoziciju lica, raznolikost likova, prihvatljiv nivo mračnih motiva i poreklo/prava materijala. Prvo odobriti po jedan portret iz svakog tima. | C |
| Karte i objavljene eliminacije | Potvrditi primenu postojeće poleđine i tekstualnu hijerarhiju. Predlog je portret u objavljenom rezultatu samo kada je uloga već javno odobrena, uz neutralne aktivne rostere. | D |
| Otkrivanje i pokret | Potvrditi eksplicitno otvaranje, trenutni prikaz na zahtev, trajanje oko 1,1 s, timsko svetlo i statički Reduced Motion prikaz. Dogovoriti stil i intenzitet javnih prelaza pre implementacije. | E i F |
| TV i ciljni uređaji | Potvrditi Philips preko Screen Mirroringa kao referencu za fizički prikaz, modele starijeg iPhone-a i Androida i najnižu podržanu rezoluciju. Potvrditi budžete posle prototipa. | H i I |
| Status izdanja | Potvrditi rezultatsku evidenciju otvorenih fizičkih provera i posebno odobriti svaki naredni korak izdavanja. | J |
