# v0.5 — Podešavanje i tok mobilne partije

## Etapa E — Podešavanje partije

Implementiran je produkcijski prikaz **Podesi partiju** u lobiju, sa
papirnim dokumentima, izabranim opcijama u tamnocrvenoj boji i tematskim
prekidačima. Isti postojeći editor čuva CLASSIC, EXTENDED i CUSTOM
podešavanja. CUSTOM uloge i vreme imaju odvojene nacrte, potvrdu i reset.
Validacija koristi isti kapacitet i aktuelan broj igrača kao do sada.
Prošlo je 29 ciljanih testova, TypeScript i ESLint. Korisnik je pregledao objedinjene prikaze D–H.

## Etapa F — Uloge i privatne akcije

Lična uloga koristi poverljivi RoleDossier sa neutralnom siluetom.
Postojeće privatne informacije o timu, partneru, meti, štitu i oživljavanju
ostaju uz dosije. Raspoložive mete sa servera prikazuju se u zajedničkim
dosijeima, sa tamnocrvenim okvirom i kvačicom za izbor. Privatni nalazi
koriste papirni dokument. Kontrole koriste postojeće zahteve i
autorizaciju. Prošlo je 29 ciljanih testova, TypeScript i ESLint.
Korisnik je pregledao objedinjene prikaze D–H.

## Etapa G — Aktivne faze

Noć, jutro, diskusija i glasanje koriste papirne dokumente, zajedničke
dosijee i PhaseTimer. Rokovi, trajanja i mašine stanja ostaju u postojećim
hookovima i na serveru. Dnevni izbor, preskakanje, privatni jutarnji
rezultati i mafijaški međukrugovi koriste iste postojeće komande.

Zajednički RoomControls otvara iste stvarne audio i globalne kontrole u
lobiju i partiji. Fazni prikaz ostaje montiran dok je panel otvoren.
Cinema Controller Mode zadržava prikaz privatne akcije i sažeti tajmer,
poruku za praćenje igre na TV-u i automatski povratak punog prikaza.
Prošla su 33 ciljana testa, TypeScript i ESLint. Korisnik je pregledao objedinjene prikaze D–H.

## Etapa H — Glasanje, završnica i revanš

Rezultati glasanja prikazuju javni ishod i zbirne glasove. Eliminisani
igrač koristi isti dosije sa crvenim X; eventualna objavljena uloga je
i dalje izvedena isključivo iz zapisa koji je server odobrio za prikaz.
Nerešeno, preskočena eliminacija i izostanak važećih glasova zadržavaju
zasebne tekstove.

Završnica koristi dokument **SLUČAJ ZATVOREN / CASE CLOSED** i
tematske boje za šest postojećih ishoda. Telefon i dalje prikazuje
dozvoljeni završni pregled uloga i lični ishod. Domaćin koristi
postojeći povratak u lobi i start revanša. Korisnik je potvrdio završni izgled u vizuelnom pregledu etape I.

## Dorade pre etape I

Preostale sistemske poruke o neuspešnoj potvrdi i greškama u lobiju
koriste Investigation dijalog. Uspešno slanje noćne akcije ili glasa
i potvrda jutarnjeg rezultata ostaju vidljivi u fazi kao tematske poruke.

Telefon i Cinema Party TV koriste jedan završni spisak učesnika.
Mobilni završni API dodaje `finalTeam` i `finalStatus` u postojeći zapis
uloga. TV objavljuje samo nadimak, završnu ulogu, tim i status u polju
`finalDossiers`, isključivo u `GAME_OVER`. Kod revanša novo stanje
uklanja završne dosijee, a pri osvežavanju TV sesije završnica se čita
od servera za odgovarajući `gameId`.

Završni dosije prikazuje centrirano ime i naziv uloge u boji završnog
tima. Crveni X označava eliminaciju, a mali simbol izlaza dobrovoljni
odlazak. Čitači ekrana i dalje dobijaju tekstualni opis završnog
statusa. TV zadržava mrežu od tri, četiri ili pet kolona prema broju
učesnika. Mobilni prikaz se skroluje, a kontrole revanša i glavnog
menija dostupne su pre spiska.

Prošlo je 654 backend, 158 mobilnih i 15 TV testova, uz TypeScript,
ESLint, TV build i Expo export za iOS, Android i web. Chrome provere nad
lokalnim JAR-om potvrdile su završne dosijee sa šest i 20 učesnika na
oba jezika, odsustvo kompletnog spiska u aktivnim fazama, osvežavanje
TV sesije i uklanjanje završnih podataka pri povratku u lobi. Dodatna
Chrome provera rasporeda pokrila je 4, 6, 12, 16 i 20 dosijea na 720p,
1080p i 4K. Korisnik je potvrdio izgled ovih dorada u vizuelnom pregledu 11/11. Fizički pregled ostaje otvoren.

## Objedinjena automatizovana regresija

- 156 mobile testova, 635 backend testova, 15 TV testova i 20 Python
  testova. Backend provera TV projekcije parametrizovana je za svih 19
  uloga. Mobilni test završnice pokriva svih šest ishoda na oba jezika.
- TypeScript, ESLint, TV build, Expo export za iOS, Android i web i
  `git diff --check` prošli su. Provereni JAR sadrži TV stranicu i
  svih 199 audio resursa.
- Standardna HTTP matrica završila je 12/12 CLASSIC i EXTENDED partija.
  CUSTOM provere pokrile su validaciju, start, tajne uloge, oba skupa
  opcija faza i revanš. HTTP audio provera pokrila je dozvole, redosled
  komandi, saglasnost, otkazivanje i predaju zvuka.
- Chrome TV regresija nad JAR-om pokrila je stvarnu CUSTOM partiju,
  Controller Mode, odbrojavanje, mrežni oporavak, revanš, oba jezika,
  preuzimanje TV zvuka i njegov povratak na podoban rezervni uređaj.
  Zasebne CLASSIC i EXTENDED TV partije prošle su do završnice,
  uz proveru javnog tajmera, privatnosti i ručne deaktivacije TV-a.
- Dve stvarne mobilne sesije u Chrome-u, na srpskom i engleskom,
  prošle su CLASSIC partiju do pobede grada i revanša sa novim
  `gameId`. Provereni su čuvanje CUSTOM vremena i uloga i očuvanje
  nepredatog glasa pri otvaranju podešavanja. Sačuvani su snimci
  produkcijskih ruta i faza, uključujući završnicu na oba jezika.

## Objedinjeni fizički pregled D–H

Za završnu proveru koristi [kratku fizičku checklistu kandidata](RELEASE_NOTES_V0_5_0_ALPHA.md#otvorene-fizičke-provere). Ispod ostaje istorijski plan za pojedinačne etape D–H.

Koristi [LAN komande etape D](V0_5_MOBILE_LOBBY.md#fizička-lan-provera)
za backend, Expo Go, Chrome TV i simulirane igrače. Fizičke provere
u nastavku su otvorene.

1. Kreiraj sobu na telefonu i dodaj pet botova. Proveri deljenje koda,
   pridruživanje na drugom telefonu, dosijee, prenos domaćinstva i
   čitljivost na uskom ekranu.
2. U **Podesi partiju** proveri CLASSIC, EXTENDED i CUSTOM. U CUSTOM
   otvori uloge i vreme, promeni više vrednosti, otkaži jednu sekciju i
   sačuvaj drugu. Proveri neutralno ograničenje pri promeni kapaciteta.
3. Bez TV-a odigraj celu partiju. Pri otkrivanju, tokom noći i jutra,
   proveri privatni sadržaj. Proveri nepredatu metu, potvrdu akcije,
   odbrojavanje, javne ishode, preskakanje, glasanje i revanš.
4. Upari TV i ponovi ključne faze u Controller Mode-u. Proveri da se
   meta i glas čuvaju pri otvaranju podešavanja, promeni jezika i
   prekidu TV veze. Na TV-u proveri odsustvo privatnih podataka.
5. Uz audio podršku reprodukuj javni zvuk na telefonu i zatim na TV-u.
   Proveri fallback, bez čujnog dupliranja, kao i da li se lične
   vrednosti i jezik čuvaju posle izlaska i povratka u aplikaciju.
6. Proveri sledeću partiju bez ponovnog unosa koda. Pregledaj kraj
   partije na oba jezika, povratak domaćina u lobi i povratak igrača
   na početni ekran. Ponovi osnovne kontrole na Androidu kada je
   uređaj dostupan.
