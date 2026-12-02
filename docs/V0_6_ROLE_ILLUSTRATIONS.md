# v0.6 etapa C — priprema ilustracija uloga

Polazni pravac je Cinematic Noir 1920–1940 u okviru odobrenog Criminal
Investigation identiteta. Ovaj plan predlaže motive za pregled. Vizuelni
koncepti za likove čekaju potvrdu pre izrade kompleta.
[Tehnička specifikacija](V0_6_SPECIFICATION.md)

## Prvi pregled

Prvo pripremiti tri referentna portreta, po jedan iz svakog tima:

| Referentna uloga | Šta uzorak proverava |
| --- | --- |
| Mafijaš (`MAFIOSO`) | Čitljivost lica pod tamnim bočnim osvetljenjem. |
| Detektiv (`DETECTIVE`) | Prepoznatljivost lika s diskretnim službenim obeležjem. |
| Luda (`JESTER`) | Raspon stilizacije neutralne uloge uz isti svet, svetlo i format. |

Za svaki uzorak prikazati master izrez, portret 3:4 i kvadratnu
minijaturu na istom pregledu. Prikazati minijature pri 44 dp
i u simulaciji TV mreže za 20 igrača. Odobrenje ovog pregleda određuje
medijum, stepen stilizacije, kontrast, kadar i način razlikovanja
likova. Zatim pripremiti preostale uloge i odvojeno odobriti komplet.

## Predlozi motiva za katalog

Svi likovi treba da budu izmišljeni. Predloženi rekviziti služe
prepoznavanju ilustracije. Tekst uloge, tim i pravila prikazuju se u UI-ju.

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

## Isporuka i provera

- Master od najmanje 1536 × 2048 po ulozi čuva se odvojeno od
  isporučnih fajlova. Postaviti lice i prepoznatljiv motiv unutar
  zajedničke zone kvadratnog izreza. Isporuka su sRGB WebP portreti
  **768 × 1024** do **160 KiB** i minijature **256 × 256** do **32 KiB**.
- Predviđeni direktorijum je `mobile/assets/visual/roles/`. Nazive
  `<slug>-portrait.webp` i `<slug>-thumb.webp` preuzeti iz [inventara
  specifikacije](V0_6_SPECIFICATION.md#inventar-i-predloženi-budžeti).
  Zabeležiti izvor i prava korišćenja, dimenzije i SHA-256 za svaki zapis.
- Tehnička provera etape C traži tačno 19 jedinstvenih serverskih ID-jeva
  i 38 derivata. Proveriti stvarno dekodiranje, budžete, podudaranje
  zajedničkih fajlova u mobile i TV buildovima i neutralni fallback.
- U etapi D prikaz portreta vezati za autorizovanu ličnu ulogu, statički
  katalog ili serverom odobreni javni ishod. Javni roster tokom igre
  zadržava neutralnu siluetu. Završne ilustracije prate autoritativni
  `finalRole` pri `GAME_OVER` i važećem `gameId`. Odobrena poleđina
  karte ostaje zaseban resurs.
