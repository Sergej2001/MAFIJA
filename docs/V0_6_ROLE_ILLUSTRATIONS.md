# v0.6 etapa C — ilustracije uloga

Korisnik je pojedinačno odobrio svih 19 PNG ilustracija u Cinematic Noir
pravcu. [Zajednički katalog](../mobile/assets/visual/index.json) mapira
originalne nazive iz ZIP-a na backend ID-jeve i beleži SHA-256 originala,
portreta i minijatura. Originali se čuvaju bajt za bajt u
`mobile/assets/visual/originals/roles/`. Korisnički izvor je
`MAFIJA_v0.6_19_odobrenih_portreta.zip`, SHA-256
`9bc6dab711303f773c6cb32afccfc557cfb6c44b35ea6a078c315bc4e40a84d4`.
[Tehnička specifikacija](V0_6_SPECIFICATION.md)

## Obrađeni resursi

| Resurs | Broj | Dimenzije | Ukupna veličina |
| --- | ---: | --- | ---: |
| Arhivski PNG | 19 | 1086 × 1448, Serijski ubica 1199 × 1312 | 41.240.935 B |
| WebP portret | 19 | 768 × 1024 | 2.690.582 B |
| WebP minijatura | 19 | 256 × 256 | 370.762 B |
| Isporučni WebP komplet | 38 | Obe varijante | 3.061.344 B, oko 2,92 MiB |

Očuvane su proporcije. Portret Serijskog ubice koristi horizontalno
odsecanje do odnosa 3:4. Minijature koriste kvadratne izreze usmerene na
lice i rekvizite. WebP kvalitet je 88–92 za portrete i 92 za minijature.
Svaki portret staje u 160 KiB, a svaka minijatura u 32 KiB. TV build
kopira samo minijature iz istog izvora i verzioniše njihove URL-ove.

## Integracija i privatnost

Mobilni klijent koristi portret u privatnom otkrivanju, ličnom dosijeu
i detaljnom opisu iz arhive. Minijature su u arhivi, uz sopstvene
noćne akcije, u završnim dosijeima i u javnim rezultatima sa objavljenom
ulogom. Ostale mete, glasači, igrači u rosteru i oživljavanja zadržavaju
neutralni prikaz. Na TV-u izbor minijature dolazi samo iz javno
objavljene eliminacije u tekućoj fazi ili iz završnog dosijea.
Završnica koristi autoritativni `finalRole` pri `GAME_OVER` i važećem
`gameId`. Revanš uklanja prethodne portrete. Prikazi čuvaju postojeće
okvire, boje tima, crveni X i znak odlaska.

## Početni predlozi motiva

Ovo je referentni plan pre prijema odobrenih originala. Tačno
mapiranje isporučenih portreta nalazi se u zajedničkom katalogu.

| Tim | ID | Predloženi vizuelni motiv |
| --- | --- | --- |
| Mafija | `MAFIOSO` | Tamno odelo, jasno lice i uzdržan pogled. |
| Mafija | `SILENCER` | Barska scena i prigušeno svetlo na ozbiljnom licu. |
| Mafija | `CLEANER` | Radni mantil, rukavice u ruci i visoka kragna. |
| Mafija | `FRAMER` | Fotografije i prazni otisci na stolu. |
| Mafija | `INFORMANT` | Okret preko ramena i zatvorena koverta. |
| Mafija | `HYPNOTIST` | Precizan pogled, salonsko odelo i diskretan džepni sat. |
| Grad | `CIVILIAN` | Običan gradski kaput i neutralno ulično svetlo. |
| Grad | `DOCTOR` | Klasična medicinska torba i radni portret. |
| Grad | `DETECTIVE` | Beležnica i radna lampa sa čitljivim licem. |
| Grad | `JOURNALIST` | Press kartica bez čitljivog teksta i presavijene novine. |
| Grad | `JAILOR` | Svežanj ključeva i svetlo hodnika. |
| Grad | `SHERIFF` | Diskretna zvezdasta značka i kaput. |
| Grad | `PRIEST` | Sveštenička kragna i mekše svetlo. |
| Grad | `BODYGUARD` | Široka ramena, bočni položaj i pažljiv pogled. |
| Grad | `MAYOR` | Formalna gradska kancelarija i uredno odelo. |
| Neutralni | `JESTER` | Izbledela pozorišna šminka i suptilan osmeh. |
| Neutralni | `SERIAL_KILLER` | Kontrolisan pogled i nelagodno mirna kompozicija. |
| Neutralni | `EXECUTIONER` | Stroga formalna odeća i hladno svetlo. |
| Neutralni | `MIMIC` | Odraz u ogledalu i promena svetla kroz isti kadar. |

## Rezultati tehničkih provera

- Prošlo je 654 backend, 162 mobilna i 16 TV testova. TypeScript,
  ESLint, TV build, Expo export za iOS, Android i web i
  `git diff --check` prošli su. Provereni su digest originala,
  dekodiranje WebP izvozâ i granice pojedinačnih i ukupnih veličina.
- Chrome je učitao svih 19 minijatura i svih 19 detaljnih portreta
  u mobilnoj arhivi na srpskom i engleskom. Stvarne CUSTOM partije
  potvrdile su sopstveni portret pri otkrivanju i noćnoj akciji,
  javno objavljene eliminacije na telefonu i TV-u, neutralne prikaze
  kada je opcija otkrivanja isključena, završnice sa 6 i 20 učesnika
  i povratak u lobi bez prethodnih portreta.
- TV test nad JAR-om proverio je svih osam faza i šest pobedničkih
  ishoda. Završni roster je proveren sa 4, 6, 12, 16 i 20 igrača
  na 720p, 1080p i 4K, na oba jezika. Portret transformisane uloge
  bira se prema `finalRole`.

## Status checkpointa

Implementacija obuhvata 19/19 uloga i 38 WebP fajlova. Završna fizička
provera i konačno korisničko vizuelno odobrenje biće objedinjeni nakon
etape E. Evidencija od 832 automatizovana testa odnosi se na etapu C.

## Fizičke provere

Na iOS-u i Androidu proveriti dekodiranje, čitljivost minijature
od 44 dp, skrolovanje završnice sa 20 učesnika i neutralni prikaz u
aktivnim fazama. Na fizičkom TV-u proveriti razlikovanje portreta
sa tipične udaljenosti. Poleđina karte ostaje zaseban odobreni resurs
za etapu D.
