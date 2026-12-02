# Praktične provere MAFIJA

Za razvojno LAN izdanje v0.2.0-alpha potvrđeni su pojedinačni prolaz i obe
regresione provere na iPhone-u. Za v0.3.0-alpha evidentirane su
CUSTOM provere i deset scenarija aktivnog odlaska. Fizički Android i
grupna partija sa stvarnim igračima ostaju otvoreni.

Za svaki slučaj zabeleži model uređaja, verziju OS-a, jezik, oznaku postave, korak i rezultat. Za grešku zabeleži rundu, fazu, očekivani i stvarni rezultat. Sa snimaka ukloni privatne podatke drugih igrača.

## Priprema na MacBook-u

Poveži uređaje i MacBook na istu Wi-Fi mrežu. Sve komande pokreći iz `~/Documents/MAFIJA`.

**Terminal 1 — izolovani razvojni backend na portu 8082**

```sh
cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:test-run -Dspring-boot.run.main-class=com.mafija.roletesting.RoleTestingApplication
```

**Terminal 2 — Expo Go na portu 8083**

```sh
cd ~/Documents/MAFIJA/mobile
npm ci
LAN_IP="$(ipconfig getifaddr en0)"
EXPO_PUBLIC_API_URL="http://${LAN_IP}:8082/api" npx expo start --lan --port 8083 --clear
```

Ako `ipconfig getifaddr en0` vrati praznu vrednost, popuni `LAN_IP` IPv4 adresom aktivnog Wi-Fi interfejsa u macOS mrežnim podešavanjima. Otvori QR kod u Expo Go. U aplikaciji kreiraj novu sobu sa domaćinom **Tester**, kapacitetom najmanje koliko postava traži i diskusijom od 60 sekundi.

**Terminal 3 — simulator i postojeća postava**

```sh
cd ~/Documents/MAFIJA
ROOM=123456
SCENARIO=01-cleaner-detective.json
python3 backend/scripts/simulate_role_testing.py --room "$ROOM" \
  --config "backend/scripts/role_testing_scenarios/$SCENARIO"
```

Zameni primer koda stvarnim kodom sobe i ime fajla postavom iz sledeće tabele. Kada su svi botovi u lobiju i simulator potvrdi postavu, pritisni **Pokreni partiju** na telefonu. Za restart simulatora koristi isti kod i isti fajl. Za prelazak na drugu postavu otvori novu sobu. Kod iste sobe koristi za proveru revanša. Restart backenda briše sobe iz memorije.

## Uloge i očekivani ekrani

Za postojeće numerisane postave, potpuna imena fajlova i broj igrača nalaze se u README-u. Za redove sa CLI postavom postavi navedene vrednosti `ROLE` i `BOTS`, pa upotrebi ovu komandu. Broj mesta je jedan plus broj uloga botova.

```sh
cd ~/Documents/MAFIJA
ROOM=123456
ROLE=DOCTOR
BOTS=(MAFIOSO DETECTIVE CIVILIAN CIVILIAN)
python3 backend/scripts/simulate_role_testing.py --room "$ROOM" \
  --human-name Tester --human-role "$ROLE" --bot-roles "${BOTS[@]}"
```

| Uloga na telefonu | Postava | Potez i očekivani ekran |
|---|---|---|
| Mafijaš | Poseban runoff JSON ispod | Privatna kartica pokazuje saigrača. Noćni ekran pokazuje samo žive protivnike i predate mafijaške glasove. Izazovi oba dodatna kruga. |
| Kurva | CLI `SILENCER`, botovi `MAFIOSO DETECTIVE DOCTOR CIVILIAN CIVILIAN` | Kartica pokazuje partnera. Potvrdi napad i ućutkivanje odvojeno. Izaberi sebe za ućutkivanje i metu izvan mafije za napad. Ako preživiš, ekran diskusije prikazuje da si ućutkan. |
| Čistač | `07-all-four-roles.json` | Prikrij `Informant`. Lista prikrivanja sadrži samo druge žive mafijaše. Odvojeno proveri zajednički glas. |
| Falsifikator | `08-rematch-reconnect.json` | Označi `Doctor`. Posle kraja partije pokreni revanš. U novoj noći nema starog izbora. |
| Doušnik | `03-informant-history.json` | Istraži `Doctor`. Ujutru vidiš njegovu stvarnu ulogu, a privatna kartica zadržava nalaz. Ostavi je otvorenu do sledećeg jutra i proveri dopunu istorije. |
| Hipnotizer | `09-hypnotist.json` | Hipnotiši `Detective` i glasaj za `Civil`. Noćni ekran prihvata obe akcije. Ujutru je `Civil` eliminisan. Hipnotizeru se ne izlaže Detektivov privatni nalaz. |
| Civil | CLI `CIVILIAN`, botovi `MAFIOSO DETECTIVE DOCTOR CIVILIAN` | Potvrdi sumnju na drugog živog igrača. Jutarnji ekran ne prikazuje privatnu sumnju ili posledicu te akcije. |
| Doktor | CLI `DOCTOR`, botovi `MAFIOSO DETECTIVE CIVILIAN CIVILIAN` | Promeni metu sa sebe na drugog živog igrača, potvrdi i proveri sačuvani izbor posle povratka. Ishod napada zavisi od botove mete. |
| Detektiv | `01-cleaner-detective.json` i `02-framer-detective.json` | Istraži `Partner` u 01, a `Civil` u 02. Prvi nalaz je negativan, drugi je pozitivan. |
| Telohranitelj | CLI `BODYGUARD`, botovi `MAFIOSO DETECTIVE CIVILIAN CIVILIAN` | Izaberi drugog živog igrača. Tebe nema na listi meta. Ako napad pogodi tvoju metu i ranije zaštite izostanu, jutro prikazuje žrtvu Telohranitelja i preživljavanje mete. Determinističku žrtvu potvrdi i kroz scenario 23 kao Serijski ubica. |
| Gradonačelnik | `backend/scripts/manual_test_scenarios/mayor-double-vote.json`, 4 igrača | Proveri da je Gradonačelnik živ prvog jutra. U prvom eliminacionom glasanju glasaj za `Mafia`. U rezultatu očekuj tačno dva glasa uz `Mafia`. |
| Novinar | `04-journalist-same-team.json` i `05-journalist-different-teams.json` | U 04 izaberi `Civil` i `Doctor`, u 05 `Mafia` i `Civil`. Proveri 0/2 → 1/2 → 2/2, promenu para i potvrdu. Nalaz kaže samo isti ili različiti timovi. |
| Tamničar | `11-mutual-blocks.json`, zatim `17-locked-runoff.json` | U 11 zatvori `Hypnotist`; nema mafijaškog napada. U 17 zatvori `Cleaner`; dodatni krug ima samo `Civil A` i `Civil B`, a posle povratka tvoj sačuvani izbor je zaključan. |
| Šerif | `19-sheriff-correct.json` i `20-sheriff-penalty.json` | U 19 napadni `Mafia`. U 20 izaberi `Civil`. U prvom strada mafijaš, u drugom Šerif uprkos zaštiti. Proveri dugme za preskakanje pre konačnog izbora. |
| Sveštenik | `34-priest-revives-town.json` ili `36-priest-block-and-retry.json` | U 34 oživi `Target` druge noći. U 36 ponovi pokušaj treće noći. Posle blokade sposobnost ostaje dostupna, a posle uspeha prelazi u potrošeno stanje. Jutro odvojeno prikazuje povratak i privatnu potvrdu. |
| Luda | `backend/scripts/manual_test_scenarios/jester.json`, 4 igrača | Potvrdi noćnu sumnju i preskoči dnevni glas. Botovi izglasavaju `Tester`. Završni ekran prikazuje posebnu pobedu i samo Ludu među pobednicima. |
| Serijski ubica | `23-shared-target-bodyguard.json`, `24-serial-shield.json` i `25-doctor-saves-shield.json` | U 23 napadni `Civil`. Telohranitelj strada jednom. U 24 ostavi izbor prazan i proveri privatnu poruku o potrošenom štitu i karticu posle hladnog starta. U 25 nema poruke, štit je dostupan. |
| Dželat | `29-executioner-day-win.json` i `33-executioner-reconnect-rematch.json` | U 29 proveri tajnu metu i posebnu pobedu pri njenom izglasavanju. U 33 ujutru proveri privatnu transformaciju u Ludu, pobedu nakon izglasavanja i svežu ulogu/cilj u revanšu. |
| Mimic | `40-mimic-inherits-town.json`, `41-mimic-inherits-mafia.json` i `43-mimic-revives-original.json` | Izaberi `Target`. Kartica se menja u Doktora, Mafijaša ili Sveštenika prema postavi. Samo posle ulaska u mafiju dobijaš saigrače. U 43 oživi prvobitnog Sveštenika kao Civila. |

## Kratka provera Gradonačelnika

U novoj sobi sa četiri mesta pokreni sledeću postavu:

```sh
cd ~/Documents/MAFIJA
ROOM=123456
python3 backend/scripts/simulate_role_testing.py --room "$ROOM" \
  --config backend/scripts/manual_test_scenarios/mayor-double-vote.json
```

Zameni primer stvarnim kodom sobe, pokreni partiju i potvrdi jutarnje rezultate.
Mafija preskače prvi napad, tako da Gradonačelnik dolazi živ do diskusije.
U prvom eliminacionom glasanju Detektiv preskače glasanje, dok druga
dva bota daju po jedan glas različitim igračima. Glasaj za `Mafia`
i na ekranu rezultata proveri da je eliminisana sa tačno dva glasa.

## Oba dodatna kruga sa telefona

Napravi novu sobu za pet igrača. U terminalu 3 pokreni:

```sh
cd ~/Documents/MAFIJA
ROOM=123456
python3 backend/scripts/simulate_role_testing.py --room "$ROOM" \
  --config backend/scripts/manual_test_scenarios/mafia-runoff.json
```

Za direktan test Lude zameni `mafia-runoff.json` sa `jester.json` u istoj komandi i koristi novu sobu sa četiri mesta.

1. Kao Mafijaš potvrdi glas za `Detective`. Bot `Mafia` glasa za `Civil`.
2. U prvom dodatnom krugu sačekaj da se pojavi predati glas bota. Glasaj za suprotnog kandidata. Rok treba da počne od približno 30 sekundi i lista da sadrži samo te dve mete.
3. Ponovi u drugom dodatnom krugu. Očekuj jutro bez mafijaške eliminacije i bez trećeg dodatnog kruga.
4. Pri ponavljanju izaberi istu metu kao bot u drugom dodatnom krugu. Očekuj jednu mafijašku eliminaciju. Pre isteka roka prekini Wi-Fi nakon potvrde, vrati se i proveri sačuvani glas.
5. U postavi 17 na jednom telefonu možeš proveriti Tamničarev zaključani izbor. Proveru iz ugla blokiranog mafijaša uradi u koordinisanoj razvojnoj postavi ispod. Automatizovani scenariji 48–51 već pokrivaju brojanje tih glasova.

### Koordinisana postava sa stvarnim sesijama

Za poređenje dva privatna ekrana koristi razvojni backend na 8082 i odvojene prijavljene sesije. Za dodatni krug sa blokiranim glasom potrebno je sedam igrača. Kreiraj sobu sa domaćinom `Tester`; ostali ulaze kao `Mafia`, `Partner`, `Cleaner`, `Civil A`, `Civil B` i `Civil C`. Simulator ostaje ugašen. Kada su svi u lobiju, sa MacBook-a pripremi postavu kroz isti lokalni fajl koji koristi razvojni pokretač:

```sh
cd ~/Documents/MAFIJA/backend/scripts
ROOM=123456 python3 - <<'PYTHON'
import json
import os
from pathlib import Path
from urllib.request import urlopen
from simulator_sessions import write_private_json
from simulate_role_testing import DEFAULT_ROOT

roles = {
    "Tester": "JAILOR", "Mafia": "MAFIOSO", "Partner": "MAFIOSO", "Cleaner": "CLEANER",
    "Civil A": "CIVILIAN", "Civil B": "CIVILIAN", "Civil C": "CIVILIAN",
}
with urlopen(f"http://127.0.0.1:8082/api/rooms/{os.environ['ROOM']}", timeout=5) as reply:
    room = json.load(reply)
players = room["players"]
if room["status"] != "WAITING" or len(players) != len(roles) or {p["nickname"] for p in players} != set(roles):
    raise SystemExit("Lobi mora tačno odgovarati postavi.")
host = next(p for p in players if p["host"])
if host["nickname"] != "Tester":
    raise SystemExit("Domaćin mora biti Tester.")
folder = Path(os.environ.get("MAFIJA_ROLE_TEST_DIR", DEFAULT_ROOT / "rooms"))
write_private_json(folder / f"{room['id']}.json", {
    "roomId": room["id"], "hostId": host["id"],
    "roles": {p["id"]: roles[p["nickname"]] for p in players},
})
PYTHON
```

Pokreni partiju sa telefona domaćina. Tamničar zatvara `Cleaner`. U prvom glasanju `Mafia` bira `Civil A`, `Partner` bira `Civil B`, a `Cleaner` glasa za `Civil C`. U dodatnom krugu i blokirani i neblokirani mafijaš vide samo A i B. `Cleaner` potvrdi i promeni glas. Za konačan ishod samo `Mafia` glasa za A, a `Partner` ostavlja izbor prazan. Očekuj eliminaciju A i privatnu jutarnju poruku samo kod Čistača.

Za proveru povratka iz posmatrača koristi isti lokalni postupak sa pet sesija i postavom `Tester: PRIEST`, `Mafia: MAFIOSO`, `Target: CIVILIAN`, `Doctor: DOCTOR`, `Observer: CIVILIAN`. Pre pokretanja prilagodi mapu `roles`. Mafija prve noći eliminiše `Target`. Preskočite dnevno izglasavanje, pa druge noći Sveštenik oživljava `Target`. Na tom telefonu proveri povratak u aktivni režim i privatnu jutarnju poruku.

## Povratak, privatnost, oba jezika i revanš

Na **svakom** uređaju izvrši sledeće korake unutar već izabranih postava, po jedan prekid po fazi. Prvo odradi brzi povratak unutar iste faze, zatim jedan povratak nakon isteka faze. Serverov rok nastavlja da teče dok je telefon van mreže.

| Tačka provere | Potez | Očekivanje |
|---|---|---|
| Lobi i otkrivanje | Ugasiti i otvoriti aplikaciju nakon ulaska. Ponoviti za vreme otkrivanja uloge. | Isti nadimak i mesto. Ako je otkrivanje završeno, otvara se trenutna faza. Privatna uloga pripada prijavljenom igraču. |
| Noć i dodatni krug | Potvrditi akciju ili Novinarov par. Prekinuti Wi-Fi, zatim vratiti vezu. | Prikaz se uskladi sa serverom. Prihvaćeni izbor ostaje, rok se ne vraća na početak. Zaključani izbor se ne može izmeniti. |
| Jutro | U scenariju 24 ili 33 ugasiti aplikaciju i vratiti se unutar jutarnjeg roka. | Svoje obaveštenje vidiš u odgovarajućoj rundi. U tuđoj sesiji privatni nalaz, tajna meta, stanje štita i izvor blokade nisu prikazani. |
| Oživljavanje | U razvojnom testu 34 ili 43 proveri i sesiju igrača koji se vraća kada je dostupan drugi uređaj. | Isti igrač izlazi iz posmatrača, dobija trenutnu privatnu ulogu i ponovo može da deluje. Dozvoljena stara istorija ostaje vlasniku. |
| Diskusija i glasanje | Vratiti aplikaciju iz pozadine, pa prekinuti mrežu nakon glasanja. | Tajmer prati server. Ako je glas prihvaćen, prikazuje se po ponovnom povezivanju. Ako je faza prošla, prikazuju se trenutni rezultati ili sledeća faza. |
| Rezultati i kraj | Ponovo otvoriti aplikaciju pri rezultatu eliminacije i posle kraja igre. | Prikaz pobednika i početne/konačne uloge odgovaraju partiji. Tajne mete i istražni nalazi nisu na završnom spisku. |
| Revanš | Domaćin pokreće revanš u istoj sobi. Zaustaviti i ponovo pokrenuti isti simulator ako se proverava obnova botova. | Isti igrači, sveža partija, puni početni kapaciteti sposobnosti i prazni prethodni nalazi i izabrane mete. Nema duplih botova. |

Prvi prolaz uradi na srpskom. Pređi na engleski i ponovi reprezentativne ekrane u postavama 04/05, 24 i 33. Proveri karticu uloge, 2/2 izbor, privatni nalaz, obaveštenje o štitu i transformaciju. Očekivane Novinarove poruke su „Pripadaju istom timu.“ / „Pripadaju različitim timovima.“ i „They belong to the same team.“ / „They belong to different teams.“ Ako je moguće, započni na iPhone-u na srpskom, a na Androidu na engleskom, pa zameni jezike za kraći drugi prolaz.

## Grupna partija sa stvarnim igračima

Pokreni standardni backend u odvojenom terminalu i restartuj Expo sa standardnom API adresom. Na oba uređaja izađi iz razvojne sobe pre prelaska.

```sh
cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:run
```

```sh
cd ~/Documents/MAFIJA/mobile
LAN_IP="$(ipconfig getifaddr en0)"
EXPO_PUBLIC_API_URL="http://${LAN_IP}:8080/api" npx expo start --lan --port 8081 --clear
```

Odigraj jednu celu partiju u **CLASSIC** sa najmanje četiri igrača. U revanšu izaberi **EXTENDED** dok je soba u lobiju. Ako je dostupno 8 ili više ljudi, prošireni režim može dodeliti Kurvu i Telohranitelja, od 10 i Ludu, a od 11 i Gradonačelnika. Proveri većinsko preskakanje diskusije, privatne kartice, jutarnje i izborne faze, jedan planirani prekid Wi-Fi veze i kraj obe partije. Proširene razvojne uloge testiraju se u izolovanom profilu.

## Evidencija pojedinačnog prolaza na iPhone-u

Svih **25 od 25** planiranih pojedinačnih testnih blokova prošlo je
na iPhone-u. Gradonačelnik je u prvom prolazu više puta eliminisan pre
glasanja. Naknadna praktična provera potvrdila je njegov dvostruki glas.

U prvom prolazu zabeležena su dva nedostatka. Jutarnji rezultat koristio
je jedninu i za više eliminisanih, a pri prelasku Kurve u Mafijaša
nedostajala je privatna poruka. Obe ispravke su implementirane, a ciljane
praktične regresione provere prošle su na iPhone-u.

| Oblast | Rezultat |
|---|---|
| Pojedinačni prolaz na iPhone-u | 25/25 prošlo, uključujući dvostruki glas Gradonačelnika. |
| Kurva posle eliminacije partnera | Na iPhone-u su potvrđeni prelazak u Mafijaša i gubitak ućutkivanja. U prvom prolazu nedostajalo je privatno obaveštenje. |
| Jutarnji rezultati: jednina i množina | Praktična regresija prošla na iPhone-u. |
| Privatno obaveštenje o transformaciji Kurve | Praktična regresija prošla na iPhone-u. |
| Pojedinačni prolaz na Android uređaju | Odloženo za v0.3.0-alpha. |
| Grupna CLASSIC i EXTENDED partija sa stvarnim igračima | Odloženo za v0.3.0-alpha. |

## Ciljana provera ispravki za v0.2.0-alpha

- Na jutarnjem ekranu proveri tekst za nula, jednog i više eliminisanih na srpskom i engleskom. Za nula eliminisanih prikazuje se samo poruka da niko nije eliminisan.
- Kao Kurva proveri privatnu poruku nakon noćne i nakon dnevne eliminacije mafijaškog partnera. Ponovo otvori aplikaciju dok traje ista faza rezultata. Poruka treba da bude dostupna na istoj sesiji i da nestane u sledećoj fazi. U narednoj rundi i revanšu ne treba ponovo da se pojavi. U odvojenoj sesiji proveri da drugi igrač ne vidi poruku.

## v0.3.0-alpha — CUSTOM mobilni klijent na fizičkom iPhone-u

Prema prijavljenom rezultatu, svih **31/31** manuelnih provera je prošlo.

| Oblast | Prošlo |
| --- | ---: |
| Kreiranje sobe i izbor režima | 6/6 |
| Neutralne uloge i zaključavanje kontrola | 9/9 |
| Validacija konfiguracije | 4/4 |
| Izmena podešavanja u lobiju | 7/7 |
| Lokalizacija, izgled i navigacija | 5/5 |

Ova grupa pokriva CUSTOM obrazac. Revanš je potvrđen u zasebnim aktivnim
scenarijima ispod. Fizički Android, grupna partija i posebna provera
osvežavanja CUSTOM izmena između fizičkih uređaja ostaju otvoreni.

### Reorganizovani CUSTOM meni

Prema prijavljenom rezultatu, svih **19/19** manuelnih UX provera
reorganizovanog CUSTOM menija prošlo je na fizičkom iPhone-u. Rezultati
provera aktivne partije evidentirani su zasebno ispod scenarija.

### Priprema za CUSTOM tajmere i pravila

U prvom terminalu pokreni razvojni backend:

```sh
cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:test-run -Dspring-boot.run.main-class=com.mafija.roletesting.RoleTestingApplication
```

U drugom terminalu pokreni Expo. Mac i iPhone treba da budu na istoj Wi-Fi mreži.

```sh
cd ~/Documents/MAFIJA/mobile
EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8082/api" npx expo start --lan --port 8083 --clear
```

Za svaki scenario kreiraj novu CUSTOM sobu sa nadimkom `Tester`, kapacitetom
iz tabele i samo domaćinom u lobiju. Sve specijalne uloge postavi na `OFF`,
osim Detektiva u prvom scenariju, gde je `REQUIRED`. Civil i Mafijaš su
automatske uloge. Pre pokretanja skripte sačuvaj podešavanja na telefonu.
Skripta proverava početni preset i dodaje botove. Domaćin pokreće partiju na
telefonu. Skripta koristi rokove i dozvole iz API-ja.

| Scenario | Kapacitet | Mafija | Noć / diskusija / glasanje | Otkrivanje | Skip diskusije / eliminacije |
| --- | ---: | ---: | --- | --- | --- |
| Detektiv | 6 | 1 | 15 / 60 / 15 s | Da | Ne / Ne |
| Mafijaš | 6 | 1 | 60 / 120 / 45 s | Ne | Da / Da |
| Dva dodatna kruga | 7 | 2 | 60 / 120 / 30 s | Ne | Da / Da |
| Revanš | 6 | 1 | 15 / 60 / 15 s | Da | Da / Da |

U trećem terminalu pokreni odgovarajuću komandu, uz stvarni kod sobe:

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_role_testing.py --room 123456 --config scripts/manual_test_scenarios/custom-detective-short.json
python3 scripts/simulate_role_testing.py --room 123456 --config scripts/manual_test_scenarios/custom-mafia-long.json
python3 scripts/simulate_role_testing.py --room 123456 --config scripts/manual_test_scenarios/custom-two-runoffs.json
python3 scripts/simulate_role_testing.py --room 123456 --config scripts/manual_test_scenarios/custom-rematch.json
```

Pokreni samo komandu za tekući scenario. Pre prelaska na novu sobu zaustavi
prethodnu skriptu sa Ctrl+C.

1. **Detektiv.** Istraži `Mafia A`. Mafija napada `Civil A`. Ujutru proveri privatni
   pozitivan nalaz i javno prikazanog Civila. Diskusija traje svih 60 s i
   nema skip dugmeta. U glasanju od 15 s izaberi `Mafia A`. Botovi glasaju
   za istu metu. Rezultat prikazuje ulogu Mafijaša.
2. **Mafijaš.** Napadni `Civil A`. Jutro prikazuje ime bez uloge. Botovi
   namerno ne glasaju za kraj diskusije, pa možeš da proveriš dugme i rok
   od 120 s. U dnevnom glasanju vidi se skip kontrola, a `Civil B` glasa
   za preskakanje. Proveri rok od 45 s i glasaj pre isteka.
3. **Dva dodatna kruga.** Izaberi `Civil A` u prvoj noći i u prvom dodatnom
   krugu. `Mafia B` oba puta glasa za `Civil B`. Početni rok je 60 s, a svaki
   dodatni krug daje po 30 s. Ako i u drugom dodatnom krugu izabereš
   `Civil A`, treća nerešena odluka završava noć bez mafijaškog napada.
4. **Revanš.** Kao Mafijaš napadni `Civil A`. Botovi preskaču diskusiju i
   glasaju za `Tester`, pa glasaj za preskakanje eliminacije da svi završe
   glasanje. Posle kraja vrati sobu u lobi. Proveri da su prethodne vrednosti
   sačuvane. Promeni noć na 45 s i diskusiju na 120 s, sačuvaj i pokreni novu
   partiju dok ista skripta radi. Botovi koriste iste sesije, a nova partija
   počinje sa izmenjenim rokom. Automatizovani scenario dodatno proverava
   novi `gameId`.

Ponovljiva HTTP provera sva četiri preseta koristi isti razvojni backend:

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/verify_role_testing.py --custom
```

### Rezultati CUSTOM provera u aktivnoj partiji na iPhone-u

Na fizičkom iPhone-u prošla su sva četiri manuelna scenarija.

| Scenario | Rezultat |
| --- | --- |
| `custom-detective-short` | Prošli su kratki rokovi, otkrivanje uloga i tok sa oba preskakanja isključena. |
| `custom-mafia-long` | Prošli su duži rokovi, prikaz rezultata bez uloga i tok sa oba preskakanja uključena. |
| `custom-two-runoffs` | Prošli su početni rok od 60 s i oba dodatna mafijaška kruga od po 30 s. |
| `custom-rematch` | Prošli su povratak u lobi sa sačuvanim podešavanjima, njihova izmena i pokretanje nove partije. |

Provere na fizičkom Androidu i sa stvarnom grupom igrača ostaju otvorene.

## v0.3.0-alpha — aktivno napuštanje partije na fizičkom iPhone-u

Korisnik je potvrdio da je svih **10/10** scenarija prošlo na fizičkom iPhone-u.
Fizički Android i grupna partija sa stvarnim igračima ostaju otvoreni.

Za ponavljanje koristi dva uređaja
na istoj Wi-Fi mreži. Prvi uređaj je iPhone na kome je **Tester**, a drugi
uređaj predstavlja igrača **Observer**. Pokreni izolovani razvojni
backend i Expo iz dva terminala.

```sh
cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:test-run -Dspring-boot.run.main-class=com.mafija.roletesting.RoleTestingApplication
```

```sh
cd ~/Documents/MAFIJA/mobile
EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8082/api" npx expo start --lan --port 8083 --clear
```

Za svaki red napravi novu EXTENDED sobu kapaciteta 10 sa diskusijom od
60 sekundi kao Tester. Observer se pridružuje **pre pokretanja
simulatora**. Zameni kod u trećem terminalu. Komanda uzima scenario
iz desne kolone tabele.

```sh
cd ~/Documents/MAFIJA
read 'room?Kod sobe: '
read 'scenario?Scenario iz tabele: '
python3 backend/scripts/simulate_role_testing.py --room "$room" \
  --config "backend/scripts/manual_test_scenarios/departure-${scenario}.json"
```

Kada simulator prijavi spremnu sobu, Tester pokreće partiju. Oboje
potvrđuju ulogu i jutarnje rezultate kada su za to podobni. Kada Observer
čeka granicu faze, može pustiti da serverski rok istekne.

| # | Manuelni koraci i očekivanje | Scenario | Ishod |
| --- | --- | --- | --- |
| 1 | Tokom diskusije Tester otvara potvrdu, otkazuje i proverava da je još u igri. Zatim potvrđuje odlazak i vraća se na početni ekran. Observer posle diskusije vidi zaseban odlazak bez uloge ili poruke o smrti. | `civil` | Prošlo |
| 2 | Tester u prvoj noći glasa za Civil A, čeka da odabir bude prihvaćen, zatim izlazi. Drugi mafijaš takođe glasa za Civil A. Observer ujutru vidi stvarnu eliminaciju i zaseban odlazak Testera. | `mafia` | Prošlo |
| 3 | Tester kao domaćin potvrđuje odlazak tokom diskusije. Observer ostaje povezan, vidi prenos domaćinstva i nastavlja igru. Tester pokušava ulazak istim kodom tokom partije i dobija odbijanje. | `civil` | Prošlo |
| 4 | Observer je Dželat sa Testerom kao metom. Tester izlazi tokom diskusije. Observer posle roka proverava privatnu transformaciju u Ludu bez prijave da je meta ubijena. | `executioner` | Prošlo |
| 5 | Observer kao Mimic tokom prve noći bira Testera i proverava da je izbor prihvaćen. Tester izlazi pre isteka. Observer posle razrešenja ostaje Mimic bez nove mete i ne dobija Testerovu ulogu. | `mimic` | Prošlo |
| 6 | Tester je jedini partner Kurve (Observer). Oboje glasaju za Civil A. Tester potvrđuje odlazak u noći. Observer nakon cele noći proverava privatno obaveštenje i ulogu Mafijaša. | `silencer` | Prošlo |
| 7 | Mafija u prvoj noći eliminiše Testera. Tester na jutarnjem ekranu izlazi kao posmatrač. Observer i dalje vidi stvarnu jutarnju eliminaciju, a završeni odlazak je zaseban događaj. | `spectator` | Prošlo |
| 8 | Tokom diskusije isključi Wi-Fi i podatke na Testerovom iPhone-u, zatim potvrdi odlazak. Tester odmah vidi početni ekran, a Observer i dalje vidi staro članstvo. Zatvori aplikaciju, vrati vezu i ponovo otvori aplikaciju. Pričekaj da se zahtev pošalje, vidi prenos domaćinstva i proveri odvojen prikaz po završetku faze. | `civil` | Prošlo |
| 9 | Tokom diskusije prekini Wi-Fi Testera bez potvrde odlaska, vrati mrežu i proveri istu sesiju, ulogu i merodavni rok. Observer ne vidi odlazak niti promenu domaćina. | `civil` | Prošlo |
| 10 | Tester izlazi tokom prve diskusije, a Observer u glasanju glasa za Mafia kao i civilni botovi. Observer završava partiju i vraća sobu u WAITING. Menja vreme diskusije, Tester se ponovo pridružuje kao Tester, a simulator se pokreće ponovo istom komandom. Observer pokreće revanš. Nova partija prikazuje novi krug otkrivanja uloga i nov rok, uz očuvano izmenjeno podešavanje. Različit gameId i nevažeća prethodna sesija proveravaju se i HTTP scenarijem. | `civil` | Prošlo |

Za scenario 8 sačekaj povratak Expo Go na učitani projekat. Dok uređaj
nema vezu, Expo Go možda neće moći hladno da učita razvojni paket.
Klijentov zahtev je i dalje sačuvan u SecureStore-u. Dok prvi zahtev ne
stigne, server nema evidenciju dobrovoljnog odlaska. Sam gubitak prisustva
ne uklanja igrača i ne prenosi domaćinstvo.

Provera na standardnom backendu koji sluša na zasebnom portu 18080

```sh
cd ~/Documents/MAFIJA
python3 backend/scripts/simulate_full_game.py --departures
```

## v0.4.0-alpha — Audio pilot na fizičkom iPhone-u

Korisnik je potvrdio uspešan manuelni prolaz pilota, uključujući
reprodukciju i Silent Mode, kao i svih **6/6** dodatnih provera trajnog
čuvanja posle ispravke. Promene klizača i prekidača sada se spajaju sa
najnovijim centralnim zapisom pre upisa u AsyncStorage.

Slabije vibracije su evidentirane za unapređenje u etapi E. iOS koristi
zajedničku audio sesiju, pa aktivni javni i privatni plejeri dele
politiku tihog režima. Sintetički zvukovi služe za pilot i biće zamenjeni
materijalima za finalnu igru. Tišina izvan pilota je očekivana dok se
zvuk ne poveže sa događajima igre. Fizički Android i browser ostaju
otvoreni. [Koraci pilota](docs/AUDIO_PILOT.md)

## v0.4.0-alpha — etapa C, prenos javnog zvuka

Korisnik je potvrdio svih **13/13** funkcionalnih scenarija iOS pilota.
Prošli su podrazumevani izbor, izbor drugog uređaja, odbijanje i
prihvatanje zahteva, odsustvo čujnog preklapanja, povlačenje saglasnosti,
isključivanje Wi-Fi-ja, zaključavanje, pozadina, ponovno povezivanje,
Silent Mode, napuštanje sobe i rad bez dostupnog audio uređaja.

Precizno trajanje prenosa nije mereno. Fizički Android i reprodukcija
u browseru ostaju otvoreni. [Detaljna evidencija](docs/AUDIO_HANDOFF_PILOT.md)

## v0.4.0-alpha — etapa D, muzika i ambijenti

Dosadašnji manuelni utisci su pozitivni. Za završno testiranje v0.4
ostaju fizički prolaz kompletne partije sa muzikom i ambijentima,
svih šest završnica i prenos dugih petlji između uređaja, uključujući
prekid mreže, zaključavanje i pozadinu. Fizički Android i reprodukcija
u browseru ostaju otvoreni. [Koraci i očekivanja](docs/AUDIO_GAMEPLAY_PILOT.md)

## v0.4 etapa E — zvučni efekti i vibracije

Svih **19 manuelnih provera na fizičkom iPhone-u** je prošlo prema
potvrdi korisnika. Provere su obuhvatile:

- Objedinjena podešavanja, promenu jezika i zvučne efekte interfejsa i lobija.
- Pokretanje partije, otkrivanje karata, početak noći i jutra, privatnost tajnih noćnih akcija i efekte eliminacije.
- Glasanje, potvrdu glasa, vibracije u poslednje tri sekunde i završetak glasanja i partije.
- Nezavisno isključivanje efekata i vibracija, zadovoljavajuću jačinu vibracija i očuvanje postojeće muzike i ambijenata.

Za završno testiranje v0.4 ostaju fizički prenos između dva uređaja,
duge audio petlje, svih šest pojedinačnih završnica, Android i browser.
[Komande i scenariji](docs/AUDIO_EFFECTS_PILOT.md)

## v0.4 etapa F — dvojezični narator

Korisnik je potvrdio izgovor oba pilot snimka i generisanje svih 160 prvobitnih originala.
[Komande i očekivanja](docs/NARRATION_GENERATION.md)

Naknadno fizičko testiranje etape F na iPhone-u prošlo je **25/27**.
Potvrđeni su promena jezika, muzika, atmosfera, efekti i vibracije.
Tada su otvorene ostale prirodnost izgovora i prijavljena završna najava.
Svih 160 snimaka dostupno je za ocenjivanje, sa 24 završnice na vrhu
po jeziku. [Narration Review i ponovljiv scenario](docs/NARRATION_GENERATION.md#narration-review-posle-manuelnog-testa-etape-f)

Manuelni pregled naracije potvrdio je da je „tama“ u srpskoj najavi
pobede grada zvučala kao „dama“. Označeno je još 16 srpskih snimaka.
Označeni snimci su zatim poslati na ponovno generisanje i preslušavanje.
[Komande i poređenje](docs/NARRATION_GENERATION.md#ponovno-generisanje-17-srpskih-snimaka)

Od 17 preslušanih ponovo generisanih srpskih kandidata prihvaćeno je pet.
Ostalih 12 je prošlo kroz naredne krugove pregleda i pojedinačnog izbora.

Integrisano je 16 pojedinačno prihvaćenih srpskih zamena, uključujući
drugi kandidat petog pokušaja za Dželata. `dark_04-sr` je arhiviran.
Korisnik je eksplicitno potvrdio svih 80 engleskih AAC snimaka.
Prihvaćen je ceo aktivni katalog od 159 snimaka, 79 SR i 80 EN.
Paket sadrži 199 audio fajlova i zauzima 11.251.355 B.

Svih **14 završnih provera na fizičkom iPhone-u** je prošlo:

1. Prirodan zvuk integrisane srpske naracije.
2. Ispravan rad engleske naracije.
3. Pobeda građana.
4. Pobeda mafije.
5. Pobeda serijskog ubice.
6. Pobeda Lude.
7. Pobeda Dželata.
8. Nerešen ishod partije.
9. Promena jezika naratora tokom partije.
10. Tišina pri tajnim noćnim akcijama.
11. Utišavanje muzike tokom govora i vraćanje nivoa nakon najave.
12. Nesmetani tajmeri i prelazi između faza.
13. Naracija bez javnog interneta uz lokalnu mrežu.
14. Početak nove partije nakon završetka prethodne.

Otvorene su fizičke provere Androida i browsera, sinhronizacija više
uređaja, prekid i povratak veze, zaključavanje, pozadina i prenos
glavnog audio uređaja u punoj konfiguraciji naracije.
[Završna provera](docs/NARRATION_GENERATION.md#završni-produkcijski-pregled)

## v0.4 etapa G — lokalna audio podešavanja

Korisnik je potvrdio 27/27 uspešnih fizičkih provera na iPhone-u, bez napomena. H pokriva
sinhronizaciju, prekid i oporavak mreže, zaključavanje, pozadinu i
prenos glavnog audio uređaja. I pokriva kompletnu fizičku regresiju,
a J izdanje v0.4.0-alpha. Cinema Party TV pripada v0.4.1-alpha.

Pokreni razvojni backend i Expo u dva terminala iz istog LAN-a:

```sh
cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:test-run -Dspring-boot.run.main-class=com.mafija.roletesting.RoleTestingApplication
```

```sh
cd ~/Documents/MAFIJA/mobile
EXPO_PUBLIC_AUDIO_SCENES=1 EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8082/api" \
  npx expo start --lan --port 8083 --clear
```

Kreiraj CUSTOM sobu kao `Tester` za šest igrača. Postavi jednog
mafijaša, obaveznog Detektiva, ostale specijalne uloge na OFF, noć
15 s, diskusiju 60 s i glasanje 15 s. Uključi otkrivanje uloga i isključi
oba opciona preskakanja. U sobnom audio panelu daj saglasnost i uključi
eksperimentalnu reprodukciju. Zameni kod stvarnim kodom sobe:

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_role_testing.py --room 123456 \
  --config scripts/manual_test_scenarios/custom-detective-short.json
```

1. Na početnom ekranu proveri SR i EN oznake, 0% i 100%, skrolovanje,
   VoiceOver i veći sistemski tekst. Isključi SFX i potpuno zatvori
   Expo aplikaciju. Posle pokretanja brzo dodirni kontrolu koja inače
   daje zvuk, pa proveri da se stari klik ne reprodukuje.
2. U lobiju proveri **Lični zvuk i vibracije** i odvojena **Audio
   podešavanja sobe**. Isključi kategoriju i pomeri klizač označen kao
   **Sačuvana jačina**. Ponovo uključi kategoriju i proveri novi nivo.
3. Počni partiju. Otvori i zatvori lični panel na prikazu uloge i u
   svakoj fazi. Tokom noći izaberi metu, otvori panel, promeni jačinu
   i zatvori panel. Proveri da izbor i rok ostanu isti i da lokalne
   radnje u panelu ne izazivaju zvuk ili vibraciju. Ponovi sa izabranim
   glasom u dnevnom glasanju.
4. Ostavi panel otvoren pri prelazu noći u jutro. Proveri da se
   privatni rezultat Detektiva pojavi u uobičajenom prikazu.
   Ostavi panel otvoren i pri prelazu iz rezultata glasanja u kraj
   partije. Proveri aktuelni prikaz i odbrojavanje.
5. Dok sviraju noćna muzika i kiša, brzo isključi i uključi jednu
   kategoriju nekoliko puta. Ponovi za drugu, pred prelaz faze i tokom
   govora naratora. Treba da se vrati samo važeća petlja, bez duplikata
   ili ponovne jednokratne najave. Proveri da isključen i ponovo
   uključen narator nastavi od sledećeg javnog događaja.
6. Tokom govora podesi jačinu muzike i ambijenta i proveri da se po
   završetku vrate na nove nivoe. U aktivnoj sobi izaberi reset i
   potvrdi 40/35/70/100% i uključene vibracije. Proveri da jezik
   aplikacije, jezik naratora, saglasnost, uređaj i pravila ostanu isti.

### Potvrđeni rezultati etape G

Lični panel otvara se dugmetom **Lični zvuk i vibracije** u zajedničkom
audio panelu lobija ili partije. Kontrole se proširuju na istom ekranu,
pored odvojenih **Audio podešavanja sobe**.

| # | Provera | Status |
| ---: | --- | --- |
| 1 | Lična audio podešavanja dostupna su u lobiju. | OK |
| 2 | Lična audio podešavanja dostupna su tokom partije. | OK |
| 3 | Srpski i engleski nazivi su ispravni. | OK |
| 4 | Klizači i procenti jačine pravilno rade. | OK |
| 5 | Isključena kategorija prikazuje oznaku Sačuvana jačina. | OK |
| 6 | Podešavanja ostaju sačuvana nakon potpunog zatvaranja aplikacije. | OK |
| 7 | Isključeni SFX ne proizvodi klikove pri ponovnom pokretanju. | OK |
| 8 | VoiceOver pravilno čita nazive i vrednosti kontrola. | OK |
| 9 | Veći tekst i skrolovanje ne narušavaju prikaz. | OK |
| 10 | Brzi OFF → ON muzike vraća reprodukciju. | OK |
| 11 | Brzi OFF → ON ambijenta vraća reprodukciju. | OK |
| 12 | Višestruko brzo uključivanje ne stvara duple zvukove. | OK |
| 13 | Isključivanje muzike ne utiče na ambijent i obrnuto. | OK |
| 14 | Promena jačine muzike i ambijenta tokom naracije pravilno radi. | OK |
| 15 | Nakon govora vraća se nova podešena jačina. | OK |
| 16 | Ponovno uključivanje naratora ne ponavlja prethodnu najavu. | OK |
| 17 | Otvaranje panela ne zaustavlja tajmer. | OK |
| 18 | Izabrana noćna meta ostaje sačuvana nakon zatvaranja panela. | OK |
| 19 | Izabrani dnevni glas ostaje sačuvan nakon zatvaranja panela. | OK |
| 20 | Panel tokom tajne akcije ne otkriva radnju zvukom ili vibracijama. | OK |
| 21 | Prelazak u jutro pravilno radi dok je panel otvoren. | OK |
| 22 | Privatni rezultat Detektiva pravilno se prikazuje. | OK |
| 23 | Završetak partije pravilno radi dok je panel otvoren. | OK |
| 24 | Reset vraća muziku 40%, ambijent 35%, SFX 70% i naratora 100%. | OK |
| 25 | Reset uključuje vibracije i sve audio kategorije. | OK |
| 26 | Reset ne menja jezik aplikacije ni jezik naratora. | OK |
| 27 | Reset ne menja glavnog audio uređaja, saglasnost ni pravila sobe. | OK |

## v0.4 etapa H — sinhronizacija i oporavak audio sistema

Pripremljene su dve kontrolisane postave sa dva iPhone-a i četiri bota.
Korisnik je potvrdio **34/34 uspešnih provera na dva fizička iPhone-a**,
bez napomena ili prijavljenih problema.
[Komande, scenariji i merenja](docs/AUDIO_RECOVERY_TEST_PLAN.md)

### Potvrđeni rezultati etape H

| # | Provera | Status |
| ---: | --- | --- |
| 1 | Samo glavni uređaj reprodukuje javnu muziku i naratora. | OK |
| 2 | Slanje predloga za prenos ne prekida reprodukciju. | OK |
| 3 | Odbijanje predloga zadržava trenutni audio uređaj. | OK |
| 4 | Otkazivanje predloga tokom muzike ne prekida reprodukciju. | OK |
| 5 | Otkazivanje predloga tokom naracije ne prekida govor. | OK |
| 6 | Istovremeno prihvatanje i otkazivanje ne izaziva konflikt reprodukcije. | OK |
| 7 | Prenos tokom muzike u lobiju radi bez preklapanja. | OK |
| 8 | Prenos tokom noćne muzike i ambijenta radi bez preklapanja. | OK |
| 9 | Prenos tokom govora naratora radi bez preklapanja. | OK |
| 10 | Prenos tokom dnevne diskusije pravilno radi. | OK |
| 11 | Prenos tokom glasanja pravilno radi. | OK |
| 12 | Prenos tokom završnice pravilno radi. | OK |
| 13 | Gubitak Wi-Fi veze glavnog uređaja zaustavlja njegov javni zvuk. | OK |
| 14 | Rezervni uređaj automatski preuzima reprodukciju ako je podoban. | OK |
| 15 | Nema preklapanja zvuka pri gubitku mreže. | OK |
| 16 | Povratak Wi-Fi veze ne oduzima zvuk novom vlasniku. | OK |
| 17 | Višestruki brzi prekidi i povratak veze ne izazivaju duplu reprodukciju. | OK |
| 18 | Promena faze tokom diskonekcije ne izaziva reprodukciju zastarele scene. | OK |
| 19 | Prethodne naratorske najave se ne ponavljaju nakon povratka veze. | OK |
| 20 | Zaključavanje glavnog telefona zaustavlja javnu reprodukciju. | OK |
| 21 | Drugi podoban telefon preuzima zvuk bez preklapanja. | OK |
| 22 | Otključavanje starog telefona ne izaziva duplu reprodukciju. | OK |
| 23 | Odlazak aplikacije u pozadinu zaustavlja javni zvuk. | OK |
| 24 | Povratak aplikacije u prvi plan ne ponavlja stare najave. | OK |
| 25 | Potpuno zatvaranje aplikacije omogućava bezbedan prelazak na rezervni uređaj. | OK |
| 26 | Ponovno pokretanje aplikacije ne remeti trenutnog vlasnika zvuka. | OK |
| 27 | Napuštanje sobe glavnog uređaja pokreće izbor podobne rezerve. | OK |
| 28 | Povlačenje saglasnosti pokreće izbor podobne rezerve. | OK |
| 29 | Eliminisani igrač može ostati glavni audio uređaj. | OK |
| 30 | Promena domaćina ne izaziva neovlašćenu reprodukciju. | OK |
| 31 | Partija se nastavlja normalno kada nema podobnog audio uređaja. | OK |
| 32 | Lokalni zvučni efekti i vibracije ostaju nezavisni. | OK |
| 33 | Tajne akcije nisu otkrivene zvukom. | OK |
| 34 | Novi javni događaji pravilno pokreću naraciju nakon prenosa. | OK |

Potvrda je funkcionalna. Precizna vremena, broj ponavljanja i snimci
nisu dostavljeni. Android i browser ostaju za etapu I.
[Plan završne regresije](docs/AUDIO_FINAL_REGRESSION_PLAN.md)

## v0.4 etapa I — završna regresija

Korisnik je na dva fizička iPhone-a potvrdio svih šest kritičnih
provera za razvojni checkpoint v0.4-alpha.

| Provera | Rezultat |
| --- | --- |
| Lobi i početak igre sa javnim zvukom na jednom uređaju | Prošlo |
| Privatnost zvuka i vibracija pri izboru mete i nalazu Detektiva | Prošlo |
| Promena jezika naratora i nezavisne jačine muzike i ambijenta | Prošlo |
| Kompletna CUSTOM partija i odgovarajuća najava i muzika završnice | Prošlo |
| Revanš sa novim gameId, sačuvanim podešavanjima i aktuelnom scenom | Prošlo |
| Prestanak sobnog zvuka po izlasku dok drugi telefon ostaje u partiji | Prošlo |

Puna višepartijska provera, nativna memorija, Android i web ostaju
otvoreni po ranije dogovorenim rokovima. Prethodne potvrde F, G i H
ostaju evidentirane.
[Komande, checklista i rokovi](docs/AUDIO_FINAL_REGRESSION_PLAN.md#kritična-provera-za-razvojni-checkpoint-v04-alpha)

## v0.4.1 Cinema Party TV — prvi fizički prikaz

Korisnik je potvrdio TV prikaz stvarne CLASSIC partije u Chrome-u i
prenos slike preko Screen Mirroring-a na Philips The One. Screen
Mirroring je primarna ruta. Fizička TV reprodukcija zvuka i slušni handoff potvrđeni su u etapi G. HDMI ostaje otvoren. [Večernji probni scenario i komande](docs/CINEMA_PARTY_TV_SPECIFICATION.md#fizički-probni-scenario--jedan-iphone-i-philips)

Završna fizička provera sledi nakon etape H. U Controller Mode-u
prekinuti TV vezu dok jedan telefon bira noćnu metu, zatim ponoviti
tokom glasanja i prikaza privatnog rezultata. Na svim telefonima
proveriti povratak punog prikaza uz isti tajmer i očuvane izbore.
Ponovo povezati TV bez dodeljivanja javnog zvuka i proveriti povratak
Controller Mode-a. [Plan Controller Mode-a](docs/CINEMA_PARTY_TV_SPECIFICATION.md#15-etapa-h--cinema-controller-mode)

### Cinema Party TV G – fizički rezultat

Potvrđeno je 15/15 na iPhone-u, MacBook Air M1 i Philips The One preko Screen Mirroringa. Rezultati pojedinačnih provera su u [Cinema Party TV specifikaciji](docs/CINEMA_PARTY_TV_SPECIFICATION.md#potvrda-fizičke-provere-g). Precizna latencija nije merena.

Prvobitni scenario etape H je [kratka fizička provera na iPhone-u i Philips-u](docs/CINEMA_PARTY_TV_SPECIFICATION.md#kratka-fizička-provera-h).

### Cinema Party TV H – fizički rezultat

Korisnik je na iPhone-u, MacBook Air M1 i Philips The One potvrdio
**17/18** provera. Prošli su Controller Mode, privatne akcije i nalazi
Detektiva, neposlate mete i glasovi, poslati izbori, prekid i obnova
TV veze, promena jezika, revanš i ručna deaktivacija. Dugme za
otključavanje TV zvuka prikazalo se nakon osvežavanja običnog Chrome
prozora. Prijava se odnosila na namerno skriveno TV odbrojavanje u
prethodnom buildu. Po novoj specifikaciji TV odbrojava do osnovnog
serverskog roka. Na istoj fizičkoj postavci ponovna provera je prošla
**5/5**: prva noć, čitljivost i odbrojavanje sa kauča, prelaz na jutro,
naredne noći i prva noć revanša. Konačni funkcionalni rezultat H je
**18/18**. Zadržavanje prikaza na 0 s tokom privatnih međukrugova
potvrđeno je automatizovano. Grupna partija ostaje otvorena.
[Postupak ponovne provere](docs/CINEMA_PARTY_TV_SPECIFICATION.md#ponovna-fizička-provera-prve-noći)

### Cinema Party TV I – grupna proba

Za večernju partiju koristi [LAN uputstvo](docs/CINEMA_PARTY_LAN_GUIDE.md).
Dovoljna je kratka provera ulaska najmanje dva telefona, prvog noćnog
tajmera i jednog javnog audio izlaza. Rezultat grupne partije, fizičkog
Androida i fizičkog TV QR skeniranja upisuje se nakon potvrde korisnika.

## v0.5.0-alpha — završna fizička provera

Etapa I je vizuelno odobrena sa 11/11 potvrđenih stavki, uključujući vodič,
19 dosijea i filtere na oba jezika, završne dosijee telefona i TV-a i
tematske dijaloge. Provere uređaja specifične za v0.5 i stvarnu grupnu
partiju evidentirati posebno. Prati [kratku fizičku checklistu kandidata](docs/RELEASE_NOTES_V0_5_0_ALPHA.md#otvorene-fizičke-provere).

## v0.6 etapa B — nativni brending

Korisnik je vizuelno odobrio samostalni logo, mobilni početni ekran,
splash, app icon i Cinema Party TV lobi. Prikazi ikona i splash-a
u vizuelnom pregledu bili su simulacije.

- **iOS, otvoreno.** Instalirati preview ili distribucioni build.
  Proveriti launcher ikonu pri uobičajenoj veličini i potpuno ugasiti
  aplikaciju. Pri ponovnom pokretanju proveriti položaj samostalnog znaka
  i natpisa MAFIJA i prelaz na početni ekran.
- **Android, otvoreno.** U odgovarajućem buildu proveriti adaptivnu
  ikonu, uključujući kružnu ili tematsku masku gde je dostupna. Pri
  hladnom startu proveriti da sistemska maska propušta ceo znak i natpis.
- **Philips, otvoreno.** Na TV-u proveriti čitljivost znaka u lobiju
  preko Screen Mirroringa. Browser provera u 1080p je evidentirana
  zasebno u [specifikaciji v0.6](docs/V0_6_SPECIFICATION.md).

## v0.6 — objedinjena fizička provera etapa C–E

Prvobitni objedinjeni fizički i vizuelni pregled imao je 9 od 11
odobrenih stavki. Nakon dorada korisnik je potvrdio da je testirao
mobilni prikaz i da radi, pa je odobrio lokalni checkpoint. Zasebna
fizička provera privatnosti sa uparenim TV-om ostaje otvorena.

### Pokretanje sa iPhone-om, MacBook-om i Philips TV-om

Na istoj lokalnoj mreži otvori dva terminala. Ako zavisnosti još nisu
instalirane, pokreni `npm ci` u direktorijumima `tv` i `mobile`.

```sh
cd ~/Documents/MAFIJA/tv && npm run build &&
  cd ~/Documents/MAFIJA/backend &&
  ./mvnw -Pcinema-tv clean package -DskipTests &&
  caffeinate -di java -jar target/backend-0.0.1-SNAPSHOT.jar \
    --server.address=0.0.0.0 --server.port=18082 \
    --mafija.cinema.tv-audio-experimental=true
```

```sh
cd ~/Documents/MAFIJA/mobile
LAN_IP="$(ipconfig getifaddr en0)"
EXPO_PUBLIC_API_URL="http://${LAN_IP}:18082/api" EXPO_PUBLIC_AUDIO_SCENES=1 \
  npx expo start --go --lan --port 18083 --clear
```

Otvori Expo QR na telefonu i kreiraj sobu sa šest mesta. U trećem
terminalu zameni `123456` kodom sobe i dodaj pet botova.

```sh
cd ~/Documents/MAFIJA
python3 backend/scripts/simulate_players.py --room 123456 --bots 5 \
  --base-url http://127.0.0.1:18082/api/rooms
```

Za proveru punog roka otkrivanja za novu sobu koristi istu komandu sa
`--no-confirm-roles` i ostavi kartu neotvorenu do početka noći. Za TV
uključi Screen Mirroring ka Philips-u i otvori običan Chrome prozor.

```sh
open -a "Google Chrome" http://127.0.0.1:18082/tv/
```

U lobiju iz menija **⋯** otvori Cinema Party TV i aktiviraj režim.
U Chrome-u unesi kod sobe i
jednokratni TV kod, pa potvrdi povezivanje na telefonu. Za proveru
privatnog zvuka uz odvojeni javni izlaz prati uparivanje i dodelu zvuka
iz [LAN uputstva](docs/CINEMA_PARTY_LAN_GUIDE.md).

### Redosled zajedničke provere

| Provera | Očekivano ponašanje |
| --- | --- |
| C i D · Arhiva | Otvori arhivu i detalje svih 19 uloga. U SR/EN proveri prepoznavanje lica i minijatura, boju i naziv tima, broj dosijea i odvojen dokument sposobnosti i uslova pobede. Na užem ekranu sve je čitljivo pri skrolovanju. |
| E · Prvi dodir | Pokreni CLASSIC. Na telefonu prvo vidiš zajedničku poleđinu. Dodir karte ili dugmeta pokreće pojedinačan preklop od oko 1,1 s i diskretno svetlo. Ponovni dodir tokom pokreta odmah otvara kartu. Dugme za potvrdu koristi postojeći tok i dostupno je tokom pokreta. TV ima samo javne podatke. |
| E · Rok i životni ciklus | Na novom startu pusti da rok istekne. Ponovi uz povratak iz pozadine i prekid Wi-Fi veze. Tok igre ostaje na serverskom roku. Već otvorena karta u prikazu ne pokreće se ponovo pri osvežavanju ili povratku veze. Proveri novu neutralnu poleđinu posle revanša. |
| E · Pristupačnost i zvuk | Ponovi sa uključenim Reduce Motion, pa proveri VoiceOver i TalkBack na odgovarajućem uređaju. Prednja strana pojavljuje se odmah. Isključi SFX i vibracije zajedno, pa ih proveri nezavisno. TV i javni audio izlaz ne emituju privatni efekat. |
| C · Noć i javni ishodi | U EXTENDED i CUSTOM proveri sopstvenu ulogu pri noćnoj akciji, neutralne tuđe dosijee i ilustraciju samo uz dozvoljeno javno otkrivanje. U završnici proveri stvarne završne uloge, uključujući transformaciju, crveni X i oznaku odlaska. Revanš uklanja prethodne dosijee. |
| C–E · Veličina sobe | Prođi rasporede za 4, 6, 12, 16 i 20 igrača uz duge nadimke. Telefon omogućava skrolovanje, a svi završni TV dosijei staju u isti kadar. Proveri publiku na Philips-u i čitljivost pri 720p, 1080p i 4K na odgovarajućem izlazu. |

Fizički iOS, Android, kvalitativna provera na Philips-u i konačno
vizuelno prihvatanje upisuju se zasebno. Provere nativne ikonice i
splash-a iz etape B ostaju zasebne.

### Ponovljiva provera rasporeda i Private Role Peek-a

Koristi iste komande za pokretanje iz ove sekcije. Za preostalu
fizičku proveru privatnosti prati stavku 4.

1. U sobi sa šest igrača otkrij ulogu. Proveri da je opis odmah ispod
   karte i da dugme **Spreman sam / I am ready** ostaje vidljivo dok
   skroluješ dugačak opis, na oba jezika.
2. Izaberi metu tokom noći. Kratko dodirni malu kartu gore desno,
   zatim je zadrži dok se prikažu ilustracija, opis i uslov pobede.
   Proveri da portret popunjava široki okvir i da se ceo opis može
   pročitati bez skrolovanja dok držiš kartu.
   Pusti prst i proveri da se sadržaj odmah uklonio, a tajmer i meta
   ostali na mestu. Ponovi sa neposlatim glasom i prekidom dodira.
3. Dok držiš kartu, pređi u drugu fazu ili pošalji aplikaciju u
   pozadinu. Ponovi pri gubitku i povratku Wi-Fi veze. Karta je ponovo
   zatvorena. Proveri da posle transformacije prikazuje trenutnu ulogu,
   a nova partija ponovo počinje zajedničkom poleđinom.
4. Sa uparenim TV-om proveri da držanje ne menja TV sliku ili zvuk i
   ne proizvodi zvuk ili vibraciju na telefonu. Uz Reduce Motion
   proveri trenutni prikaz po prepoznavanju držanja. Uz VoiceOver ili
   TalkBack fokusiraj **Moja uloga / My role** i dvostrukim dodirom
   pokreni čitanje uloge. Za diskretno slušanje koristi slušalice.

U lobiju dugme **⋯** stoji gore desno, a tokom partije gore levo,
naspram privatne karte. Prikazuje zvuk, podešavanja i TV ikonicu
domaćina. Proveri da se sadržaj ne pomera
pri otvaranju i zatvaranju menija.
