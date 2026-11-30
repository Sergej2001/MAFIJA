# Etapa F1 — lokalno generisanje naracije

ElevenLabs dokumentuje `eleven_v4` za Create speech i podržava
srpski (`sr`) i engleski (`en`). Za isti glas u oba jezika šaljemo
`stability: 0.50` i `similarity_boost: 0.75` u konkretnom zahtevu.
Eleven v4 podržava i Clone Strength za odgovarajuće profesionalne klonove.
Style i Speed nisu dostupni za v4.
[ElevenLabs TTS vodič](https://elevenlabs.io/docs/eleven-creative/playground/text-to-speech)
· [Modeli i jezici](https://elevenlabs.io/docs/overview/models)

Create speech na podrazumevanom formatu `mp3_44100_128` odgovara Starter
planu. API dokumentuje i druge MP3 varijante, PCM, WAV i telefonske
formate. MP3 od 192 kb/s traži Creator ili viši plan, a PCM i WAV
na 44,1 kHz traže Pro ili viši plan.
[Create speech](https://elevenlabs.io/docs/api-reference/text-to-speech/convert)

Procena za v4 je jedan kredit po znaku ulaznog teksta, sa razmacima i
interpunkcijom. Dve pilot rečenice imaju 43 i 55 znakova. Pre generisanja
skripta proverava model, jezike, cenu iz metapodataka i preostalu kvotu
na nalogu. Lokalni budžet važi za izabrane preostale snimke u tom
pokretanju. Ako drugi korisnik ili proces istovremeno troši kredite,
stanje naloga može se promeniti posle provere. Svaka greška zaustavlja
seriju. Ako v4 nije dostupan za konkretan nalog ili ključ, proveri
ovlašćenja ključa i dostupnost v4 kod ElevenLabs podrške.
[Obračun](https://elevenlabs.io/docs/overview/intro/)
· [Modeli naloga](https://elevenlabs.io/docs/api-reference/models/list)
· [Kvota naloga](https://elevenlabs.io/docs/api-reference/user/subscription/get)

## Pokretanje iz korena repozitorijuma

Dry-run je podrazumevan i radi bez ključa.

```sh
python3 mobile/scripts/generate_narration.py --dry-run --catalog mobile/scripts/narration_pilot_catalog.json --event pilot --max-credits 98
```

Tek posle odobrenja probnog generisanja u lokalnom zsh terminalu izvrši:

```zsh
read -rs 'ELEVENLABS_API_KEY?ElevenLabs API ključ: '
printf '\n'
export ELEVENLABS_API_KEY
python3 mobile/scripts/generate_narration.py --generate --catalog mobile/scripts/narration_pilot_catalog.json --event pilot --max-credits 98
unset ELEVENLABS_API_KEY
```

Ključ se čita isključivo iz okruženja. Za pojedinačan snimak dodaj
`--language sr` ili `--language en`. Za izbor grupe koristi
`--category`, a za varijantu `--variant`. Bez filtera skripta bira sve
zapise u katalogu, uz isti budžet i provere.

Originali se čuvaju u `~/MAFIJA-narration-originals` ili direktorijumu
zadatim kroz `--output-dir` van radnog stabla. Katalog čuva planirani
status po jeziku. Stvarni status je u `generation-status.json` pored
originala. Uspešni snimci se preskaču pri ponovnom pokretanju. Ako zahtev
ostane nedovršen ili neuspešan, prvo proveri prethodnu naplatu u
ElevenLabs nalogu. Zatim za namerno ponavljanje dodaj
`--retry-unfinished` i suzi filtere na taj snimak. Očekivano trajanje je
metapodatak za kasniji pregled materijala. F1 čuva sirovi odgovor servisa,
a obrada i pakovanje produkcijskog audija slede u narednoj etapi.

```sh
PYTHONPATH=mobile/scripts python3 -m unittest discover -s mobile/scripts/tests -v
```

## Produkcijski katalog F2/F3

Podrazumevani katalog sadrži svih 80 parova iz
`MAFIJA_narration_scenario.json`. Pilot ima zaseban katalog, a njegova
dva postojeća originala i lokalna evidencija ostaju odvojeni.
Prioriteti iz izvora preneti su kao 50 za normal i 100 za high.
Predložena maksimalna trajanja preneta su bez promene i čekaju proveru
posle preslušavanja.

Pri pregledu scenarija važe sledeći javni okidači:

| Najava | Uslov u igri |
| --- | --- |
| Pokretanje partije i otkrivanje karata | ROLE_REVEAL. Odabir ili redosled najava ne sme prouzrokovati preklapanje. Tekst o ulozi je isti za svaku dodelu. |
| Diskusija i dnevno glasanje | Ulazak u DISCUSSION odnosno VOTING, uključujući prevremeni prelaz nakon većine glasova za završetak diskusije. |
| Revanš | Povratak u WAITING iz završene partije nakon odobrenog revanša, uz odvojen prelaz na novi start. |
| NIGHT i DARK | Javni početak logičke faze NIGHT. Dodatna mafijaška glasanja ne pokreću novi početak noći. |
| Jutro | DAY_RESULTS. Broj eliminacija i broj oživljavanja proveravaju se odvojeno. Najave „niko nije eliminisan”, jedne eliminacije i više eliminacija koriste odgovarajući broj. |
| Javna eliminacija | Objavljena eliminacija u jutarnjem rezultatu ili ishod dnevnog glasanja ELIMINATED. Dobrovoljni odlazak je zaseban događaj. |
| Nerešeno glasanje | VOTE_RESULTS sa ishodom TIE. |
| Glasanje bez eliminacije | VOTE_RESULTS sa ishodom SKIPPED ili NO_VOTES. Tekst o preskakanju ili odsustvu glasova zahteva odgovarajući konkretan ishod. |
| Kraj partije | GAME_OVER sa objavljenim ishodom MAFIA, TOWN, JESTER, SERIAL_KILLER, EXECUTIONER ili DRAW. DRAW pripada završnici partije. |

Buduća reprodukcija treba da upari najavu sa novim javnim prelazom,
preskoči stare najave pri reconnectu ili prenosu audio uređaja i prepusti
rokove serveru. Ako se jutarnji uvod, rezultat i oživljavanje najavljuju
zajedno, koriste se redom bez preklapanja, uz nezavisnu proveru broja
eliminisanih i oživljenih.

Najave ostaju na javnim informacijama. Dodeljene uloge, mete, privatni
nalazi i izvršavanje tajnih sposobnosti ne ulaze u tekst. Javna objava
pobednika može imenovati pobednički tim ili ulogu iz objavljenog ishoda.

### Evidencija korekcija

Svih 80 stavki je preneto. Preostali tekstovi su preneti doslovno.

| ID iz scenarija | Jezici | Razlog izmene |
| --- | --- | --- |
| ROLE_05 | SR i EN | Jasno upućuje igrača da pogleda svoju kartu i zadrži ulogu za sebe. |
| NIGHT_07 | SR | Usklađeno sa engleskim tekstom koji govori o mogućnosti, bez tvrdnje da će se sve promeniti. |
| SAFE_02, SAFE_04 | SR i EN | Najava se odnosi na ovu noć i nove žrtve. Ranije eliminisani i dobrovoljni odlasci ne utiču na tvrdnju. |
| DEATH_04 | SR i EN | Izbačena pretpostavka da je prethodno bilo žrtava. |
| DEATH_05 | SR i EN | Opisuje gubitak tokom noći bez tvrdnje da je eliminacija trajna. |
| RESULT_02, NO_ELIM_02 | SR i EN | Izričito govori o eliminaciji glasanjem i izbegava formulaciju o dobrovoljnom odlasku. |
| WIN_JESTER_02 | SR | Uklonjena prisvojna zamenica koja pretpostavlja rod igrača. Engleski izvor je već neutralan. |
| WIN_EXEC_02 | SR i EN | Pobednika identifikuje odobrenom javnom ulogom bez pretpostavke o rodu igrača. |

### Produkcijski dry-run i generisanje

Konačan broj znakova je 2.960 SR i 3.318 EN. Procena za 160 snimaka
je 6.278 kredita, odnosno 45 više od obračuna za izvorni tekst.

```sh
python3 mobile/scripts/generate_narration.py --dry-run \
  --output-dir "$HOME/MAFIJA-narration-production-originals" \
  --max-credits 6278
```

Posle odobrenja, u lokalnom terminalu sa postavljenim ključem:

```sh
python3 mobile/scripts/generate_narration.py --generate \
  --output-dir "$HOME/MAFIJA-narration-production-originals" \
  --max-credits 6278
```

## Obrada produkcijskih originala

Na macOS-u sa instaliranim NumPy i SoundFile:

```sh
python3 mobile/scripts/prepare_narration.py "$HOME/MAFIJA-narration-production-originals"
```

Alat proverava svih 160 naziva i lokalnu evidenciju generisanja, dekodira
MP3, obrađuje glas, izvozi AAC i ponovo dekodira rezultat. Produkcijski
paket sadrži samo M4A snimke. [Dnevnik merenja](../mobile/scripts/narration_processing_report.json)

## Manuelna provera javnog naratora u igri

Pokreni razvojni backend i Expo u dva terminala. Mac i iPhone treba da
budu na istoj Wi-Fi mreži.

```sh
cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:test-run -Dspring-boot.run.main-class=com.mafija.roletesting.RoleTestingApplication
```

```sh
cd ~/Documents/MAFIJA/mobile
EXPO_PUBLIC_AUDIO_SCENES=1 EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8082/api" \
  npx expo start --lan --port 8083 --clear
```

### Jedan iPhone i Role Testing

1. U lokalnim podešavanjima uključi naratora, muziku, ambijent i efekte.
   Kao `Tester` kreiraj CUSTOM sobu za šest igrača sa jednim mafijašem,
   obaveznim Detektivom, ostalim specijalistima OFF, rokovima 15/60/15 s,
   otkrivanjem uloga i oba preskakanja isključena. U kontroli **Glavni audio
   uređaj** daj saglasnost i uključi eksperimentalnu reprodukciju.
2. Zameni kod stvarnim kodom sobe i pokreni botove, pa startuj na telefonu.

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_role_testing.py --room 123456 \
  --config scripts/manual_test_scenarios/custom-detective-short.json
```

3. Čuj početak, otkrivanje karata, početak noći i jutra. Promeni metu kao
   Detektiv i proveri da izbor i privatni nalaz ne pokreću govor. Proveri
   da izgovoreni javni ishod odgovara ekranu. Oslušni opadanje nivoa
   muzike i ambijenta tokom govora i postupni povratak.
4. U glasanju od 15 s glasaj ranije, pa ponovi uz istek roka. Potvrdi da
   brz prelaz odbacuje zastarelu najavu i da se vreme faze ne produžava.
   Ponovi sa ugašenom kategorijom naratora, zatim sa različitim jačinama.
5. Proveri završnicu sa odgovarajućom temom, revanš i početak sledeće
   partije. Za kontrolisane posebne ishode koristi postojeće
   [Role Testing scenarije](../MANUAL_TEST_PLAN.md).

### Dva fizička iPhone-a

Neka A kreira sobu za najmanje pet igrača, a B se pridruži. Učitaj isti
Expo QR na oba uređaja. Potom popuni sobu botovima:

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_players.py --room 123456 --bots 3 --base-url http://127.0.0.1:8082/api/rooms
```

1. Kao A ostavi interfejs na srpskom i odaberi engleskog javnog naratora
   u panelu sobe. Proveri englesku najavu na aktivnom uređaju A.
2. Na A promeni jezik tokom rečenice. Rečenica treba da se završi na
   prethodnom jeziku. Sledeća najava koristi novi jezik. Na B proveri
   da samo domaćin ima kontrole za promenu jezika.
3. Dok A govori, zahtevaj prenos na B i prihvati na B. A treba da
   prekine reprodukciju uz predaju dozvole. B čeka sledeći javni
   prelaz. Proveri zvuk i vraćanje nivoa muzike i ambijenta.
4. Ponovi uz zaključavanje, gubitak mreže i pozadinu aktivnog uređaja.
   Sa saglasnošću proveri javni govor i u Silent Mode-u. Zabeleži da li
   povratak ponavlja već započetu rečenicu.

## Narration Review posle manuelnog testa etape F

Na fizičkom iPhone-u prošlo je 25 od 27 provera. Otvorene su prirodnost
srpskog izgovora i korisnički prijavljena završna najava koja je zvučala
kao da je grad pobedio Damu.

### Lokalni pregled svih 160 snimaka

Iz korena repozitorijuma pokreni server, pa u browseru otvori
`http://127.0.0.1:8765`. Server izlaže samo katalog i dozvoljene audio
fajlove, na lokalnoj adresi MacBook-a.

```sh
cd ~/Documents/MAFIJA
python3 mobile/scripts/narration_review_server.py
```

1. Podrazumevani filter je **Srpski**. Završnice su na vrhu, sa gradskim
   pobedama prve. Počni od `win_town_02-sr.m4a` i
   `win_town_01-sr.m4a`. Preslušaj AAC, a zatim po potrebi otvori
   **Originalni MP3 za poređenje**.
2. Za svaki snimak oceni podudarnost reči i prirodnost izgovora.
   Koristi **Dobar snimak**, **Generisati ponovo** ili **Preskoči**.
   U napomenu upiši čujnu reč i približno vreme. Brojač odvaja ocenjene
   od preskočenih, koje možeš otvoriti kroz filter statusa.
3. Posle 80 srpskih prebaci filter na **Engleski** i ponovi pregled.
   Isti browser profil i adresa pamte ocene, napomene, filtere i poslednji
   prikazani snimak. Ako server pokreneš na drugom portu, browser koristi
   zasebno lokalno skladište.
4. **Izvezi listu za ponovno generisanje** preuzima
   `narration-regenerate.json` sa samo tako ocenjenim snimcima.
   **Izvezi kompletan izveštaj** preuzima `narration-review-report.json`
   sa svih 160 zapisa, uključujući preskočene i neocenjene.

### Istraga završnih najava

Tekstovi 24 završna snimka pokrivaju šest javnih ishoda, po dve
varijante na svakom jeziku. Nijedna pobeda grada ne pominje Damu.
Rečenica `win_town_02` na srpskom počinje sa „Tama je poražena“.
Sličnost reči je kandidat za proveru slušanjem. To da li je izgovor
neprirodan ili sadrži drugu reč ostaje otvoreno.

Dekodirani AAC je upoređen sa svakim od 24 izvorna MP3 snimka.
Svaki AAC najbolje se poklopio sa istoimenim originalom. Najniže
podudaranje bilo je 0,9940, a najveće podudaranje sa alternativnim
originalom 0,1505. Za `win_town_02-sr.m4a` podudaranje je 0,9985.
To proverava identitet snimka, dok ocenu izgovora daje preslušavanje.
Regresije pokrivaju oba teksta i jezika za svaki javni ishod, bez reprize
pri osvežavanju ili reconnectu. U kontrolisanoj partiji sa jednim
mafijašem dnevno glasanje objavljuje ELIMINATED, pa tek završena partija
objavljuje TOWN. Nema potvrđene zamene audio fajla ili greške mapiranja.

Sve završnice su označene za prioritetno manuelno preslušavanje. Spisak
za ponovno generisanje popunjava se tek posle potvrde konkretnog snimka.

Za ponovno tehničko poređenje, uz NumPy, SoundFile i macOS `afconvert`:

```sh
python3 mobile/scripts/audit_narration_finales.py "$HOME/MAFIJA-narration-production-originals"
```

Opciona lokalna transkripcija traži instalirani `whisper-cli` i već
preuzet višejezični Whisper model. Sledeća komanda transkribuje srpske
originale i poredi reči. Izostavi `--language sr` za oba jezika.
Transkripcija je samo pomoć za traženje pogrešnih ili dodatih reči.

```sh
python3 mobile/scripts/audit_narration_finales.py "$HOME/MAFIJA-narration-production-originals" \
  --whisper-model /putanja/do/lokalnog/ggml-modela.bin --language sr > /tmp/mafija-sr-transkripcija.json
```

### Ponovljiv scenario pobede grada

Pokreni Role Testing backend i Expo sa komandama iz prethodnog odeljka.
Kreiraj CUSTOM sobu kao `Tester`, za pet igrača, sa jednim mafijašem
i svim specijalnim ulogama OFF. Postavi rokove 15/60/15 s, uključeno
otkrivanje eliminisanih uloga i oba preskakanja isključena. Aktiviraj
javni zvuk uz saglasnost, izaberi srpskog naratora i pokreni:

```sh
cd ~/Documents/MAFIJA/backend
python3 scripts/simulate_role_testing.py --room 123456 \
  --config scripts/manual_test_scenarios/narration-town-win.json
```

Startuj na telefonu i potvrdi kartu. Mafija u prvoj noći napada
`Civil A`. Na prvom dnevnom glasanju glasaj za `Mafia A`. Botovi
`Civil B` i `Civil C` glasaju za istu metu. Očekuje se objavljena
eliminacija jedinog mafijaša, zatim pobeda grada i jedna od dve TOWN
najave na odabranom jeziku. Za reprodukciju obe najave koristi
Narration Review, gde su obe dostupne bez ponavljanja partije.

### Ponovno generisanje 17 srpskih snimaka

Manuelni pregled je potvrdio da je u `win_town_02-sr` izgovor reči
„tama“ zvučao kao „dama“. Za kandidata je odabran tekst
„Partija je završena. Građani odnose pobedu.“ Ishod TOWN može nastati i
kada poslednji mafijaš napusti igru, pa tekst govori samo o završenoj
partiji i objavljenom pobedniku. Preostalih 16 tekstova je preneto bez
izmena iz produkcijskog kataloga prema korisnikovom izvozu.

Zaseban katalog sadrži 17 SR i 0 EN zapisa, ukupno 599 znakova, odnosno
procenjenih 599 kredita. Skripta šalje `language_code: "sr"` uz postojeći
glas, model, Stability, Similarity boost i izlazni format.

```sh
python3 mobile/scripts/generate_narration.py --dry-run \
  --catalog mobile/scripts/narration_regeneration_catalog.json \
  --output-dir "$HOME/MAFIJA-narration-regeneration-sr" --max-credits 599
```

Posle odobrenja, u terminalu sa postavljenim `ELEVENLABS_API_KEY`:

```sh
python3 mobile/scripts/generate_narration.py --generate \
  --catalog mobile/scripts/narration_regeneration_catalog.json \
  --output-dir "$HOME/MAFIJA-narration-regeneration-sr" --max-credits 599
```

Pokreni `python3 mobile/scripts/narration_review_server.py` i osveži
`http://127.0.0.1:8765` posle generisanja. Uključi **Samo ponovo
generisani** da vidiš dostupne kandidate. Na svakoj kartici uporedi
postojeći AAC, stari MP3 i novi MP3 sa odgovarajućim očekivanim
tekstovima. Dok je filter uključen, dugmad ocenjuju novi snimak.
Ocene su odvojene i vezane za sadržaj kandidata. Kompletan izveštaj
zadržava obe ocene. Izvoz za ponovno generisanje u režimu kandidata
preuzima `narration-candidates-regenerate.json` samo sa kandidatima
označenim za još jedno generisanje.

Produkcijski katalog i fajlovi se ažuriraju nakon korisnikovog odobrenja
konkretnih kandidata. Lokalni alat za pregled ne menja audio fajlove.

### Treći pokušaj za 12 srpskih snimaka

Korisnik je preslušao svih 17 kandidata iz prethodnog pokušaja.
Prihvaćeni su `win_town_02-sr`, `dark_01-sr`, `safe_05-sr`,
`vote_05-sr` i `no_elim_01-sr`. Ova odluka ima prednost nad
izvezenim statusom pending. Alat je vezuje za otisak konkretnog MP3
fajla. Ostalih 12 kandidata ima nezadovoljavajući izgovor.

Novi katalog šalje dostavljene ćirilične rečenice uz
`language_code: "sr"`, model `eleven_v4` i odobrene parametre.
Pregled prikazuje očekivani tekst na latinici. Produkcijski katalog
i engleski snimci ostaju sačuvani do izbora kandidata.

Pobedničke najave odgovaraju javnim ishodima MAFIA, SERIAL_KILLER i
EXECUTIONER. Najava o jedinom preživelom pripada isključivo pobedi
Serijskog ubice. Uvodi i diskusija su javne faze. Tri noćne najave
pripadaju isključivo početku logičke noći. Najava o preživljavanju
odnosi se na noć bez novih objavljenih eliminacija. „Odluka je doneta“
pripada javnom ishodu eliminacije glasanjem, a „Niko nije izbačen iz
igre glasanjem“ pripada javnim ishodima SKIPPED ili NO_VOTES.

Za dry-run koristi iste komande sa `--dry-run` umesto `--generate`.
Trošak probne grupe je 58 kredita, a preostalih devet 254 kredita.

```sh
python3 mobile/scripts/generate_narration.py --generate \
  --catalog mobile/scripts/narration_regeneration_v2_catalog.json --batch pilot \
  --output-dir "$HOME/MAFIJA-narration-regeneration-sr-v2" --max-credits 58

python3 mobile/scripts/generate_narration.py --generate \
  --catalog mobile/scripts/narration_regeneration_v2_catalog.json --batch remaining \
  --output-dir "$HOME/MAFIJA-narration-regeneration-sr-v2" --max-credits 254
```

Pokreni `python3 mobile/scripts/narration_review_server.py` i otvori
`http://127.0.0.1:8765`. Posle generisanja osveži stranicu. Uključi
**Samo ponovo generisani** za stavke sa dostupnim kandidatima. Slušaj
original, produkcijski AAC i oba kandidata na istoj kartici. U meniju
**Verzija koju ocenjuješ** odaberi verziju pre ocene ili komentara.
Dugme **Označi ocenjivanu verziju kao najbolju** pamti izbor za taj
snimak. Za potvrdu izvezi kompletan izveštaj sa ocenama po verzijama
i izborom u polju `bestVersion`.

### Četvrti pokušaj za tri srpska snimka

Puni izveštaj `narration-review-report.json` sadržao je 160 stavki.
Kraći prilog `narration-regenerate (1).json` je stariji izvoz sa 12
stavki. Za potvrdu je korišćen puni izveštaj, konkretne ocene po
verziji i korisnikov izbor. Devet prihvaćenih V2 kandidata imalo je
ocenu good i prazno polje bestVersion, pa je izbor zabeležen prema
korisnikovoj potvrdi. Svih 14 SHA-256 otisaka odgovara lokalnim MP3
fajlovima. [Izabrane verzije](../mobile/scripts/narration_review/accepted.json)

Zaseban katalog četvrtog pokušaja ima tri nezavisne sinteze za svaki
od `win_exec_01-sr`, `start_05-sr` i `dark_04-sr`, ukupno devet
MP3 fajlova. Rečenice su dodeljene javnoj pobedi Dželata, početku
partije i početku noći. Ćirilica se šalje za sintezu uz prethodno
odobrene parametre, a alat prikazuje latinicu.

```sh
python3 mobile/scripts/generate_narration.py --dry-run \
  --catalog mobile/scripts/narration_regeneration_v3_catalog.json \
  --output-dir "$HOME/MAFIJA-narration-regeneration-sr-v3" --max-credits 186
```

Posle odobrenja pokreni istu komandu sa `--generate`.
Kada su kandidati dostupni, osveži Narration Review i odaberi konkretan
kandidat četvrtog pokušaja iz menija **Verzija koju ocenjuješ**. Ocena
i izbor najbolje verzije vezuju se za taj fajl i njegov otisak.

**Izvezi produkciju za ponovno generisanje** izdvoji nerešene odbijene
produkcijske AAC ocene. **Izvezi odbijene kandidate** izdvoji odbijene
snimke iz poslednjeg dostupnog pokušaja za nerešene stavke, sa njihovim
nazivom i otiskom. Kompletan izveštaj čuva sve ocene i izabrane verzije.

### Izbor starta, arhiva DARK i peti pokušaj za Dželata

Izabrani `start_05_v3_1-sr.mp3` ima tekst „Neka igra počne.“
i potvrđen SHA-256 otisak. Evidencija sada sadrži 15 prihvaćenih
kandidata. Produkcijska zamena prihvaćenih snimaka je zaseban korak.

`dark_04-sr` je arhiviran. Postojeći AAC i originali ostaju dostupni
u lokalnom pregledu. Srpski klijent ga ne bira, a Metro ga ne pakuje.
`dark_04-en` ostaje aktivan, pa katalog trenutno ima 79 aktivnih SR
i 80 aktivnih EN snimaka. Prilikom promene jezika naredna najava koristi
izabranu varijantu za novi jezik. Najava koja je počela se ne ponavlja.

Peti pokušaj sadrži tri latinična teksta isključivo za `win_exec_01-sr`.
Svi govore o javnom ishodu EXECUTIONER. Dry-run procenjuje 149 kredita
(49, 53 i 47). Glas, model, audio format i `language_code: "sr"`
ostaju isti. Ako se odustane od ove najave, test potvrđuje da srpski
može koristiti samo `win_exec_02-sr`, uz obe engleske varijante.

```sh
python3 mobile/scripts/generate_narration.py --dry-run \
  --catalog mobile/scripts/narration_regeneration_v4_catalog.json \
  --output-dir "$HOME/MAFIJA-narration-regeneration-sr-v4" --max-credits 149
```

Posle odobrenja koristi istu komandu sa `--generate`. Po završetku
osveži Narration Review i na kartici `win_exec_01-sr` oceni tri
kandidata pod oznakom **Peti pokušaj**.

### Završni produkcijski pregled

Prihvaćeno je 16 srpskih zamena. Drugi kandidat petog pokušaja za
`win_exec_01-sr` ima tekst „Njegov plan je uspeo. Dželat je pobednik
ove partije.“ SHA-256 je potvrđen uz lokalnu evidenciju generisanja.
Izbor, nazivi izvora i otisci navedeni su u
[evidenciji prihvaćenih kandidata](../mobile/scripts/narration_review/accepted.json).
Originali i svi prethodni kandidati zadržani su izvan repozitorijuma.
Rezervna kopija prethodnih AAC fajlova i metapodataka napravljena je u
`~/MAFIJA-narration-backups/pre-integration-20261130-222240`.

Pokreni pregled iz korena projekta:

```sh
python3 mobile/scripts/narration_review_server.py
```

Otvori `http://127.0.0.1:8765` i klikni **Neocenjeni engleski AAC**.
Dugme bira engleski, produkcijski AAC i status „Za pregled“.
Prati EN brojač. Za prolaz kroz sve stavke prebaci status na **Svi**.
Kada završiš, izvezi kompletan izveštaj. U delu za poređenje tekst
originalnog MP3-ja i tekst trenutno integrisanog AAC-a prikazani su
odvojeno.

Na telefonu koristi Role Testing i Expo komande iz odeljka
**Manuelna provera javnog naratora u igri**. Prvo proveri srpsku pobedu
grada uz `narration-town-win.json`, pa proveri najavu Dželata,
svih šest završnih ishoda i promenu jezika između najava.
Za proveru rada bez javnog interneta zadrži lokalnu Wi-Fi vezu, lokalni
backend i lokalno učitan Expo paket. Proveri govor pri više javnih
prelaza, a zatim potvrdi da tajne radnje ne pokreću naraciju. Javni zvuk
i dalje koristi postojeću razvojnu iOS zaštitu. Fizička provera
Androida i browser reprodukcije ostaje otvorena.

#### Potvrda završnog preslušavanja

Korisnik je izričito prihvatio svih 80 engleskih snimaka i potvrdio
14/14 završnih provera na fizičkom iPhone-u. Prihvaćeno je svih 159
aktivnih snimaka, uključujući 16 integrisanih srpskih zamena.
Srpski `dark_04` trajno je isključen. Arhivski AAC je sačuvan pored
lokalnih originalnih MP3 fajlova, izvan repozitorijuma. Paket ima 199
produkcionih fajlova i 11.251.355 B. Android, browser i fizičke
provere sinhronizacije, prekida, pozadine i prenosa na više uređaja
ostaju otvoreni. [Svih 14 potvrđenih provera](../MANUAL_TEST_PLAN.md)
