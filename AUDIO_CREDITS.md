# Audio atribucije MAFIJA

## Muzika u paketu

Kevin MacLeod (incompetech.com) je autor svih 11 numera u tabeli.
Svaka je objavljena pod licencom [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
koja uz atribuciju dozvoljava komercijalnu distribuciju i preradu.
Originalni MP3 izvori preuzeti su sa Incompetech-a 30. novembra 2026.
Pojedinačne stranice povezuju ISRC iz zvaničnog kataloga sa
atribucijom i originalnim snimkom.

| Numera i originalna stranica | Materijal | Namena | Početak u izvoru (s) | Trajanje (s) | Bajtova |
| --- | --- | --- | ---: | ---: | ---: |
| [Dances and Dames](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100595) | `home.m4a` | Početni ekran i tiha tema posle završnice | 0.540 | 55.90 | 697.566 |
| [I Knew a Guy](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100199) | `lobby.m4a` | Lobi i revanš | 0.000 | 51.10 | 634.518 |
| [Darkest Child](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100783) | `reveal.m4a` | Otkrivanje uloga | 0.000 | 59.90 | 754.909 |
| [Covert Affair](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100795) | `night.m4a` | Noć i međukrugovi | 0.000 | 56.35 | 696.698 |
| [Hitman](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1300013) | `voting.m4a` | Glasanje | 0.000 | 50.43 | 630.270 |
| [Black Vortex](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1300037) | `win-mafia.m4a` | Pobeda mafije | 38.800 | 12.00 | 148.526 |
| [Heroic Age](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100848) | `win-town.m4a` | Pobeda grada | 18.880 | 12.00 | 153.709 |
| [Unseen Horrors](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1400043) | `win-serial.m4a` | Pobeda Serijskog ubice | 14.260 | 12.00 | 151.338 |
| [Scheming Weasel (faster version)](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100085) | `win-jester.m4a` | Pobeda Lude | 0.300 | 12.00 | 145.763 |
| [Death and Axes](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1700049) | `win-executioner.m4a` | Pobeda Dželata | 8.000 | 12.00 | 153.099 |
| [Dark Times](https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100747) | `draw.m4a` | Nerešeno | 12.020 | 12.00 | 150.952 |

**Obrada.** Prvih pet fajlova su skraćeni odlomci sa preklopom spoja od
100–120 ms. Vreme početka u tabeli označava početak izabranog izvornog
odlomka pre obrade spoja. Šest završnica traje po 12 s, sa ulaznim i
izlaznim fade-om od 0,14 s i 0,70 s. Obrada ograničava početnu tišinu,
približava nivoe na osnovu RMS-a i čuva PCM vrh ispod približno −2 dBFS
pre kodiranja. Fajlovi su stereo AAC-LC u M4A kontejneru, na 44,1 kHz
sa ciljnih 96 kb/s. Čujnost spojeva i balans proveravaju se na uređaju.

**Veličina paketa.** Muzika zauzima ukupno **4.317.348 bajtova**
(4,32 MB decimalno). Od ukupnog cilja od 30 MB ostaje približno
25,68 MB za atmosfere, efekte i naraciju. Pripremljeni fajlovi su
u `mobile/assets/audio/soundtrack/`.

Ova evidencija je osnova za kasniji prikaz atribucija u aplikaciji.
Zadržati naslov, autora, vezu do izvora, licencu i opis prerade kada
se katalog prikaže u aplikaciji ili isporuči uz distribuciju.

## Ambijenti sa Freesound-a

Svih pet originala preuzeto je ručno 30. novembra 2026. Zvanične
stranice navode [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
Format i trajanje svih originala provereni su lokalno. Skripta
prepoznaje originalna Freesound imena po identifikatoru snimka.

| Izvor i naslov | Autor | Izvorni format i trajanje | Izlaz i trajanje | Bajtova | Namena i obrada |
| --- | --- | --- | --- | ---: | --- |
| [Distant Thunder Jesolo](https://freesound.org/people/myLoop/sounds/856815/) | myLoop | WAV, 196,487 s | `rain.m4a`, 196,487 s | 1.369.358 | Noć, zadržan ceo izvorni spoj petlje |
| [Bar crowd ambience](https://freesound.org/people/wjb_88/sounds/828867/) | wjb_88 | WAV, 30,898 s | Probni odlomak van paketa, 27,750 s | — | Lobi, spoj od 250 ms. Čeka preslušavanje radi razumljivog govora i muzike trećih lica |
| [Morning Birds in a Quiet Urban Garden](https://freesound.org/people/WhisperingEarth/sounds/798842/) | WhisperingEarth | MP3, približno 40,34 s | `birds.m4a`, 7,000 s | 62.543 | Jutro, odlomak od 0,08 s, sa ulaznim i izlaznim fade-om |
| [Soft City Park Ambience](https://freesound.org/people/simgo/sounds/380687/) | simgo | AIFF, 120,594 s | `city.m4a`, 54,600 s | 460.081 | Diskusija, preklop spoja od 400 ms |
| [1min Clock Ticking - CC0](https://freesound.org/people/bulkmoerls/sounds/813355/) | bulkmoerls | M4A, približno 60,24 s | `clock.m4a`, 16,000 s | 114.618 | Odlomak od 2 s u izvoru, reprodukcija tokom poslednjih 10 s glasanja |

Ambijenti su kodirani kao stereo AAC-LC/M4A na 44,1 kHz, sa ciljanih
64 kb/s. Normalizacija koristi RMS i ograničenje vrha pre kodiranja.
Zadržana je dinamika grmljavine. Ponovno dekodiranje aktivnih izlaza
dalo je vrhove od −2,3 dBFS za kišu, −7,8 za ptice, −5,1 za grad i
−2,7 za sat, bez klipovanja uzoraka. Čujni balans i spojevi čekaju
praktičnu proveru.

**Ukupan produkcijski katalog** ima 15 fajlova i **6.323.948 bajtova**,
od čega ambijenti zauzimaju 2.006.600 bajtova. Od ciljanih 30 MB ostaje
približno 23,68 MB. Probni žamor i razvojni sintetički uzorci ne ulaze
u taj zbir.

## Evidencija probnog snimka bara

Žamor bara je izostavljen iz produkcijskog kataloga etape D. Svako
buduće uključivanje zahteva potvrdu da u odlomku nema razumljivog
razgovora ili prepoznatljive muzike trećih lica. Za preslušavanje
koristi original i probni odlomak, uključujući spoj petlje.

```sh
afplay "$HOME"/Downloads/MAFIJA-audio-originals/828867__*.wav
afplay /tmp/mafija-bar-review.m4a
```

Nakon potvrde da odlomak prolazi proveru, obrada i registracija mogu
se ponoviti komandom ispod. Evidentirati rezultat i dopuniti zbir
veličine nakon uključivanja bara.

```sh
cd ~/Documents/MAFIJA
python3 mobile/scripts/prepare_soundtrack.py "$HOME/Downloads/MAFIJA-audio-originals" --bar-reviewed
```

## Zvučni efekti etape E

Svi izvorni snimci u tabeli su pod [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/),
sa dozvoljenom preradom i komercijalnom distribucijom. Preuzeti su 30. novembra
2026. Kenney ZIP paketi preuzeti su sa autorovih OpenGameArt stranica.
[Interface Sounds](https://opengameart.org/content/interface-sounds) i
[Casino Audio](https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips)

Za svaki fajl uklonjeni su višak tišine i dugi repovi. Primena kratkih
prelaza, usklađivanja RMS-a i rezerve vrha do −8 dBFS pre enkodovanja
zajednička je svim fajlovima. Izvoz je AAC/M4A, 44,1 kHz,
sa ciljem od 64 kb/s. Tabela prikazuje trajanje pripremljenog isečka
pre AAC enkodovanja. Dodatna obrada je navedena po fajlu.

| Fajl | Original | Autor i izvor | Dodatna obrada | Sekunde | Bajtova | Namena |
| --- | --- | --- | --- | ---: | ---: | --- |
| `click.m4a` | `click_001.ogg` | [Kenney](https://kenney.nl/assets/interface-sounds) | Osnovna obrada | 0.057 | 4645 | Klik |
| `menu-open.m4a` | `DAEDAL_Impact_003_SubDrop.wav` | [DAEDAL](https://daedal.art/resources/cinematic-impacts/) | Obrnuto | 0.460 | 8532 | Otvaranje menija |
| `menu-close.m4a` | `DAEDAL_Impact_003_SubDrop.wav` | [DAEDAL](https://daedal.art/resources/cinematic-impacts/) | Osnovna obrada | 0.460 | 8282 | Zatvaranje menija |
| `confirm.m4a` | `confirmation_001.ogg` | [Kenney](https://kenney.nl/assets/interface-sounds) | Brzina ×0.9 | 0.322 | 6284 | Potvrde i promena uređaja |
| `invalid.m4a` | `error_003.ogg` | [Kenney](https://kenney.nl/assets/interface-sounds) | Brzina ×0.82 | 0.380 | 6346 | Neispravna akcija |
| `notice.m4a` | `bong_001.ogg` | [Kenney](https://kenney.nl/assets/interface-sounds) | Brzina ×0.92 | 0.134 | 4933 | Obaveštenje i diskusija |
| `door-open.m4a` | `door_creak_open.wav` | [laleksic](https://opengameart.org/content/various-sound-effects) | Osnovna obrada | 0.950 | 11662 | Kreiranje sobe |
| `door-close.m4a` | `door_close.wav` | [laleksic](https://opengameart.org/content/various-sound-effects) | Osnovna obrada | 0.605 | 9035 | Odlazak igrača |
| `door-bell.m4a` | `bell.wav` | [laleksic](https://opengameart.org/content/various-sound-effects) | Osnovna obrada | 0.520 | 7300 | Dolazak igrača |
| `start.m4a` | `DAEDAL_Impact_011_Boom.wav` | [DAEDAL](https://daedal.art/resources/cinematic-impacts/) | Osnovna obrada | 0.950 | 11718 | Početak partije |
| `cards-deal.m4a` | `card-fan-1.ogg` | [Kenney](https://kenney.nl/assets/casino-audio) | Osnovna obrada | 0.580 | 8915 | Deljenje karata |
| `card-flip.m4a` | `card-slide-3.ogg` | [Kenney](https://kenney.nl/assets/casino-audio) | Osnovna obrada | 0.350 | 6808 | Okretanje karte |
| `role-reveal.m4a` | `DAEDAL_Impact_008_SubDrop.wav` | [DAEDAL](https://daedal.art/resources/cinematic-impacts/) | Osnovna obrada | 0.650 | 10150 | Otkrivanje uloge |
| `night-bell.m4a` | `bell.wav` | [laleksic](https://opengameart.org/content/various-sound-effects) | Brzina ×0.62 | 1.100 | 10898 | Početak noći |
| `warning.m4a` | `tick_004.ogg` | [Kenney](https://kenney.nl/assets/interface-sounds) | Brzina ×0.8 | 0.069 | 4917 | Istek noćnog roka |
| `town-bell.m4a` | `bell.wav` | [laleksic](https://opengameart.org/content/various-sound-effects) | Brzina ×0.82 | 0.887 | 9751 | Početak jutra |
| `morning.m4a` | `DAEDAL_Impact_034_Hit.wav` | [DAEDAL](https://daedal.art/resources/cinematic-impacts/) | Osnovna obrada | 0.570 | 8630 | Jutarnji rezultati |
| `elimination.m4a` | `DAEDAL_Impact_046_Boom.wav` | [DAEDAL](https://daedal.art/resources/cinematic-impacts/) | Osnovna obrada | 0.830 | 10391 | Javna eliminacija |
| `mystery.m4a` | `DAEDAL_Impact_013_SubDrop.wav` | [DAEDAL](https://daedal.art/resources/cinematic-impacts/) | Osnovna obrada | 0.540 | 9067 | Bez eliminacije i nerešeno glasanje |
| `rise.m4a` | `DAEDAL_Impact_018_SubDrop.wav` | [DAEDAL](https://daedal.art/resources/cinematic-impacts/) | Obrnuto | 0.680 | 10637 | Javno oživljavanje |
| `vote-start.m4a` | `DAEDAL_Impact_019_Hit.wav` | [DAEDAL](https://daedal.art/resources/cinematic-impacts/) | Osnovna obrada | 0.630 | 8984 | Početak glasanja |
| `stamp.m4a` | `switch_off.wav` | [laleksic](https://opengameart.org/content/various-sound-effects) | Brzina ×0.9 | 0.275 | 6501 | Potvrda glasa |
| `gavel.m4a` | `wood_hammer_01.ogg` | [rubberduck](https://opengameart.org/content/100-cc0-metal-and-wood-sfx) | Osnovna obrada | 0.294 | 5536 | Kraj glasanja |
| `finish.m4a` | `DAEDAL_Impact_041_Boom.wav` | [DAEDAL](https://daedal.art/resources/cinematic-impacts/) | Osnovna obrada | 0.850 | 11099 | Kraj partije |
| `cards-shuffle.m4a` | `card-shuffle.ogg` | [Kenney](https://kenney.nl/assets/casino-audio) | Osnovna obrada | 0.900 | 10360 | Revanš |

Efekti zauzimaju **211.381 bajt**. Svi produkcijski muzički, ambijentalni
i efekt fajlovi zajedno zauzimaju **6.535.329 bajtova**. Svih 25 AAC
fajlova uspešno je dekodirano. Najviši vrh uzorka posle kompresije bio
je −5,7 dBFS.

Za ponovnu obradu raspakuj izvore iz tabele u direktorijum izvan
repozitorijuma, sa poddirektorijumima `interface`, `casino`,
`cinematic`, `recorded` i `wood`. Relativne putanje su u skripti.
Pokreni `python3 mobile/scripts/prepare_effects.py /putanja/do/paketa`
iz korena projekta na macOS-u uz `afconvert`, NumPy i SoundFile.

### Zamene i originali za ručno preuzimanje

Tyrbo Door & Switch Sounds je objavljen kao CC0, a preuzimanje zahteva
nalog. Obrađeni snimci vrata i prekidača dolaze iz CC0 zbirke autora
laleksic. [Tyrbo Door & Switch Sounds](https://tyrbo.ai/free-game-assets/tyrbo-door-switch-sounds)

Freesound originali zahtevaju prijavu. Naziv u koloni služi za imenovanje
lokalnog fajla ako se original naknadno preuzme. Trenutni katalog koristi
CC0 zamene.

| Original za preuzimanje | Licenca izvora | Lokalni naziv | Zamena u aplikaciji |
| --- | --- | --- | --- |
| [Breviceps, mešanje karata 447918](https://freesound.org/people/Breviceps/sounds/447918/) | CC0 | `447918.wav` | Kenney `card-shuffle.ogg` |
| [qubodup, A Berlin Door Bell 183995](https://freesound.org/people/qubodup/sounds/183995/) | CC0 | `183995.flac` | laleksic `bell.wav` |
| [Sadiquecat, zvono crkve u Rouvenacu 850511](https://freesound.org/people/Sadiquecat/sounds/850511/) | CC0 | `850511.wav` | laleksic `bell.wav`, usporeno zasebno za noć i jutro |
| [Mihacappy, stamp_4presses 814248](https://freesound.org/people/Mihacappy/sounds/814248/) | CC0 | `814248.wav` | laleksic `switch_off.wav` |
| [qubodup, Climax Wooden Hit 215164](https://freesound.org/people/qubodup/sounds/215164/) | Stranica navodi CC BY 4.0, opis CC BY 3.0 | `215164.flac` | rubberduck `wood_hammer_01.ogg`, CC0 |

## Naracija etape F

Svih 160 produkcijskih snimaka generisano je 30. novembra 2026.
Izvor je ElevenLabs Text to Speech, model `eleven_v4`, glas
`gj8FhZgVxv1DkXq2Dm8b`, Stability 0,50, Similarity boost 0,75,
izvorni format `mp3_44100_128` i plaćena Starter pretplata. Isti
glas koristi se za srpski i engleski. ElevenLabs dokumentuje
komercijalna prava za sadržaj generisan tokom plaćene pretplate,
uz uslove korišćenja, prava na ulazni sadržaj i pravila dozvoljene
upotrebe. Licenca za tada generisani sadržaj ostaje posle isteka
pretplate. [TTS prava korišćenja](https://elevenlabs.io/docs/overview/capabilities/text-to-speech)
· [Pretplata i licenca posle isteka](https://elevenlabs.io/docs/help-center/account/general/what-happens-to-my-content-after-my-subscription-ends)

Obrada zadržava tempo i unutrašnje pauze. Spoljašnja tišina skraćena
je prema nivou govora uz rezervu na obe ivice i kratke prelaze. Nivoi
govora približeni su RMS metodom uz ograničen vrh pre izvoza. Produkcijski
format je mono AAC-LC u M4A na 44,1 kHz, sa ciljem od 64 kb/s. Izvezeni
fajlovi su ponovo dekodirani radi merenja trajanja i vršnog nivoa.

| Jezik | Snimci | Trajanje | Originali (B) | Produkcija (B) |
| --- | ---: | ---: | ---: | ---: |
| Srpski | 80 | 242,90 s | 3.980.707 | 2.395.681 |
| Engleski | 80 | 244,34 s | 4.017.484 | 2.406.914 |
| Ukupno | 160 | 487,24 s | 7.998.191 | 4.802.595 |

Ukupno **200 produkcijskih audio fajlova zauzima 11.337.924 bajta**.
Svih 160 snimaka je unutar predviđenog trajanja. Najviši vrh izvezenih
uzoraka je −3,67 dBFS, a RMS aktivnog govora je između −20,41 i
−17,99 dBFS. [Merenja i obrada po fajlu](mobile/scripts/narration_processing_report.json)
· [Tekst i javna namena](mobile/scripts/narration_catalog.json)

### Konačna srpska naracija posle manuelnog pregleda

Dana 30. novembra 2026. uvedeno je 16 prihvaćenih srpskih zamena
iz četiri kruga ponovnog generisanja, pod istim uslovima korišćenja
i sa istim odobrenim glasom i parametrima. Izbor i SHA-256 svakog MP3
izvora evidentirani su u katalogu i izveštaju. Svih 80 engleskih AAC
snimaka ima isti SHA-256 pre i posle integracije.

| Aktivni materijal | Fajlovi | Trajanje naracije | Bajtovi |
| --- | ---: | ---: | ---: |
| Naracija SR | 79 | 232,82 s | 2.309.112 |
| Naracija EN | 80 | 244,34 s | 2.406.914 |
| Naracija ukupno | 159 | 477,16 s | 4.716.026 |
| Muzika, ambijenti i efekti | 40 | — | 6.535.329 |
| **Produkcijski paket** | **199** | — | **11.251.355** |

Šesnaest zamena zauzima 408.805 bajtova AAC, uz 664.399 bajtova MP3
izvora. Njihov glas je između −18,17 i −18,04 dBFS RMS, a najviši
vrh je −3,81 dBFS. Najduža izmerena početna tišina je 0,10 s,
a završna 0,18 s po pragu merenja iz pripreme. `dark_04-sr` ostaje
čitljiv u lokalnoj arhivi izvan aktivnog paketa.
[Izabrani izvori](mobile/scripts/narration_review/accepted.json)
· [Merenja po fajlu](mobile/scripts/narration_processing_report.json)

Svih 159 aktivnih snimaka prihvaćeno je. Korisnik je neposredno
potvrdio svih 80 engleskih snimaka i završni prolaz naratora na
fizičkom iPhone-u. [Manuelni plan](MANUAL_TEST_PLAN.md)
