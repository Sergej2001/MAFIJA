# Etapa C — tehnički pilot prenosa javnog zvuka

Korisnik je potvrdio **13/13** funkcionalnih scenarija manuelnog iOS
pilota. Odsustvo čujnog preklapanja potvrđeno je u testiranim
scenarijima. Precizno trajanje prenosa nije mereno. Fizički Android i
reprodukcija u browseru ostaju otvoreni.

| Potvrđeni scenario | Ishod |
| --- | --- |
| Podrazumevani audio uređaj | Prošlo |
| Izbor drugog uređaja | Prošlo |
| Odbijanje zahteva | Prošlo |
| Prihvatanje zahteva | Prošlo |
| Odsustvo čujnog preklapanja | Prošlo |
| Povlačenje saglasnosti | Prošlo |
| Isključivanje Wi-Fi konekcije | Prošlo |
| Zaključavanje uređaja | Prošlo |
| Prelazak aplikacije u pozadinu | Prošlo |
| Ponovno povezivanje | Prošlo |
| Silent Mode | Prošlo |
| Napuštanje sobe | Prošlo |
| Odsustvo dostupnih audio uređaja | Prošlo |

Ovo uputstvo opisuje potvrđeni pilot etape C na commitu `261449b`.
Za stvarne muzičke scene na grani sa etapom D koristi
[pilot kompletne partije](AUDIO_GAMEPLAY_PILOT.md).

## Pokretanje

Poveži dva fizička iPhone uređaja i Mac na istu lokalnu mrežu. Koristi
isti Expo Go SDK 58 projekat. Za simulaciju dodele bez reprodukcije
možeš koristiti dve nezavisne HTTP sesije iz odeljka ispod.

```sh
cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:run '-Dspring-boot.run.arguments=--server.port=18080 --server.address=0.0.0.0'
```

```sh
cd ~/Documents/MAFIJA/mobile
EXPO_PUBLIC_AUDIO_PILOT=1 EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):18080/api" \
  npx expo start --lan --port 8083 --clear
```

Na oba uređaja učitaj QR kod. Uređaj A kreira sobu, B se pridružuje.
U lobiju otvori **Glavni audio uređaj**. Po potrebi na oba uređaja
podesi Music na čujnu jačinu u postojećem Audio pilotu pre ulaska u sobu.
Praktični scenariji aktivne igre zahtevaju još dva člana preko postojećeg
interaktivnog simulatora ili dva dodatna klijenta.

## Fizičke provere

| Provera | Očekivanje |
| --- | --- |
| A daje saglasnost i uključuje eksperimentalni prekidač, B ga takođe uključuje | Čuje se samo A. B ima lokalnu spremnost, ali bez prihvaćenog zahteva nema saglasnost u sobi. |
| A predlaže B, B odbija | A nastavlja, B ćuti. |
| A ponovi zahtev, B prihvata | A staje. B počinje posle potvrde zaustavljanja ili isteka dozvole. Domaćin ostaje A. |
| A izabere sebe dok je B aktivan | B staje, zatim A počinje. B zadržava prethodno datu saglasnost i spremnost. |
| Na aktivnom A isključi Wi-Fi i mobilne podatke | A mora prestati bez primanja WS signala. Spremni B preuzima. |
| Ponovo uključi mrežu na A | B ostaje aktivan dok je dostupan. |
| Odvojeno ponovi sa zaključavanjem i pozadinom aktivnog uređaja | Javni zvuk se prekida. Zabeleži da li se bilo koji stari zvuk nastavlja ili ponavlja tokom povratka. |
| Aktivni uređaj povuče saglasnost ili napusti partiju | Spremni domaćin ima prednost, zatim najranije pridruženi spreman član sa saglasnošću. Ako nema kandidata, igra nastavlja uz tišinu. |
| Izaberi eliminisanog člana, promeni domaćina i pokreni revanš | Eliminisani član je podoban. Promena domaćina sama ne prekida drugog aktivnog člana. Revanš prekida staru audio dozvolu. |

Probni zvuk je niz kratkih sintetičkih tonova, ne zvuk događaja igre.
Za merenje koristi stereo snimač, sa po jednim kanalom blizu svakog
zvučnika. Alternativno koristi dva snimača i sinhronizuj ih jednim
pljeskom na početku. Snimi akciju
prihvatanja ili isključivanja Wi-Fi veze i zvuk oba uređaja. Zapiši
vreme akcije, poslednji čujni ton starog i prvi ton novog uređaja.
Izračunaj razmak od kraja starog do početka novog zvuka, kao i vreme
od akcije do početka novog zvuka. Proveri da li se talasni oblici
preklapaju. Uradi najmanje tri ponavljanja po scenariju i zabeleži
platformu, model, mrežu i koji je uređaj bio aktivan.

## Simulirana provera

Na standardnom backendu pokrenutom na istom portu, iz korena repozitorijuma:

```sh
python3 backend/scripts/verify_room_audio.py --base-url http://127.0.0.1:18080/api
```

Proverava neovlašćene zahteve, saglasnost i odbijanje, ogradu stare
dozvole, potvrdu zaustavljanja, promenu konteksta i status posle odlaska.
JUnit koristi kontrolisani sat za 5 s isteka i istovremenu dodelu.
Node proverava monotoni lokalni rok i otkazivanje zakasnelog klipa.

## Ograničenja fizičke reprodukcije

iOS može eksperimentalno oglasiti spremnost samo uz razvojnu zastavicu i
ručni pristanak na uređaju. Privatni audio na istom uređaju se privremeno
utišava i zaustavlja pre javnog pilota zbog jedne zajedničke iOS audio
sesije. Vibracije ostaju lokalne. Za gubitak dozvole koristi se zaseban
javni menadžer, bez resetovanja lokalnih preferenci.

Android i web imaju meni i serverski ugovor, a spremnost za fizički
javni pilot im je isključena. Android ponašanje pri suspenziji i promeni
audio fokusa zavisi od uređaja. Browser može ograničiti autoplay ili
odložiti tajmere u pozadini. Na iOS-u se koristi kratki nepetljajući klip,
bez pozadinske sesije, sa proverom roka i pre nativnog pokretanja.
Suspendovani JS, OS zadržavanje ili nastavak tona i nativni zastoji
moraju se potvrditi na fizičkim uređajima. Serverski istek potvrđuje
pravo na novu dodelu, dok fizički test potvrđuje da je stari izlaz utihnuo.
