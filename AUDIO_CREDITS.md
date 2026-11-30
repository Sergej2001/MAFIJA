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
