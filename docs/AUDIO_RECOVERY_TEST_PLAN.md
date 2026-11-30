# Etapa H — javni audio, prenos i oporavak

Ovo je plan za fizičku proveru kompletnog zvuka igre. Rezultati ranijeg
pilota sa kratkim klipovima vode se u [etapi C](AUDIO_HANDOFF_PILOT.md).
Korisnik je potvrdio 34/34 funkcionalne provere na dva iPhone-a.
[Evidencija pojedinačnih rezultata](../MANUAL_TEST_PLAN.md#potvrđeni-rezultati-etape-h)

## Pokretanje dva iPhone-a sa četiri bota

1. Poveži Mac i oba iPhone-a na isti LAN. Pripremi dva odvojena Expo Go
   klijenta i isključi druge izvore zvuka u prostoriji.
2. Pokreni izolovan Role Testing backend i Expo u odvojenim terminalima.

```sh
cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:test-run -Dspring-boot.run.main-class=com.mafija.roletesting.RoleTestingApplication
```

```sh
cd ~/Documents/MAFIJA/mobile
LAN_IP="$(ipconfig getifaddr en0)"
EXPO_PUBLIC_AUDIO_SCENES=1 EXPO_PUBLIC_AUDIO_DIAGNOSTICS=1 EXPO_PUBLIC_API_URL="http://${LAN_IP}:8082/api" \
  npx expo start --lan --port 8083 --clear
```

Ako je `LAN_IP` prazan, upiši IPv4 adresu Mac-a na aktivnom Wi-Fi
interfejsu. Na oba telefona otvori isti QR kod. Telefon A je `Tester`
i kreira svežu CUSTOM sobu za 6 igrača, sa jednim mafijašem, Detektivom
REQUIRED, svim ostalim specijalistima OFF, rokovima 60/120/45 s,
uključenim otkrivanjem uloga i oba preskakanja isključena. Telefon B
ulazi kao `Observer` pre pokretanja bota. Uključi muziku, ambijent,
efekte i naratora na oba uređaja. Domaćin daje saglasnost, a oba
telefona uključuju eksperimentalnu reprodukciju u **Audio podešavanjima
sobe**. B prihvata zaseban zahtev kada ga scenario nalaže.

U trećem terminalu zameni `123456` kodom sobe. Za svaki nezavisan
pokušaj pokreni svežu sobu i koristi njen kod. Pređi na drugu postavu
samo za pripremljenu eliminaciju B.

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_role_testing.py --room 123456 \
  --config scripts/manual_test_scenarios/audio-handoff-phases.json
```

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_role_testing.py --room 123456 \
  --config scripts/manual_test_scenarios/audio-handoff-eliminated.json
```

Bot mafijaš prve noći bira Civil A u osnovnoj postavi, a Observer u
postavi za eliminaciju. Živi civilni botovi ciljaju Mafiju tokom prvog
dnevnog glasanja. A i B potvrđuju uloge i jutro na telefonima. Kada
želiš završnicu, glasaj za Mafiju na živim telefonima. Sačekaj
`GAME_OVER` posle rezultata glasanja. Za vremenski osetljiv handoff
otvori kontrole unapred. Ako se faza promeni pre akcije, označi pokušaj
kao promašen i ponovi u svežoj sobi. Kontrolisani simulator sa dva
telefona izlazi po povratku u lobi nakon završene partije.

## Merenje i prolaz

Postavi mikrofon blizu svakog zvučnika i snimaj oba kanala na istom
snimaču. Alternativa su dva snimka sa pljeskom za poravnanje. Pre
pokušaja potvrdi da se kanali dovoljno razlikuju. Zabeleži model, OS,
Expo Go, uloge uređaja A/B, fazu, akciju i status vidljiv u sobnom
panelu. Ne snimaj privatne ekrane ili tokene. Za svaki slučaj uradi
tri merenja i zapiši:

| Pokušaj | Akcija | Poslednji zvuk starog | Prvi zvuk novog | Razmak novi − stari | Faza i status oba telefona |
| --- | --- | --- | --- | --- | --- |
| 1–3 | mm:ss.ms | mm:ss.ms | mm:ss.ms | ms, ili „nema novog zvuka“ | — |

Pozitivan razmak je tišina. U merenju razlikuj lokalni klik od javne scene. Čujno preklapanje javnog zvuka ili stara scena koja se
nastavlja posle preuzimanja znači pad. Prekid bez nove muzike može
biti ispravan kada trenutna faza nema trajnu scenu. U tom slučaju
sudi prema narednoj javnoj najavi. Muzika posle prenosa može početi
od početka odgovarajuće petlje. Vreme same akcije nije vreme poslednje
obnove dozvole. Koristi ga za merenje korisničkog čekanja.

## Redosled scenarija

Svakom redu primeni merenje iznad. „Aktivan A“ znači da se javni zvuk
čuje samo na A. Za rezervu, najpre prenesi na B i vrati na A bez
povlačenja B-ove saglasnosti. Tako B ostaje podoban i spreman.

| # | Početno stanje i akcija | Očekivanje na telefonima | Očekivanje servera i kriterijum |
| --- | --- | --- | --- |
| 1 | Lobi, aktivan A. Predloži B, odbij na B, ponovi i prihvati. | Odbijanje ostavlja A. Nakon prihvatanja samo B svira lobi. | Predlog se zatvara odbijanjem. Posle prihvatanja stara dozvola ostaje ograđena do tačnog RELEASE ili isteka. Nema preklapanja. |
| 2 | Lobi, aktivan A. Pošalji dva uzastopna izbora B, pa koristi **Otkaži predlog**. Ponovi tako da A otkazuje dok B prihvata. Ponovi i dok A govori. | Može da uspe samo jedna akcija nad istim predlogom. Ako otkazivanje pobedi, A ne prekida muziku ili govor. Ako prihvatanje pobedi, sledi redovna predaja. | Samo domaćin otkazuje uz tačan ID i reviziju. Zastarela komanda dobija 409. Otkazivanje čuva saglasnost i važeću dozvolu. Nema čujnog preklapanja niti ponovljene rečenice. |
| 3 | Osnovna postava, aktivan A u noći, čuju se muzika i kiša. Prenesi na B. | Obe petlje prestaju na A. B čuje aktuelnu noćnu scenu, bez stare najave. | Nova epoha tek po potvrdi ili isteku. Nema paralelnih petlji. |
| 4 | Primljena javna najava, aktivan A. B prihvata prenos dok A još govori. | A prestaje. B svira odgovarajuću trajnu scenu ako je ima. Sledeća javna najava ide samo na B. | Stari red je lokalno obrisan. Izgovorena rečenica se ne nastavlja ni ponavlja na B. |
| 5 | Osnovna postava u diskusiji, aktivan A. Prenesi na B pre polovine faze. | B čuje aktuelni gradski ambijent. Tajmer nastavlja. | Faza i rok ostaju isti. Prethodna početna najava diskusije se ne ponavlja. |
| 6 | Glasanje. Uradi prenos jednom rano, jednom u poslednjih 10 s. | B koristi aktuelnu scenu. Ako rok još važi, sat može svirati samo u njegovom trenutnom prozoru. Nema zvuka starog glasa. | Glasovi i rok ostaju isti. Sat ne svira posle roka ili ranog završetka. |
| 7 | Rezultati glasanja vode u pobedu grada. Pripremi B da prihvati tokom završne najave. | Nema čujnog preklapanja ili ponavljanja pobedničke najave. Ako je najava već počela, B prelazi na odgovarajuću mirnu scenu. | Ostaje isti objavljeni pobednik. Revanš rotira audio kontekst i odbacuje ranije zahteve. |
| 8 | B spreman kao rezerva, aktivan A. Isključi Wi-Fi i mobilne podatke na A. Vrati ih jednom brzo, drugi put posle preuzimanja B. | A utihne i bez mogućnosti slanja potvrde. Ako B dobije dozvolu po isteku, povratak A ne prekida B. Pri ranom povratku svirati može samo uređaj sa važećom dozvolom. | Jedna dozvola. Bez potvrde stara ograda traje do isteka. Ponovi tri uzastopna prekida i ostavi A van mreže preko jedne promene faze. Povratak ne pušta istorijske događaje. |
| 9 | B spreman kao rezerva, aktivan A. Odvojeno zaključaj A, prebaci ga u pozadinu i potpuno zatvori aplikaciju, pa vrati A. | A staje, B nastavlja tek posle bezbednog prenosa. Svaki povratak čuva lokalne preference i ne ponavlja najavu. | Stara instanca, sekvenca ili kontekst nemaju pravo da produže reprodukciju. B ostaje vlasnik dok je podoban. Svaki zvuk A posle početka B znači pad. |
| 10 | B je aktivan ili spremna rezerva. Na A isprobaj povlačenje saglasnosti i potvrđen odlazak iz partije u odvojenim sobama. Ponovi bez B-ove saglasnosti. | Sa spremnom rezervom zvuk prelazi na podoban uređaj. Bez rezerve oba javna zvučnika ostaju tiha i partija nastavlja. | Povučena saglasnost i prihvaćen odlazak ukidaju podobnost A. Promena domaćina sama ne ruši već valjanu B dozvolu. |
| 11 | Postava za eliminaciju. Prenesi na B pre jutra, pa sačekaj javni rezultat za Observer. | B ostaje audiouređaj i kao eliminisani posmatrač. Privatne akcije ili nalazi ostaju bez javnog zvuka. | Eliminacija zadržava podobnost dok je B prisutan, spreman i saglasan. Nema duplih najava. |
| 12 | Jedan uređaj stišaj dok je drugi aktivan. Promeni jezik naratora tokom govora, pa ponovi posle prenosa. | Lokalna jačina ostaje odvojena. Započeta rečenica se završava na starom jeziku ako uređaj zadrži dozvolu. Sledeća najava koristi novi jezik. | Jezik je sobno podešavanje. Lokalna izmena ne menja saglasnost, pravila ili vlasnika dozvole. |

## Granice i nalazi

- Serverska ograda koristi kontekst, instancu, epohu i sekvencu.
  Rok se računa iz monotone klijentske tačke slanja uz rezervu od
  350 ms. Interval obnove je približno 2 s, a dozvola traje do 5 s.
  Gubitak dozvole resetuje red, prekida učitavanja i proverava rok pre
  nativnog pokretanja. Zaključavanje i suspendovan JS još zahtevaju
  fizičku potvrdu stvarnog izlaza iz zvučnika.
- READY i UNAVAILABLE koriste monotoni `readinessSequence`, nezavisan
  od sekvence obnove dozvole. Server zadržava poslednju komandu posle
  UNAVAILABLE i isteka, a duplikat ne produžava spremnost. Prvo
  vezivanje ili promena instance traži aktuelnu reviziju. Prethodno
  vezana instanca ostaje penzionisana do promene audio konteksta.
  Role Testing scenariji ostaju na istim portovima i postavama.
- Otkaži predlog je odvojena akcija dostupna domaćinu dok postoji
  otvoren predlog. Traži ID predloga i reviziju, kao i prihvatanje i
  odbijanje. WITHDRAW nastavlja da povlači saglasnost uređaja.
- Standardna HTTP regresija obuhvata oba reda zastarelih komandi
  spremnosti, neuspešan pokušaj otkazivanja od gosta, otkazivanje
  pre prihvatanja i otkazivanje nakon prihvatanja. Backend regresije
  dodaju duplikate, višestruki gubitak spremnosti, zamenu instance,
  kontekst sobe, revanš i očuvanje postojeće dozvole.
- Expo Audio je konfigurisan sa `shouldPlayInBackground: false`.
  Ova postavka i JS tajmer sami ne dokazuju gornju granicu vremena
  nativnog zvuka dok je izvršavanje suspendovano. Ako fizički test
  pokaže prekoračenje, zadržati platformsku zabranu javne reprodukcije.
  Opcija za naknadno odobrenje je nativna ograda sa monotonim rokom i
  potvrdom zaustavljanja tek nakon izlaska plejera iz reprodukcije.
- Javna reprodukcija trenutno je uključena samo u razvojnom iOS režimu.
  Za Android prvo proveriti stop pri promeni audio fokusa, zaključavanju
  i pozadini u izolovanom testu bez dodele javne dozvole. Za web proveriti
  eksplicitni gest, neuspešan play i prekid pri `visibilitychange`,
  uključujući throttling skrivenog taba. Fizički klijent postaje
  podoban tek kada je čujno zaustavljanje potvrđeno.
  [Expo Audio SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/audio/)
  · [Browser autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)

## Razvojni trag

Uz `EXPO_PUBLIC_AUDIO_DIAGNOSTICS=1` u Metro izlazu filtriraj
`[public-audio]` i zabeleži događaje za A i B u odvojenim snimcima
ili terminalima za logove. Trag emituje UTC vreme, naziv događaja i
po potrebi numeričku sekvencu. Identiteti, ključevi sesije, uloge,
mete i tekst naracije nisu u tragu. Sadržaj izlaza je razvojni i
zavisi od runtime-a. Sinhronizuj satove ili poravnaj snimke markerom.

`native-play-called` i `native-release-called` označavaju povratak
iz poziva ka nativnom plejeru. `lease-release-response` označava
HTTP odgovor. Nijedna oznaka ne potvrđuje trenutak čujnog prestanka.
Za prolaz koristi snimak oba zvučnika. Poređenje dnevnika sa snimkom
služi dijagnostici.


## Potvrda etape H

Fizička potvrda obuhvata prenos, otkazivanje, mrežu, zaključavanje,
pozadinu, ponovno pokretanje i rezervni uređaj. Korisnik nije prijavio
preklapanje ni druge probleme. Broj ponavljanja, snimci i izmerena
vremena nisu dostavljeni. Testovi potvrđuju opaženo ponašanje na dva
iPhone-a u izvršenim scenarijima. Granice nativnog stopa pri proizvoljnoj
suspenziji ostaju platformsko ograničenje. Trenutna platformska
zaštita ostaje uključena, a dodatni nativni moduli se odlažu.
Android i browser provere su u [planu etape I](AUDIO_FINAL_REGRESSION_PLAN.md).
