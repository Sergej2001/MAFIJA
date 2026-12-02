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
uzorci, a na kraju stvarni prikaz. Etapa B počinje po odobrenju koncepta.

## Gde se grafika danas prikazuje

| Površina | Izvor i trenutno ponašanje |
| --- | --- |
| Mobilni `PlayerDossier` i `PlayerDossierGrid` | [dossiers.tsx](../mobile/src/components/investigation/dossiers.tsx) crta glavu i ramena od React Native elemenata, sa okvirom od 68 ili 44 dp iz [theme.ts](../mobile/src/components/investigation/theme.ts). Isti dosije koriste lobi, noćne i dnevne mete, diskusija, jutro, rezultati glasanja i završnica. Crveni X i oznaka odlaska pripadaju statusu kartice. |
| Mobilni `RoleDossier` | [dossiers.tsx](../mobile/src/components/investigation/dossiers.tsx) koristi istu neutralnu siluetu, okvir u boji tima, naslov, opis i sadržaj. U [game.tsx](../mobile/src/app/game.tsx) koristi autorizovanu privatnu ulogu tokom otkrivanja i pri ponovnom otvaranju ličnog dosijea. |
| Javna arhiva uloga | [HelpContent.tsx](../mobile/src/components/help/HelpContent.tsx) koristi `PlayerDossierGrid` za katalog i `RoleDossier` za detalj. [roleDossiers.ts](../mobile/src/i18n/roleDossiers.ts) mapira svih 19 ID-jeva na statički opis i tim, a lokalizovani nazivi dolaze iz `gameTranslations`. Zapisi arhive nemaju veze sa dodelama igračima. |
| Završni mobilni dosijei | [GameOverResultView.tsx](../mobile/src/components/game/GameOverResultView.tsx) koristi `finalRole`, `finalTeam` i `finalStatus` iz autentifikovanog rezultata. Prikaz je ograničen na odgovarajući `gameId` i završenu sobu. Trenutno samo tekst uloge i boja prate ulogu. |
| TV dosijei | [investigation.ts](../tv/src/investigation.ts) gradi `PlayerDossier`, običnu i završnu mrežu i izdvojene kartice. [screen.css](../tv/src/screen.css) crta neutralni portret gradijentima. [board.ts](../tv/src/board.ts) koristi javnu projekciju, lokalizovane nazive i završne uloge samo pri `GAME_OVER`. Jutro i rezultat glasanja dobijaju imena i eventualne već javno objavljene uloge. |
| Logo i identitet | [Mobilni početni ekran](../mobile/src/app/index.tsx) ima privremeno slovo M i tekstualni naslov. [TV HTML](../tv/src/index.html) ima tekstualno zaglavlje. Zamena se planira na početnom ekranu, u TV zaglavlju i na ulazu za uparivanje ako zaglavlje nije zajedničko. Web faviconi i nativne launcher ikone imaju posebne izvoze odabranog znaka. Tokom igre zadržati prostor za fazu i tajmer. |

Autoritativni ključ kataloga ilustracija je [serverski enum Role](../backend/src/main/java/com/mafija/backend/model/Role.java).
Lokalizovani tekst ostaje u interfejsu. Arhiva prima katalog ID, privatni
prikaz trenutni autorizovani ID, a završni prikaz autoritativni
`finalRole`. U slučaju transformacije prikazuje se uloga koju je
server vratio za taj prikaz.

### Pakovanje po platformama

- Aplikacija je na Expo SDK 58. [app.json](../mobile/app.json) navodi opšti
  PNG od 1024 × 1024 i iOS [Icon Composer](../mobile/assets/expo.icon/icon.json)
  sa postojećim Expo znakom i mrežom. Android koristi adaptivni foreground
  i background od 512 × 512 i monochrome od 432 × 432. Web koristi favicon
  PNG od 48 × 48. `expo-splash-screen` trenutno koristi PNG od 228 × 213,
  `imageWidth: 76` i pozadinu `#208AEF`. Expo Router generiše server
  web export. Nativne ikone i splash odobravaju se u sopstvenom nativnom
  buildu, uz hladan start na oba sistema. Expo Go i web ne potvrđuju nativni
  izgled. [Expo konfiguracija](https://docs.expo.dev/versions/v58.0.0/config/app/) · [Expo ikone i splash](https://docs.expo.dev/develop/user-interface/splash-screen-and-app-icon/)
- Mobile predlog koristi lokalni statički katalog sa literalnim
  `require()` unosima koje Metro može da uključi u iOS, Android i web
  export. Prvi prototip potvrđuje pakovanje i dekodiranje oba WebP derivata
  na ciljanim uređajima. Ako neka ciljna platforma ne dekodira WebP u
  postojećem `Image`, proveriti postojeći izvorni PNG/JPEG put uz ponovnu
  proveru budžeta. [Expo statički resursi](https://docs.expo.dev/develop/user-interface/assets/)
- TV već preuzima zajedničke audio resurse iz mobilnog izvora preko
  [build.mjs](../tv/scripts/build.mjs). Isti obrazac predlaže se za
  grafiku. TV build iz statičkog manifesta kopira samo odobrene
  resurse u `tv/dist/visual/`, generiše same-origin URL katalog sa
  digestom sadržaja, a Maven profil `cinema-tv` pakuje ih pod
  `/tv/visual/`. Trenutno TV build verzioniše JS, CSS i HTML, pa treba
  izričito obuhvatiti slike i manifest. Izlazni direktorijumi, radni
  masteri i neodobrene varijante ostaju izvan produkcijskih buildova.
- Jedan kanonski direktorijum `mobile/assets/visual/` i manifest
  `mobile/assets/visual/index.json` za oba klijenta. Manifest beleži ID,
  putanje, dimenzije, hash i zapis o poreklu i pravima korišćenja.
  Provera builda odbija nedostajuće ili dodatne role ID-jeve, duplikate,
  odstupanja dimenzija i prekoračenja budžeta. Izlazni bajtovi zajedničkog
  WebP ili SVG resursa moraju biti isti za mobile i TV.

## Inventar i predloženi budžeti

Dimenzije su u pikselima, veličine u KiB po fajlu. Limiti su ciljevi za
prototip. Lokalne radne originale čuvati odvojeno od optimizovanih
isporuka. U matrice tema, kartice i grafiku ne upisivati lokalizovani
tekst, nadimak ili identitet igrača.

| Resurs i predložena putanja | Format, dimenzije i providnost | Maksimum | Optimizacija i upotreba |
| --- | --- | ---: | --- |
| `brand/mafija-logo.svg`, `brand/mafija-mark.svg` | SVG, `viewBox` 1200 × 400 (3:1) i 512 × 512 (1:1), providna pozadina | 32 / 16 | Očistiti metapodatke, pretvoriti slova iz odobrenog logotipa u putanje, bez spoljnih slika ili fontova. TV zaglavlje i favicon derivati. |
| `brand/mafija-logo.png`, `brand/mafija-mark.png` | PNG 1200 × 400 i 512 × 512, alfa | 100 / 60 | Izvezeni iz istih vektora za mobilno renderovanje kroz postojeći `Image`. Logo služi početnom ekranu, znak malim površinama. |
| `mobile/assets/images/icon.png` | neproziran PNG 1024 × 1024, 1:1 | 220 | Opšti Expo fallback. Očuvati čitljivost znaka po smanjenju. |
| `mobile/assets/expo.icon/Assets/mafija-mark.svg`, `mobile/assets/expo.icon/icon.json` | SVG 1024 × 1024, 1:1, providan sloj. JSON opis slojeva | 32 / 8 | Ponovo izvesti kroz Icon Composer kad se potvrdi izgled u nativnom iOS buildu. |
| `mobile/assets/images/android-icon-{foreground,background,monochrome}.png` | 3 PNG sloja od 1024 × 1024, 1:1. Foreground i monochrome sa alfom, background neproziran | 100 / 100 / 40 | Kritični oblik unutar sigurne zone adaptivne maske. Proveriti kružne, kvadratne i tematske launcher prikaze. |
| `mobile/assets/images/splash-icon.png` | PNG 512 × 512, 1:1, alfa. Pozadinu zadaje Expo konfiguracija | 80 | Pozadina i prikaz bez bljeska pri otvaranju početnog ekrana. |
| `brand/mafija-favicon.png` | PNG 48 × 48, 1:1, alfa | 12 | Zajednički izvozni izvor za TV favicon i Expo web. Proveriti čitljivost u tabu pri 16 i 32 px. |
| `roles/<slug>-portrait.webp` × 19 | WebP 768 × 1024, 3:4, neproziran | 160 | sRGB, lice u zajedničkoj sigurnoj zoni centralnog kvadratnog izreza. Mobilni privatni dosije i detalj arhive. Izvesti iz radnog mastera od najmanje 1536 × 2048. |
| `roles/<slug>-thumb.webp` × 19 | WebP 256 × 256, 1:1, neproziran | 32 | Izrez iz istog ilustrativnog mastera, proveriti čitljivost na 44 dp i u 4K TV mreži. Mobilna arhiva, dozvoljeni javni prikazi i završne mreže oba klijenta. |
| Poleđina karte, okviri i statusi | Postojeći RN/CSS slojevi sa odnosom 3:4 za pozornicu preklopa. Tamponi i statusi prate postojeći prilagodljivi raspored | 0 | Ponovo koristiti neutralnu siluetu, X, znak odlaska i pečate. Osvetljenje i prelazi iz programskih slojeva uz iste boje i tipografiju. |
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
| **B — Finalni logo i brending.** Odabrati prepoznatljiv znak u postojećoj temi. | Pripremiti koncepte znaka i logotipa, male verzije i kontrast na papiru i tamnoj pozadini. Posle izbora primeniti početni ekran i TV, izvesti PNG, SVG, Icon Composer, adaptivne ikone, favicon i splash. Zavisi od A i odobrenja koncepta. | Dupli ili privremeni znakovi uklonjeni sa odobrenih površina. Srpski i engleski ostaju čitljivi. Očuvane su postojeće rute, dimenzije kontrola i naziv projekta. | Provera metapodataka, putanja i asset budžeta, Expo export i TV build. Nativni hladan start, launcher maska i splash na iOS i Android, Chrome favicon i Philips TV zaglavlje. | Izbor koncepta, zatim odobrenje stvarnog znaka, ikona i splash-a na uređajima. |
| **C — Ilustracije 19 uloga.** Ujednačiti likove unutar odobrenog sveta. | Odobriti uzorke iz sva tri tima. Pripremiti 19 mastera, 19 portreta i 19 minijatura, manifest, validaciju i evidenciju prava. Zavisi od stilske odluke B. | Svaki serverski ID ima dva derivata, lik je prepoznatljiv u malom formatu, raspored je dosledan i prava su dokumentovana. Zajednički fajlovi imaju iste bajtove u oba klijenta. | Test pokrivenosti enum-a, dekodiranja, dimenzija, budžeta, hash-a i fallbacka. Pregled na malom telefonu i TV-u iz realne udaljenosti. | Kontrolna tabla uzoraka pre izrade ostatka, zatim odobrenje svih 19 likova i njihovih izreza. |
| **D — Dizajn karata uloga.** Smestiti portrete u postojeće dosijee. | Proširiti deljene mobilne dosijee i TV karticu preko eksplicitnog vizuelnog izvora. Definisati neutralnu poleđinu, portret, tipografiju, polja svojstava i kompaktne prikaze. Zavisi od C. Resursi su portreti, minijature i postojeći pečati i statusi. | Ispravan portret u arhivi, privatnom dosijeu i završnici. Tokom igre neutralan roster i tačan kontekst javnih eliminacija. Glasanje, potvrde i čitanje teksta ostaju dostupni. | 19 uloga, oba jezika, transformacije, 4–20 igrača, dugi nazivi, disabled i nedostajući asset. VoiceOver i TalkBack, veliki tekst, aktivna partija i završnica na TV-u. | Odobrenje poleđine, privatne karte, kataloške kartice i završnog dosijea pre Flip-a. |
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
| Logo, znak i opseg brendinga | Usaglasiti odnos tipografskog logotipa i samostalnog znaka, stepen noir stilizacije, tamnu i svetlu primenu, podrazumevani splash i da li naziv launchera glasi „MAFIJA“. | B |
| Ilustracije | Odobriti medijum i nivo stilizacije, kompoziciju lica, raznolikost likova, prihvatljiv nivo mračnih motiva i poreklo/prava materijala. Prvo odobriti po jedan portret iz svakog tima. | C |
| Karte i objavljene eliminacije | Potvrditi poleđinu i tekstualnu hijerarhiju. Predlog je portret u objavljenom rezultatu samo kada je uloga već javno odobrena, uz neutralne aktivne rostere. | D |
| Otkrivanje i pokret | Potvrditi eksplicitno otvaranje, trenutni prikaz na zahtev, trajanje oko 1,1 s, timsko svetlo i statički Reduced Motion prikaz. Dogovoriti stil i intenzitet javnih prelaza pre implementacije. | E i F |
| TV i ciljni uređaji | Potvrditi Philips preko Screen Mirroringa kao referencu za fizički prikaz, modele starijeg iPhone-a i Androida i najnižu podržanu rezoluciju. Potvrditi budžete posle prototipa. | H i I |
| Status izdanja | Potvrditi rezultatsku evidenciju otvorenih fizičkih provera i posebno odobriti svaki naredni korak izdavanja. | J |
