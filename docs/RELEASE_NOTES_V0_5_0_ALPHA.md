# MAFIJA v0.5.0-alpha — Criminal Investigation

Lokalni LAN kandidat za 4–20 igrača. MacBook pokreće server, svaki igrač koristi
telefon na istoj mreži, a domaćin može da upari Cinema Party TV u Chrome-u.

## Promene od v0.4.1

| Etapa | Isporuka i potvrda |
| --- | --- |
| A | Criminal Investigation tema za svih osam javnih TV ekrana. Korisnik je vizuelno odobrio ekrane i završne dorade. |
| B | Zajednički mobilni dizajn sistem, kontrole jezika, ikonice i demonstracioni paneli. Korisnik je vizuelno odobrio dizajn. |
| C | Produkcijski početni ekran, navigacija i trajna globalna podešavanja. Korisnik je na fizičkom uređaju potvrdio 8/8 provera. |
| D | Tematsko kreiranje i pridruživanje sobi, lobi, CUSTOM i kontrole sobe. Korisnik je odobrio vizuelne koncepte i pregledao objedinjene etape D–H. |
| E–H | Privatni dosije, noćne akcije, jutarnji i dnevni tok, glasanje, rezultati i završnica. Tematski dijalozi i završni dosijei na telefonu i TV-u. |
| I | Dvojezični vodič sa 13 poglavlja, 19 dosijea i četiri filtera. Korisnik je potvrdio 11/11 stavki završnog vizuelnog pregleda, uključujući završne dosijee, dijaloge i SR/EN. Prethodni tehnički prolaz imao je 161 mobilni i 654 backend testa. |
| J | Završena automatizovana regresija i pripremljen LAN kandidat. Fizičke provere navedene ispod ostaju otvorene. |

Posle serverskog `GAME_OVER` završni dosije prikazuje autoritativnu ulogu
i status svakog evidentiranog učesnika, uključujući igrače koji su otišli.
U aktivnoj partiji javne objave eliminacija i dalje prate pravila sobe.
Revanš uklanja dosijee prethodne partije. CLASSIC, EXTENDED i CUSTOM zadržavaju
postojeća pravila. Redizajn zadržava audio materijale, tekstove naratora,
postojeće dozvole za javni zvuk i ponašanje prenosa zvuka.

## Lokalno pokretanje

Potrebni su Node.js, Java 21, Google Chrome i Expo Go na telefonima. Uređaji
moraju biti na istoj mreži bez izolacije klijenata.

**Terminal 1 — TV build i produkcijski backend**

```sh
cd ~/Documents/MAFIJA/tv
npm ci
npm run build
cd ../backend
./mvnw clean package -Pcinema-tv -DskipTests
caffeinate -di java -jar target/backend-0.0.1-SNAPSHOT.jar \
  --server.address=0.0.0.0 --server.port=18082 \
  --mafija.cinema.tv-audio-experimental=true
```

**Terminal 2 — produkcijski mobilni prikaz kroz Expo Go**

```sh
cd ~/Documents/MAFIJA/mobile
npm ci
LAN_IP="$(ipconfig getifaddr en0)"
EXPO_PUBLIC_API_URL="http://${LAN_IP}:18082/api" \
EXPO_PUBLIC_AUDIO_SCENES=1 EXPO_PUBLIC_INVESTIGATION_PREVIEW=0 \
  npx expo start --go --lan --port 18083 --clear
```

Ako je `LAN_IP` prazan, unesi IPv4 adresu aktivnog mrežnog interfejsa.
Svaki telefon prvo otvara Expo projekat sa Metro QR koda. Igrači zatim
ulaze u istu sobu pomoću šestocifrenog koda. QR na TV-u sadrži lokalnu vezu za pridruživanje. Fizičko otvaranje te
veze ostaje za proveru. U Expo Go koristi Metro QR i običan kod sobe. Kod za uparivanje TV-a daje domaćin iz Cinema
panela i unosi ga samo u Chrome.

**Terminal 3 — TV i, po potrebi, simulirani igrači**

```sh
open -a "Google Chrome" http://127.0.0.1:18082/tv/

cd ~/Documents/MAFIJA
ROOM=123456
python3 backend/scripts/simulate_players.py --room "$ROOM" --bots 5 \
  --base-url http://127.0.0.1:18082/api/rooms
```

Zameni `ROOM` stvarnim kodom sobe. Za partiju sa ljudima preskoči simulator.
Za TV uključi Screen Mirroring na MacBook-u, upari browser i otključaj TV
zvuk korisničkim gestom. Domaćin zatim bira TV kao glavni audio uređaj. Ako
veza pukne, telefoni nastavljaju partiju u punom prikazu. Zvuk preuzima
podoban spreman telefon. Posle povratka TV prikaza domaćin ponovo bira TV
za zvuk. Uputstvo za detaljno podešavanje sadrži [Cinema LAN vodič](CINEMA_PARTY_LAN_GUIDE.md).

## Tehnički rezultati etape J

| Kolekcija | Izvršeni | Uspešni | Neuspešni | Preskočeni |
| --- | ---: | ---: | ---: | ---: |
| Maven backend | 654 | 654 | 0 | 0 |
| Mobile | 161 | 161 | 0 | 0 |
| TV | 15 | 15 | 0 | 0 |
| Python backend | 11 | 11 | 0 | 0 |
| Python mobile | 10 | 10 | 0 | 0 |
| **Ukupno** | **851** | **851** | **0** | **0** |

TypeScript, ESLint, TV build, Expo export za iOS, Android i web i
`git diff --check` prošli su. JAR ima 199 TV audio resursa. Chrome
audio provera uporedila ih je bajt po bajt sa mobilnim izvorima.
Produkcijski JAR isključuje razvojne role-testing klase, TV preview i audio pilot.

Standardna produkcijska HTTP matrica završila je 12/12 CLASSIC i EXTENDED
partija. Uspešne su i tri CUSTOM provere, provera odlaska i prisustva i
provera sobnog audija, ukupno 17/17 produkcijskih HTTP scenarija.
Razvojna matrica prošla je 51/51 scenarija uloga i 4/4 CUSTOM scenarija.
Završni zbir je 72/72 HTTP scenarija. Pokriveni su rokovi, ponovljena glasanja,
transformacije, svih šest završnih ishoda, izolacija sesija, privatnost
svih 19 uloga i čišćenje završnih podataka pri revanšu.

Chrome je završio stvarne CLASSIC, EXTENDED i CUSTOM Cinema partije.
Provereni su uparivanje i opoziv, zajednički audio lease, dva jezika
naratora, jačine i ducking, fallback pri skrivenom tabu i prekidu
veze, Controller Mode i povratak punog mobilnog prikaza. TV raspored
je prošao 240 kombinacija faza, rezolucija, veličina rostera i jezika,
kao i 30 kombinacija javnih događaja i ishoda. Testovi rasporeda
koristili su 720p, 1080p i 4K i grupe od 4, 6, 12, 16 i 20 igrača.

Produkcijski mobilni Chrome prikazi pokrili su oba jezika, početne
rute, kreiranje i pridruživanje sobi, CUSTOM podešavanja, audio panele,
tok partije, svih 13 poglavlja, 19 dosijea i četiri filtera. U stvarnoj
partiji pomoć nije promenila neposlati izbor mete ili glasa, serverske
rokove ni audio kontekst. Završni dosijei provereni su na mobilnom i TV
prikazu sa 6 i 20 igrača, uključujući odlazak, reconnect i revanš.

Razvojni HTTP test za Dželata koristio je zastarelu listu polja završnog
odgovora. Provera sada zahteva i `finalTeam` i `finalStatus`, odbija
privatna polja i proverava da tokom aktivne igre ili revanša završni
odgovor nije dostupan. Nije menjan produkcijski odgovor. Tri dodatna
prolaza po 51 mobilnog audio testa prošla su. Ranija vremenska
osetljivost audio testa nije ponovljena. Jedno pokretanje paralelnog
Chrome previewa nije otvorilo DevTools port. Samostalni prolaz je uspeo.

## Ponovljive automatizovane provere

Iz korena projekta:

```sh
(cd tv && npm run build && node --test tests/*.test.mjs)
(cd backend && ./mvnw clean package -Pcinema-tv)
(cd mobile && node --test tests/*.test.mjs && npx tsc --noEmit && npx eslint src --max-warnings 0)
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s backend/scripts/tests
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=mobile/scripts python3 -m unittest discover -s mobile/scripts/tests
(cd mobile && CI=1 EXPO_PUBLIC_API_URL=https://example.invalid/api \
  npx expo export --platform all --output-dir "$(mktemp -d /tmp/mafija-v05-export.XXXXXX)")
git diff --check
```

Uz pokrenut produkcijski JAR na portu 18082:

```sh
for scenario in suite custom custom-phases departures; do
  python3 backend/scripts/simulate_full_game.py --"$scenario" --seed 20261127 \
    --base-url http://127.0.0.1:18082/api || break
done
python3 backend/scripts/verify_room_audio.py --base-url http://127.0.0.1:18082/api
```

Zaseban razvojni backend za kontrolisane uloge sluša na portu 8082.
Pokreni ga iz `backend`, pa iz drugog terminala u korenu projekta
pokreni obe matrice:

```sh
./mvnw spring-boot:test-run -Dspring-boot.run.main-class=com.mafija.roletesting.RoleTestingApplication \
  -Dspring-boot.run.jvmArguments=-Dmafija.role-testing.address=127.0.0.1
```

```sh
python3 backend/scripts/verify_role_testing.py
python3 backend/scripts/verify_role_testing.py --custom
```

TV Chrome provere koriste [komande za raspored](V0_5_CINEMA_INVESTIGATION.md#ponovljivi-chrome-test)
i [Cinema LAN regresiju](CINEMA_PARTY_LAN_GUIDE.md). Za stvarnu partiju
sa TV zvukom koristi zaseban Chrome DevTools profil i pokreni:

```sh
CINEMA_ORIGIN=http://127.0.0.1:18082 CINEMA_CHROME_DEBUG=http://127.0.0.1:18606 \
  CINEMA_GAME_AUDIO=1 node tv/scripts/smoke-pairing.mjs
```

Postavi `CINEMA_AUDIO_LOSS=network` za mrežni prekid ili koristi
`CINEMA_STANDARD_ONLY=1` bez `CINEMA_GAME_AUDIO` za CLASSIC i EXTENDED.
Za svaki prolaz pokreni svež Chrome profil.

## Otvorene fizičke provere

1. **iOS i Android na stvarnim telefonima.** U jednoj zajedničkoj LAN
   partiji proveriti pridruživanje sa oba sistema, raspored pri unosu koda na malom ekranu, safe area, veći sistemski font, VoiceOver/TalkBack i sistemski
   povratak iz panela pomoći. Na jednom telefonu zadržati neposlatu metu
   ili glas dok je pomoć otvorena, pa proveriti privatni rezultat i revanš.
2. **Chrome na MacBook-u i Philips preko Screen Mirroringa.** Proveriti
   čitljivost tajmera i završnih dosijea sa kauča. Tokom muzike ili naracije
   prebaciti zvuk na TV, prekinuti mirroring ili vezu TV klijenta i proveriti
   čujnu tišinu starog izlaza, fallback, povratak punog prikaza telefona i
   izostanak ponovljene najave. Proveriti da nema javnog signala privatne
   akcije. Potvrditi zvuk obične lokalne igre kad je Cinema isključen.
3. **Stvarna grupa.** Završiti jednu celu partiju i pokrenuti revanš sa
   novim `gameId`. Proveriti da je prethodni završni pregled nestao i da
   barem jedan telefon može da se vrati posle kratkog prekida Wi-Fi veze.

Ranije vizuelno odobrene prikaze dovoljno je proveriti u navedenim
fizičkim uslovima. Rezultati sintetisane browser regresije ostaju
odvojeni od potvrda na uređajima.

## Poznata ograničenja

- Server čuva partije u memoriji. Restart briše aktivne sobe. HTTP je
  predviđen za kontrolisani LAN.
- SecureStore za produkcijsku mobilnu sesiju nije dostupan u web buildu.
  Chrome mobilni prikaz služi proveri interfejsa i LAN tokova. Posebni TV
  web klijent koristi sopstvenu autorizaciju.
- Javna reprodukcija zavisi od audio dozvole, spremnosti uređaja i
  podržane rute. Eksperimentalni Chrome TV izlaz traži korisnički gest
  i uključenu serversku zastavicu. Preostale platforme i fizičke rute
  zadržavaju postojeću zaštitu i rokove provere.
- Oznaka na početnom ekranu i dalje čita Expo metapodatak `1.0.0`. Verzija
  `v0.5.0-alpha` označava projektni kandidat.
- Konačne ilustracije, logo i kompleksne animacije planirane su za v0.6.
  Direktna Google Cast integracija ostaje planirana za kasniju verziju.
