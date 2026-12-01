# Cinema Party TV — lokalna grupna partija

## Priprema MacBook-a

MacBook, telefoni i Philips treba da budu na istoj lokalnoj mreži.
Koristi mrežu na kojoj uređaji mogu međusobno da komuniciraju.
Priključi MacBook na napajanje i ostavi ga otvorenog. Na telefonima
pripremi Expo Go za verziju Expo SDK-a projekta.

Na MacBook-u otvori dva terminala. U prvom napravi TV paket, upakuj
backend i pokreni ga uz `caffeinate`, koji sprečava uspavljivanje
dok backend radi.

```sh
cd ~/Documents/MAFIJA/tv &&
  npm ci && npm run build &&
  cd ~/Documents/MAFIJA/backend &&
  ./mvnw -Pcinema-tv clean package -DskipTests &&
  caffeinate -di java -jar target/backend-0.0.1-SNAPSHOT.jar \
    --server.address=0.0.0.0 --server.port=18082 \
    --mafija.cinema.tv-audio-experimental=true
```

U drugom terminalu pokreni Expo na LAN-u. `npm ci` je potreban
pri prvoj instalaciji ili promeni zavisnosti.

```sh
cd ~/Documents/MAFIJA/mobile
npm ci
LAN_IP="$(ipconfig getifaddr en0)"
echo "$LAN_IP"
EXPO_PUBLIC_AUDIO_SCENES=1 \
  EXPO_PUBLIC_API_URL="http://${LAN_IP}:18082/api" \
  npx expo start --go --lan --port 18083
```

Ako je `LAN_IP` prazan, upiši IPv4 adresu aktivnog interfejsa iz
macOS mrežnih podešavanja pre pokretanja Expo-a. Ako macOS zatraži
dozvolu za dolazne lokalne veze, odobri je za ovaj test. Za osnovnu
mrežnu proveru otvori `http://LAN_IP:18082/tv/` iz browsera na nekom
telefonu, uz zamenu `LAN_IP` stvarnom adresom. Dovoljan je ekran za unos
koda. Taj telefon ostaje igrač u Expo Go i ne uparuje se kao TV.

## Pridruživanje i povezivanje Philips-a

1. Na iOS-u skeniraj **Expo QR iz terminala** kamerom i otvori projekat u
   Expo Go. Na Androidu koristi skener unutar Expo Go. Ako skener
   ne radi, unesi Expo adresu iz terminala u Expo Go.
2. Domaćin napravi sobu, odabere CLASSIC, EXTENDED ili CUSTOM i postavi
   kapacitet za 4–20 igrača. Ostali u aplikaciji biraju pridruživanje
   i unose **šestocifreni kod sobe**. Pre starta proverite roster.
3. Na MacBook-u, u Control Center-u uključi **Screen Mirroring** ka
   Philips The One. Proveri macOS audio izlaz i stišaj ga za prvu probu.
   U običnom Chrome prozoru otvori:

   ```sh
   open -a "Google Chrome" http://127.0.0.1:18082/tv/
   ```

4. Domaćin u **Cinema Party TV** aktivira režim i generiše TV kod.
   U Chrome unosi kod sobe i jednokratni TV kod, pa potvrđuje zahtev
   na telefonu. Drži TV tab vidljivim. Po potrebi uključi fullscreen.
5. Sačekaj da se prikaže **Otključaj TV zvuk**. Klikni, pa na telefonu u
   **Audio podešavanja sobe** izaberi **Prebaci zvuk na TV**. Za rezervni
   javni zvuk pripremi kompatibilan iPhone, daj saglasnost i uključi
   eksperimentalni javni audio na tom telefonu. Android može da
   učestvuje kao igrač, uz postojeću zaštitu za ulogu glavnog audio uređaja.

QR na TV-u generiše se lokalno i kodira `mobile://join-room?roomCode=…`.
Koristi ga samo na instaliranom MAFIJA buildu koji registruje tu šemu.
Fizičko skeniranje TV QR-a na drugim uređajima ostaje otvoreno.
Za večerašnji Expo Go pristup pouzdana kombinacija je **Expo QR iz
terminala + šestocifreni kod sa TV-a**. TV kod služi samo uparivanju.

## Kratka provera pre prve partije

- Učitaj aplikaciju na najmanje dva telefona i proveri da oba vide
  istu sobu. Ako imate Android, proveri njegov ulazak pre nego što
  popunite roster. Na TV-u proveri čitljivost koda i nadimaka.
- Proveri da se javni zvuk čuje samo na izabranom izlazu. Ako TV zvuk
  nije spreman, zadrži javni zvuk na spremnom iPhone-u.
- Posle starta proveri da TV odbrojava prvu noć, a telefon prikazuje
  svoju privatnu akciju. U prvoj prirodnoj pauzi proveri da je svima
  jasno gde se glasa i ko može da deaktivira Cinema Party.

## Rezervni postupci

- **Nestane TV prikaz ili Chrome izgubi vezu.** Igra i rokovi
  nastavljaju. Telefoni automatski vraćaju puni prikaz. Zvuk prelazi
  na podoban spreman telefon ako postoji. Po povratku otvori isti
  TV tab ili URL. Za TV zvuk ponovo otključaj kontekst ako je potrebno
  i neka host ponovo izabere TV.
- **Nestane samo Screen Mirroring.** Ako Chrome ostane povezan,
  domaćin može da izabere **Cinema Party TV → Deaktiviraj**, čime
  vraća puni mobilni prikaz. Za zadržavanje TV slike uz zvuk na telefonu
  izaberi spreman iPhone u sobnom audio panelu i proveri da je Philips
  utihnuo.
- **Igranje bez televizora.** Ostavi Cinema isključen ili ga deaktiviraj.
  Nastavi sa punim prikazom na telefonima i izaberi spreman iPhone za
  javni zvuk. Bez spremnog izlaza partija može da se igra u tišini.
- **Telefon ne vidi Expo ili backend.** Proveri LAN adresu, mrežu i
  firewall. Ne restartuj backend tokom partije jer su sobe u memoriji.

Po završetku zaustavi Expo i backend sa Ctrl+C. Partija je namenjena
kontrolisanoj LAN mreži. Portove 18082 i 18083 ne prosleđuj na internet.
