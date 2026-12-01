# v0.5 etapa D — kreiranje sobe, pridruživanje i lobi

Korisnik je odobrio svih pet vizuelnih koncepata. Ovi ekrani koriste
Criminal Investigation komponente na postojećim produkcijskim rutama.
Konačno vizuelno odobrenje implementacije i fizičke provere su otvoreni.

## Produkcijski tok

- Domaćin kreira sobu unosom nadimka i podešava režim, kapacitet i pravila
  kroz **Podesi partiju** u lobiju. Obrazac za podešavanje sobe ostaje za
  vizuelnu doradu u etapi E.
- Pridruživanje koristi postojeći šestocifreni kod sa šest vizuelnih
  polja. Unos, lepljenje i pristupačnost koriste jedno polje.
- Lobi prikazuje javni roster. **U sobi** označava članstvo, jer postojeći
  javni odgovor ne sadrži status mrežne veze za svakog igrača. Dostupni
  statusi odlaska i eliminacije imaju poseban prikaz. Nove UI kontrole
  koriste postojeća domaćinska ovlašćenja.
- Kopiranje i deljenje prenose samo javni kod sobe i naziv igre.
- **Zvuk partije** koristi postojeće sobne komande za saglasnost, predlog,
  prihvatanje, odbijanje, otkazivanje, izbor TV-a i jezik naratora.
  Cinema miks koristi postojeću glavnu i četiri nezavisne jačine.
  Zajedničke kategorije mogu se utišati vrednošću 0%. Zasebni prekidači
  kategorija i reset dostupni su u **Ličnom zvuku**, uz postojeće čuvanje
  na uređaju. Oba prikaza koriste postojeći audio provider.
- **Cinema Party TV** koristi postojeće uparivanje i opoziv. Otvaranje
  panela ne menja audio uređaj. Opšta podešavanja koriste postojeće
  izbore jezika i vibracija, kao i potvrdu izlaska iz sobe.

## Automatizovana provera

Prošlo je 155 mobile, 635 backend i 15 TV testova. Prošli su TypeScript,
ESLint, Cinema build u Maven paketu, Expo export za iOS, Android i web
i `git diff --check`. HTTP provere pokrile su CUSTOM validaciju, start i
revanš, kao i saglasnost, promenu uređaja i audio dozvolu. Chrome test
samostalnog Cinema klijenta nad pakovanim JAR-om pokrio je uparivanje,
stvarnu CUSTOM partiju, TV audio, fallback, Controller Mode i revanš.

Chrome proba mobilnog klijenta nad lokalnim JAR-om pokrila je kreiranje,
pridruživanje uz validaciju koda, lobi domaćina i gosta, promenu
domaćina, pokretanje partije, prikaz za 4, 6, 12, 16 i 20 igrača,
kopiranje koda, SR/EN, audio panele i uključivanje i isključivanje
Cinema režima. Provera deljenog teksta koristila je testni Web Share
prijemnik. Web SecureStore ograničenje iz etape C i dalje važi.
Sistemsko deljenje, tastatura i čujni prenos zvuka između fizičkih
uređaja čekaju proveru na telefonima i televizoru.

## Fizička LAN provera

MacBook, telefoni i TV treba da budu na istoj lokalnoj mreži. U prvom
terminalu pokreni backend sa TV klijentom i eksperimentalnim TV zvukom.

```sh
cd ~/Documents/MAFIJA/tv
npm ci && npm run build
cd ~/Documents/MAFIJA/backend
./mvnw -Pcinema-tv clean package -DskipTests &&
  java -jar target/backend-0.0.1-SNAPSHOT.jar \
    --server.address=0.0.0.0 --server.port=18082 \
    --mafija.cinema.tv-audio-experimental=true
```

U drugom terminalu pokreni Expo i skeniraj Metro QR kod telefonom u
Expo Go. Na iOS-u možeš otvoriti QR i aplikacijom Kamera.

```sh
cd ~/Documents/MAFIJA/mobile
LAN_IP="$(ipconfig getifaddr en0)"
EXPO_PUBLIC_INVESTIGATION_PREVIEW=0 EXPO_PUBLIC_AUDIO_SCENES=1 \
  EXPO_PUBLIC_API_URL="http://${LAN_IP}:18082/api" \
  npx expo start --go --lan --port 18083 --clear
```

Kreiraj sobu. Sa jednim telefonom dodaj pet simuliranih igrača. Zameni
`123456` stvarnim kodom iz lobija. Za ukupan broj 4, 6, 12, 16 ili 20
koristi redom 3, 5, 11, 15 ili 19 botova. Za veće sobe prethodno povećaj
kapacitet kroz **Podesi partiju**.

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_players.py --room 123456 --bots 5 \
  --base-url http://127.0.0.1:18082/api/rooms
```

Za TV otvori Chrome na MacBook-u i uključi Screen Mirroring prema
Philips televizoru.

```sh
open -a "Google Chrome" http://127.0.0.1:18082/tv/
```

1. U lobiju uključi **Cinema Party TV**, generiši kod, unesi ga u Chrome
   i potvrdi uparivanje na telefonu. Otključaj zvuk korisničkim gestom
   u Chrome-u, pa izaberi TV u **Zvuku partije**.
2. Proveri kopiranje, izvorni sistemski meni deljenja i lepljenje koda.
   Na drugom telefonu se pridruži kao običan igrač. Promeni jezik i
   proveri da nema domaćinskih komandi, pa napusti sobu prvim telefonom
   i proveri da kontrole pređu na novog domaćina.
3. Proveri sačuvane lične jačine, vibracije i reset, kao i otvaranje i
   zatvaranje oba panela. Na manjem ekranu proveri tastaturu, skrolovanje
   do poslednjeg igrača, safe area i sistemsko dugme Back na Androidu.
4. Za čujni audio handoff sa dva podobna telefona obezbedi saglasnost,
   prenesi zvuk i proveri da samo jedan uređaj reprodukuje u trenutku.
   Prenesi zvuk na TV, zatvori tab i proveri povratak zvuka na podoban
   telefon. Simulirani igrači popunjavaju roster, dok su za čujni handoff
   između telefona potrebna dva fizička uređaja.
5. Pokreni partiju i proveri da su podešavanja sobe primenjena.
   Odvojen pregled početnog ekrana i povratak na njega uradi pre starta.
