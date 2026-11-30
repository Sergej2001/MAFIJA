# Zvučni efekti i vibracije

Katalog [zvučnih događaja](../mobile/src/audio/effects.ts) mapira 31
čujni događaj na 25 efekata. Izvori, obrada i namena su u
[audio kreditima](../AUDIO_CREDITS.md). Odabir noćne mete, potvrda,
preskakanje i privatni rezultat nemaju zvuk ili vibraciju. Pravilo važi
za svih 19 uloga i generičke kontrole. Javni početak noći i upozorenje
u poslednje dve sekunde roka zavise samo od javne faze i sata.

Lokalne vibracije koriste Soft za klik, Light za izbor igrača i poslednje
tri sekunde glasanja, Medium za potvrdu i prelaz faze i Heavy za
otkrivanje uloge i javnu eliminaciju. Greška daje dva kratka Light
impulsa, a završetak dva Heavy impulsa. Android koristi odgovarajuće
sistemske obrasce tastature, segmenta, potvrde i dugog pritiska. U iOS
pilotu dugme Test koristi Medium, dok je klik namerno slab. Jačina
zavisi od uređaja i iOS podešavanja. Režim niske potrošnje, isključen
Taptic Engine i aktivna kamera ili diktiranje mogu sprečiti reprodukciju
haptike. Browser zavisi od podrške uređaja i dozvole preglednika.
[Expo Haptics](https://docs.expo.dev/versions/v58.0.0/sdk/haptics/)

## Jedan iPhone i Role Testing

Pokreni sledeće komande u odvojenim terminalima. Mac i telefon treba
da budu na istoj Wi-Fi mreži.

```sh
cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:test-run -Dspring-boot.run.main-class=com.mafija.roletesting.RoleTestingApplication
```

```sh
cd ~/Documents/MAFIJA/mobile
EXPO_PUBLIC_AUDIO_SCENES=1 EXPO_PUBLIC_AUDIO_PILOT=1 \
  EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8082/api" \
  npx expo start --lan --port 8083 --clear
```

U Expo Go kreiraj CUSTOM sobu kao `Tester`, sa šest mesta i jednim
mafijašem. Detektiv je REQUIRED, ostali specijalisti OFF. Podesi
15/60/15 s, uključi otkrivanje uloga i isključi oba preskakanja.
Na telefonu daj saglasnost za javni zvuk u kontroli glavnog audio
uređaja i uključi eksperimentalnu reprodukciju. U trećem terminalu
zameni `123456` kodom sobe.

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_role_testing.py --room 123456 --config scripts/manual_test_scenarios/custom-detective-short.json
```

1. Pre pokretanja partije proveri klik, meni, neispravan unos pri kreiranju
   sobe i otvaranje drvenih vrata. Posle dolaska botova proveri javno zvonce.
2. Pokreni partiju. Proveri javno deljenje karata i lokalno otkrivanje
   uloge. Za lokalni zvuk proveri i prolaz van uloge glavnog uređaja,
   zbog zajedničke iOS audio sesije.
3. Kao Detektiv odaberi pa promeni metu. Sačekaj jutro i pročitaj
   privatni nalaz. Nijedan od ovih koraka ne sme proizvesti ciljanu
   vibraciju ili zvuk. Odvojeno proveri javno zvono i upozorenje noći.
4. Proveri jutarnji prelaz, diskusiju, izbor igrača i potvrdu glasa.
   U jednom glasanju sačekaj poslednje tri sekunde. U drugom glasaj
   ranije i proveri da tajmer ne ostavi zaostale impulse.
5. Proveri kraj igre, revanš i odsustvo starih efekata nakon povratka
   mreže i ponovnog ulaska. Posebno ponovi uz Silent Mode. Javni zvuk
   proveri nakon saglasnosti, a lokalni na uređaju koji nije glavni.
6. Van sobe isključi samo zvučne efekte i ponovi interakciju. Muzika i
   dozvoljene vibracije treba da ostanu. Zatim uključi efekte i isključi
   samo vibracije. Ponovo otvori aplikaciju i proveri sačuvano stanje.
   Uporedi slabi klik sa Medium probom u pilotu.

## Prenos javnih efekata između dva iPhone-a

Koristi istu Metro komandu i dve zasebne sesije. Uređaj A kreira običnu
sobu i daje saglasnost, a B se pridružuje. Ako koristiš postojeći
interaktivni simulator, podesi kapacitet na najmanje pet i dodaj tri bota
nakon što se B pridruži.

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_players.py --room 123456 --bots 3 --base-url http://127.0.0.1:8082/api/rooms
```

1. U lobiju na oba telefona uključi eksperimentalnu reprodukciju.
   Kao A predloži B i kao B prihvati. A mora prestati pre reprodukcije
   na B. Stari efekti se ne ponavljaju.
2. Ponovi prenos pred početak noći ili glasanja. Ako prelaz padne
   između dozvola, njegovo naknadno reprodukovanje nije očekivano.
   Nakon prenosa sledeći prelaz treba da se čuje samo na novom uređaju.
3. U odvojenim pokušajima zaključaj aktivni uređaj, isključi mu mrežu
   ili povuci saglasnost. Proveri stop javnog zvuka, nastavak igre,
   nastavak važeće muzičke scene kod novog vlasnika i odsustvo starih
   efekata pri povratku. Ponovi tokom duge noćne petlje i preko revanša.
4. Ako proveravaš preklapanje snimkom, koristi po jedan kanal po uređaju.
   Zabeleži redosled zaustavljanja i početka, kao i fazu provere.

Svih 19 manuelnih provera na fizičkom iPhone-u je prošlo, uključujući
privatnost tajnih noćnih akcija, nezavisno isključivanje efekata i
vibracija i zadovoljavajuću jačinu vibracija. Fizički prenos između dva
uređaja, duge audio petlje, svih šest pojedinačnih završnica, Android i
browser ostaju otvoreni za završno testiranje v0.4. Javna reprodukcija
zadržava postojeću razvojnu iOS zaštitu.
[Potvrđeni rezultati](../MANUAL_TEST_PLAN.md)
