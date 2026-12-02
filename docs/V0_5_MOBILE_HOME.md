# v0.5 — Mobilni početni ekran, etapa C

Početni ekran i globalna podešavanja koriste Investigation komponente.
Privremeni monogram M i stalni naziv MAFIJA prate koncept Headquarters
i Confidential Archive. Oznaka verzije se čita iz Expo konfiguracije
(`app.json`), bez dodatnog statusa izdanja.

Dugmad koriste postojeće `/create-room`, `/join-room` i `/settings`
rute. Cinema Party TV je opisan kao opcija lokalne sobe koju domaćin
aktivira u lobiju. Ulazi za pravila i dosijee ostaju otvoreni za
etapu I. Postojeća ruta za pravila ima samo poruku „Uskoro dostupno“,
a zasebna ruta za dosijee još ne postoji.

Podešavanja ponovo koriste odobrene kontrole jezika i ličnog zvuka.
Izbor jezika je trajna globalna preferenca kroz postojeći AsyncStorage.
Promena jezika tokom učitavanja ima prednost nad sačuvanim izborom.
Klizači, prekidači kategorija, vibracije i reset koriste postojeći
audio provider i postojeće skladište. Kontrole konkretne sobe su
dostupne kroz njen postojeći tok.

## Fizički pregled u Expo Go

Pokreni standardni backend iz direktorijuma `backend`:

```sh
./mvnw spring-boot:run
```

U drugom terminalu:

```sh
cd ~/Documents/MAFIJA/mobile
LAN_IP="$(ipconfig getifaddr en0)"
EXPO_PUBLIC_INVESTIGATION_PREVIEW=0 EXPO_PUBLIC_API_URL="http://${LAN_IP}:8080/api" \
  npx expo start --go --lan --clear
```

Ako je `LAN_IP` prazan, koristi IPv4 adresu aktivnog mrežnog interfejsa.
Skeniraj QR na telefonu na istoj mreži. Proveri početni ekran,
ulazak u obrasce za kreiranje i pridruživanje i povratak. Otvori
podešavanja, promeni jezik i jednu ličnu audio vrednost, zatvori i
ponovo otvori aplikaciju. Oba izbora treba da ostanu sačuvana.

Korisnik je nakon fizičkog pregleda odobrio svih **8/8 stavki etape C**.
Potvrda obuhvata izgled početnog ekrana, navigaciju, globalna
podešavanja, promenu jezika, lični zvuk, vibracije i trajno čuvanje
podešavanja. Ostale fizičke provere ostaju otvorene. Etapa D ima zaseban [plan fizičke provere](V0_5_MOBILE_LOBBY.md).

## Automatizovana provera

Prošla su 152 mobile testa, TypeScript, ESLint, Expo export za iOS,
Android i web i `git diff --check`. U produkcijskim bundle-ovima
nema demonstracionog sadržaja čak ni pri uključenoj preview zastavici.

Chrome proba sa isključenim previewom obuhvatila je stvarne rute
početnog ekrana, kreiranja, pridruživanja i podešavanja, povratak,
SR/EN, čuvanje jezika, muzike i vibracija kroz ponovno učitavanje i
prikaz na širinama 320, 390 i 768 px. Chrome pokazuje postojeću poruku
o nedostupnom skladištu sesije jer Expo SecureStore nije dostupan na
webu. Ova proba ne potvrđuje ulazak u fizičku LAN partiju.

## Etapa I — obavezno pre javnog izdanja

- Kompletan vodič **Kako se igra / How to Play**.
- Detaljan pregled svih 19 uloga, njihovih sposobnosti i uslova pobede.
- Pravila svih režima — CLASSIC, EXTENDED i CUSTOM.
- Dve funkcionalne kartice na početnom ekranu — **Dosijei uloga** i
  **Kako se igra**.
- Kompletna podrška za srpski i engleski u vodiču, pravilima, dosijeima
  i karticama.

Implementacija i otvorene provere navedene su u [dokumentaciji etape I](V0_5_MOBILE_HELP.md).
