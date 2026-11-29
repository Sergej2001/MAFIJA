# MAFIJA v0.3.0-alpha

Razvojno izdanje za igru preko lokalne LAN mreže. Javna online
infrastruktura planirana je za v0.7.0-alpha.

## Promene od v0.2.0-alpha

- CLASSIC zadržava sastav, standardne faze i rokove. EXTENDED nasumično bira iz kataloga od 19 uloga uz globalni broj specijalista, najmanje jednog Civila i odvojeni neutralni izbor od osam igrača.
- CUSTOM uvodi broj mafijaša i statuse `OFF`, `RANDOM` i `REQUIRED` za 17 specijalnih uloga. Mafijaš i Civil automatski popunjavaju slobodna mesta svojih timova. Server ponovo validira stvarni sastav pri startu.
- Domaćin uređuje CUSTOM kroz odvojene obrasce za uloge i za vreme i pravila. Obrasci rade pri kreiranju i u lobiju, na srpskom i engleskom.
- CUSTOM podešava trajanja noći, diskusije i dnevnog glasanja, otkrivanje eliminisanih uloga i obe opcije preskakanja. Oba dodatna mafijaška kruga zadržavaju po 30 sekundi.
- Potvrđeni dobrovoljni odlazak ukida pristup staroj sesiji, uz završnu obradu na granici logičke faze. Ranije prihvaćene akcije ostaju pod postojećim pravilima. Zahtev preživljava prekid mreže i restart klijenta u SecureStore-u. Privremeni prekid bez potvrde čuva sesiju.
- Domaćinstvo pri odlasku prelazi na prvog preostalog člana sa svežim signalom prisustva po redosledu ulaska, uz rezervni izbor po istom redosledu. Revanš čuva podešavanja, kreira novi `gameId` pri startu i dozvoljava otišlom igraču da se pridruži u WAITING novom sesijom.
- Backend podrazumevano izostavlja HTTP tela sa privatnim podacima iz logova i kada je uključen Spring `DEBUG`.

## Završna automatizovana provera

| Provera | Ishod |
| --- | --- |
| Maven backend, uključujući regresije svih 19 uloga i privatnost logova | 564/564 |
| Mobilni Node testovi | 56/56 |
| Python testovi | 8/8 |
| Razvojna HTTP matrica | 51/51 |
| Razvojni CUSTOM scenariji | 4/4 |
| Standardna CLASSIC i EXTENDED HTTP matrica na produkcijskom JAR-u | 12/12 |
| Produkcijski CUSTOM start i revanš, faze sa uključenim i isključenim opcijama | 3/3 |
| Produkcijski odlazak, prisustvo, prenos domaćinstva i novi gameId | Prošlo |
| TypeScript, ESLint, Python sintaksa, Expo export za iOS, Android i web, Git diff | Prošli |

JAR sadrži standardnu raspodelu, rutu odlaska i rutu prisustva. Pregled
sadržaja potvrdio je izolaciju testnih klasa i postava. Dodatna HTTP
provera potvrdila je oba redosleda konkurentnog starta i izmene
podešavanja, odbijanje 33 privatna čitanja i sedam upisa nevažećih
sesija, kao i zatvaranje deset soba nakon svih istovremenih odlazaka.
U logu JAR-a sa uključenim `DEBUG` provereni tokeni i tela privatnih
odgovora su izostali.

## Potvrđene praktične provere

Na fizičkom iPhone-u prošlo je 31 provera CUSTOM mobilnog klijenta, 19
provera reorganizovanog CUSTOM menija, četiri aktivna CUSTOM scenarija
tajmera i pravila i deset scenarija dobrovoljnog odlaska. Poslednja grupa
obuhvata odlazak živog igrača i posmatrača, interakcije ciljeva i
partnerstva, prenos domaćinstva, prekid mreže, revanš i ponovni ulazak.
Koraci i ishodi su u [planu manuelnih provera](../MANUAL_TEST_PLAN.md).

Fizički Android, grupna partija sa stvarnim igračima i posebna provera
sinhronizacije CUSTOM izmena na više fizičkih uređaja ostaju otvoreni.
Expo export potvrđuje izgradnju paketa za iOS, Android i web.

## Poznata ograničenja

- Sobe i partije su u memoriji servera. Restart backend-a ih uklanja. Dok zahtev za odlazak nije isporučen, igrač zadržava članstvo na serveru.
- Prisustvo služi izboru domaćina. Istek signala sam po sebi ne menja članstvo, ulogu ni ishod.
- LAN koristi HTTP/WS na pouzdanoj lokalnoj mreži. Server ne treba izlagati javnom internetu. Autorizacija WebSocket pretplata, ograničavanje zahteva, rokovi i čišćenje neaktivnih soba, javni HTTPS/WSS i provere sporih veza pripadaju planu v0.7.0-alpha. WebSocket šalje samo signal za osvežavanje.
- Postojeći nalaz iz Expo lanca za fingerprint i dalji pregled zavisnosti evidentirani su u [README-u](../README.md).

## Pokretanje na lokalnoj mreži

Potrebni su Java 21, Node.js sa npm, Expo Go i zajednička Wi-Fi mreža.
U prvom terminalu iz korena repozitorijuma pokreni backend.

```sh
cd backend
./mvnw spring-boot:run
```

U drugom terminalu pokreni Expo. Ako Wi-Fi na macOS-u nije na `en0`,
upotrebi stvarnu LAN IP adresu računara.

```sh
cd mobile
npm ci
EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8080/api" npx expo start --lan
```

## Simulatori i HTTP provere

Interaktivni botovi rade protiv standardnog backend-a. Kreiraj sobu na
telefonu i unesi njen kod kada skripta to zatraži.

```sh
python3 backend/scripts/simulate_players.py
```

Za kontrolisane uloge, CUSTOM postave i odlazak koristi izolovani
razvojni backend na portu 8082 i Expo na 8083 po
[uputstvu za razvojni pokretač](../README.md#praktično-testiranje-uloga-na-telefonu)
i [planu manuelnih provera](../MANUAL_TEST_PLAN.md). Pokretač, kontrolisana
dodela i postave su razvojni alati izvan standardnog JAR-a.

Za HTTP provere standardnog JAR-a, iz korena repozitorijuma pokreni
posebnu instancu na slobodnom loopback portu.

```sh
(cd backend && ./mvnw clean package)
java -jar backend/target/backend-0.0.1-SNAPSHOT.jar \
  --server.address=127.0.0.1 --server.port=18080
```

Provere pokreni iz korena repozitorijuma u drugom terminalu.

```sh
python3 backend/scripts/simulate_full_game.py --suite
python3 backend/scripts/simulate_full_game.py --custom
python3 backend/scripts/simulate_full_game.py --custom-phases
python3 backend/scripts/simulate_full_game.py --departures
```

Razvojna matrica koristi izolovani razvojni backend i isti privatni
`MAFIJA_ROLE_TEST_DIR` kao pokretač.

```sh
python3 backend/scripts/verify_role_testing.py
python3 backend/scripts/verify_role_testing.py --custom
```
