# Audio pilot v0.4.0-alpha

Pilot koristi šest originalnih sintetičkih WAV datoteka iz
`mobile/assets/audio/pilot/`. Generisane su formulama sinusnih oscilatora
u Pythonu, kao mono 16-bitni PCM na 22.050 Hz. Ukupno zauzimaju 602.228 bajtova. Nema samplova trećih strana
ni glasova. `music-a/b` su različiti tonalni loopovi, `ambience` je
modulisani ambijentalni loop, `effect` je kratak opadajući ton,
a `sequence-a/b` su različiti nizovi tonova za test reda naracije.
Materijal je razvijen za ovaj projekat, bez licencnih obaveza trećih
strana. Testni katalog registruje stabilne ključeve u `pilotCatalog.ts`.

## Fizički iPhone

Mac i iPhone poveži na istu mrežu. U terminalu 1 pokreni poseban backend.

```sh
cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:run '-Dspring-boot.run.arguments=--server.port=18080 --server.address=0.0.0.0'
```

U terminalu 2 pokreni Metro sa eksplicitno uključenim pilotom.

```sh
cd ~/Documents/MAFIJA/mobile
EXPO_PUBLIC_AUDIO_PILOT=1 EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):18080/api" npx expo start --lan --port 8083 --clear
```

Učitaj QR kod u Expo Go za SDK 58 i otvori **Podešavanja → Razvojni audio pilot**. Za Wi-Fi
van interfejsa `en0` upiši stvarnu LAN IP adresu računara. Ako su
portovi zauzeti, izaberi slobodne i uskladi API adresu.

1. Pusti **Music A**, pa **Ambience** i **Effect**. Muzika i atmosfera
   rade zajedno, efekat se završava sam. Slušaj najmanje tri spoja svake petlje.
2. Pritisni **Play B**. Traži prelaz od oko 1,5 s bez naglog skoka.
   Pauziraj, nastavi muziku, pa proveri **Stop** u sekciji Music.
3. Ponovo pusti oba loopa i pritisni **Sequence**. Nizovi
   tonova treba da budu uzastopni. Za vreme tonova oba loopa imaju 30%
   svoje uobičajene jačine, pa se vraćaju na podešene vrednosti.
4. Menjaj jačinu i prekidače tokom reprodukcije. Ponovo pokreni aplikaciju
   i proveri učitane vrednosti. **Vrati početna audio podešavanja** treba da vrati
   40%, 35%, 70%, 100% i uključene vibracije. Testiraj **Test** u sekciji Vibrations sa oba
   stanja prekidača.
5. Pusti zvuk i pritisni **Stop all**, zatim ponovo pokreni
   loopove. Pritisni **Close** i proveri tišinu. U standardnoj
   aplikaciji sa isključenom promenljivom ulaz u pilot je skriven.
6. Tokom loopa i tokom reda naracije odvojeno zaključaj telefon,
   pošalji aplikaciju u pozadinu, prekini reprodukciju pozivom i
   odspoji Bluetooth ili slušalice. Zabeleži kad zvuk stvarno stane.
   Pri povratku stare stavke se ne ponavljaju. Ponovni start je ručan.
7. U istom LAN okruženju proveri da kreiranje, start, promena faze i
   revanš sami ne pokreću zvuk. Promena sesije ili gameId mora ugasiti
   eventualnu reprodukciju pilota.

## Status i ograničenja

- iOS i Android slušaju stanje aplikacije; web sluša i vidljivost
  dokumenta. U pozadini se otkazuju red, učitavanja i plejeri. Nativni
  status služi za prijavljene greške, reset audio servisa i uočljive
  prekide izlaza. Svaka promena rute ne daje pouzdan, isti signal na svim
  platformama. Automatsko vraćanje reda posle prekida izostaje.
- Browser može odbiti pokretanje posle asinhronog učitavanja i uz klik,
  zavisno od autoplay politike. Haptika zavisi od browsera i uređaja.
  Početni režim pilota poštuje iOS Silent Mode. Kontrola
  **Allow public audio in Silent Mode** predstavlja saglasnost samo za
  pilot i uključuje `playsInSilentMode` pri sledećem pokretanju zvuka.
  Promena kontrole zaustavlja aktivne i otkazuje učitavane plejere.
  Za privatni efekat isključi kontrolu i pritisni **Test** u sekciji
  Sound Effects. Kada je kontrola uključena, isti test je javni efekat.
- Expo Audio na iOS-u bira kategoriju jedne zajedničke `AVAudioSession`
  za aplikaciju. Sa postojećim adapterom privatni efekat ne može koristiti
  drugu politiku Silent Mode-a dok je istovremeno aktivan javni plejer.
  Politiku istovremenog javnog i privatnog zvuka razrešiti u narednoj etapi.
  [Expo Audio SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/audio/#audiosetaudiomodeasyncmode)
- Expo Go i eksportovani paket nisu isti runtime. Fizičkim testom
  potvrditi zaključavanje, pozive, Bluetooth i loopove. Gašenje pod
  suspendovanim JavaScript-om ostaje kriterijum etape sa audio pravom.
- Pilot koristi ručne komande i lokalne sintetičke izvore. Nativni
  server i postojeći tok partije ne učestvuju u aktiviranju zvuka.

## Ponovna provera Silent Mode-a

Korisnik je potvrdio uspešan manuelni prolaz Audio pilota i ponašanje Silent Mode-a na fizičkom iPhone-u. Koraci ispod služe za ponavljanje.

1. Uključi Silent Mode na iPhone-u. Sa isključenim **Allow public audio
   in Silent Mode**, pokreni **Play A** i **Sound Effects → Test**. Proveri
   da se ne čuju.
2. Uključi kontrolu, pa ponovo pritisni **Play A**. Proveri da se muzika
   sada čuje, a da zaključavanje i dalje prekida reprodukciju.
3. Isključi kontrolu dok muzika radi. Dijagnostika treba da pokaže da su
   plejeri i red ispražnjeni. Ponovi privatni efekat sa Silent Mode-om
   uključenim i isključenim.

## Ponovna provera čuvanja audio podešavanja

Na fizičkom iPhone-u potvrđeni su osnovna reprodukcija i ponašanje
Silent Mode-a. Jačina vibracija ostaje za etapu E. U standardnom toku
audio se ne pokreće dok se fazni događaji ne povežu sa sistemom.

Ispravka spaja svaku izmenu sa najnovijim zapisom centralnog audio sistema i preskače zastarele upise na čekanju. Korisnik je nakon ispravke potvrdio **6/6** dodatnih provera čuvanja na fizičkom iPhone-u. Koraci ispod služe za ponavljanje.

1. U pilotu brzo pomeraj dva klizača, isključi jednu kategoriju i
   vibracije. Zabeleži konačne procente i položaje prekidača.
2. Pritisni **Close**, ponovo otvori pilot i uporedi vrednosti. Ponovi
   posle pozadine, ulaska i izlaska iz sobe i promene partije.
3. Ugasi i ponovo otvori aplikaciju. Zatim pokreni Metro jednom bez
   `EXPO_PUBLIC_AUDIO_PILOT=1` i ponovo sa njim, uz istu instalaciju i
   isti Expo projekat. Očekuju se iste vrednosti.
4. Pritisni **Vrati početna audio podešavanja**, zatvori i ponovo otvori pilot. Očekuju se
   početne vrednosti 40%, 35%, 70% i 100%, sa uključenim kategorijama
   i vibracijama. Dijagnostika prikazuje grešku ako skladište ne može
   da se pročita ili upiše.

Sintetički snimci su testni materijal i nisu odobreni za finalnu igru.
Zameniće ih kvalitetni audio materijali. Fizički Android i provera
reprodukcije u browseru ostaju otvoreni.
