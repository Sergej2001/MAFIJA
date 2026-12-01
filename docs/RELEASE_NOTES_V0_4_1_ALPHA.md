# MAFIJA v0.4.1-alpha — Cinema Party TV

Ovo je kandidat za grupnu probu na kontrolisanoj lokalnoj mreži.
Etapa H je funkcionalno potvrđena. Etapa I obuhvata završnu regresiju
i fizičko igranje sa više telefona. Release tag se pravi u etapi J.

## Šta donosi verzija

- Zaseban TV klijent na `/tv/`, uparivanje uz potvrdu domaćina i
  autorizovana TV sesija kroz revanš.
- Javni prikaz lobija, rostera, faza, odbrojavanja, javnih rezultata i
  završnice u CLASSIC, EXTENDED i CUSTOM režimima. TV čuva tajnost
  akcija, nalaza i glasova pre objave.
- Cinema Controller Mode zadržava privatne radnje na telefonima.
  Povratak punog prikaza radi pri prekidu TV veze ili ručnom isključenju
  Cinema režima.
- TV i podoban telefon dele jednu serversku audio dozvolu. Host
  kontroliše izbor izlaza, javni miks i jezik. Tiha pozadinska muzika
  prati diskusiju. Sačuvano je svih 199 postojećih audio materijala.
- TV prikazuje osnovni serverski rok noći. Pri mafijaškim međukrugovima
  prikaz ostaje na 0 s do sledeće javne faze.

## Potvrđena fizička provera

| Provera | Rezultat |
| --- | --- |
| Prikaz CLASSIC partije u Chrome-u i Screen Mirroring na Philips The One | Potvrdio korisnik |
| G, javni zvuk i predaja između iPhone-a i Philips-a | 15/15 |
| H, Controller Mode i tajmeri | Prvobitno 17/18, ciljana ponovna provera 5/5, konačno 18/18 |

Kvalifikacija se odnosi na prijavljenu postavku iPhone, MacBook Air M1
i Philips The One. Precizno vreme predaje zvuka nije mereno.

## Automatizovana verifikacija etape I

- 812 testova: 635 Maven, 143 mobile, 20 Python i 14 TV.
- JAR i standardni TV build su prošli. TypeScript, ESLint i Expo
  export za iOS, Android i web su prošli.
- HTTP bez Cinema režima: 12/12 standardnih partija i 4/4 posebna
  scenarija za CUSTOM i odlazak. Zasebna audio autorizacija i handoff
  između telefona takođe su prošli.
- Chrome nad same-origin JAR-om: kompletne Cinema partije CLASSIC,
  EXTENDED i CUSTOM, privatnost, javni tajmeri i ručno isključenje.
  CUSTOM pokriva i SR/EN, Controller Mode, TV audio handoff i fallback,
  prekid i obnovu prikaza, revanš, kao i 4/20 igrača na 1080p/4K.
- Projekcija privatnosti pokriva svih 19 uloga. Svih 199 audio fajlova
  u JAR-u identično je izvorima po SHA-256, ukupno 11.251.355 B.
  JAR ne sadrži razvojni audio pilot ni testni launcher. Git diff
  provera je prošla.

## Otvorene praktične provere

- Stvarna grupna partija, fizički Android, fizičko skeniranje TV
  QR-a iz instaliranog builda i HDMI kao zasebna audio ruta.
- Duge i uzastopne partije na fizičkim uređajima, merenje memorije i
  preostala matrica više fizičkih uređaja prema rokovima iz specifikacije.
- Ako padne samo Screen Mirroring, browser može ostati povezan.
  Domaćin tada može ručno da vrati puni mobilni prikaz. Za automatski
  audio fallback potreban je spreman kompatibilan telefon.
- Expo Go za pridruživanje koristi terminalski Expo QR i zatim
  šestocifreni kod sobe. TV QR je deep link instaliranog MAFIJA builda.
  Backend čuva sobe u memoriji. Lokalni restart ih briše.

[Puna uputstva za grupnu partiju](CINEMA_PARTY_LAN_GUIDE.md) ·
[Specifikacija i kriterijumi](CINEMA_PARTY_TV_SPECIFICATION.md)
