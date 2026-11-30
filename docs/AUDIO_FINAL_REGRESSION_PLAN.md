# Etapa I — završna regresija v0.4 audio sistema

Plan je pripremljen nakon etape H. Očekivanja u tabelama su kriterijumi
prolaza. Fizičko testiranje pokreće se tek u etapi I.

## Ponovna upotreba potvrđenih rezultata

C je potvrdila izolovani iOS pilot. E je potvrdila 19/19 provera efekata
i vibracija, F 14/14 provera naratora i prihvatljivost 159 aktivnih klipova,
G 27/27 provera podešavanja, a H 34/34 provera prenosa i oporavka na dva
iPhone-a. U I ponoviti kratke end-to-end uzorke na kandidatu za izdanje.
Punu matricu pojedinačne funkcije ponoviti kada se njen put reprodukcije
promenio, kada ciljna platforma tek ulazi u obuhvat ili kada uzorak padne.
[Potvrđeni rezultati](../MANUAL_TEST_PLAN.md)

## Uslovi i matrica

Zabeležiti Git hash, tip izvoza, model uređaja, OS i browser, broj
učesnika i LAN uslove. Koristiti odvojene sesije. Standardni backend
koristiti za nedeterminističke kompletne igre, a Role Testing za
kontrolisane ishode i uloge. [Komande i kontrolisane postave](AUDIO_RECOVERY_TEST_PLAN.md)

| Provera | Izvršenje i očekivanje |
| --- | --- |
| CLASSIC | Odigrati kompletnu partiju kroz lobi, noć, diskusiju, glasanje i završnicu. Proveriti muzičke scene, ambijent, SFX, vibracije, govorne najave i nepromenjene rokove. |
| EXTENDED | Odigrati kompletnu partiju, uključujući mafijaški međukrug. Javni zvuk prati jednu logičku noć, uz zaštitu privatnih akcija i bez dodatne noćne najave. |
| CUSTOM | Proveriti kratak i dug rok, opcije preskakanja i otkrivanje uloga. Pri kratkim rokovima ostaje važeća scena, a zastarela najava se odbacuje. |
| Muzika i ambijenti | Proveriti promenu scene, spoj dugih petlji, nezavisno utišavanje i povratak u tekuću scenu. |
| Efekti, vibracije i lokalne preference | Uzorkovati javne prelaze i lokalne kontrole. Proveriti 0/100%, odvojene prekidače, reset, ponovno pokretanje i odsustvo privatnog zvuka i vibracija. |
| Narator i sobne preference | Proveriti srpski i engleski u igri, promenu jezika između rečenica, ducking i vraćanje nivoa. Domaćin upravlja jezikom i predlogom, a saglasnost i jačine zadržavaju svoj opseg. |
| Završnice | Na kontrolisanim postavama proveriti MAFIA, TOWN, SERIAL_KILLER, JESTER, EXECUTIONER i DRAW. Oba jezika moraju koristiti odgovarajući javni ishod i muzičku temu. Ponovo preslušati klipove samo ako se izvor promenio ili se pojavi greška. |
| Revanš i više partija | Ista soba kroz najmanje tri uzastopne partije. Proveriti novi gameId, očuvanje sobnog jezika i lokalnih preferenci, zaustavljanje starog reda i svežu reprodukciju. |
| Privatnost 19 uloga | Osloniti se na automatizovanu matricu svih uloga i kontrolisane noćne scenarije. Na uređajima uzorkovati mafijaški međukrug, tajne izbore, privatne nalaze i promene uloga. U slučaju sumnje proširiti proveru na svaki relevantan par uloga. |
| Sinhronizacija i oporavak | Ponoviti ključni prenos tokom muzike i govora, prekid mreže bez potvrde i zaključavanje. Istorijske najave se ne ponavljaju i samo jedan zvučnik reprodukuje javni zvuk. |
| Duga partija i resursi | U najmanje jednoj dužoj partiji sa više krugova zabeležiti memoriju i broj aktivnih plejera pri ulasku, posle više prelaza, pri revanšu i nakon napuštanja sobe. Ponoviti kroz tri partije. Očekivanje je oslobađanje starih plejera i odsustvo trajnog rasta broja plejera ili memorije kroz ponavljanja. |

## Android i web

Prvo testirati lokalnu reprodukciju na fizičkom Android uređaju i u
browseru uz postojeće zaštite. Android provera uključuje audio fokus,
pozadinu, zaključavanje, povratak i prekid mreže. Browser provera
uključuje eksplicitni korisnički gest, odbijeno pokretanje, promenu
taba, skriveni tab i brz povratak. Proveriti da igra, prikaz i privatnost
rade i kada zvuk ostane nedostupan.

Za eventualno uključivanje javnog zvuka potrebna je zasebna odluka
na osnovu fizičkih rezultata. U kontrolisanom testu kandidat mora
početi tek uz saglasnost, spremnost i važeću dozvolu, prestati pre
preuzimanja drugog uređaja pri gubitku fokusa, pozadini, skrivenom tabu
i isteku, i obnoviti samo aktuelnu scenu. Čujno preklapanje, zaostali
zvuk ili ponovno čitanje starog događaja blokiraju uključivanje na datoj
platformi. Izvoz paketa sam ne potvrđuje fizičku reprodukciju.

## Kriterijumi spremnosti za izdanje

- Kompletni backend, frontend, Python i relevantni HTTP testovi prolaze,
  zajedno sa TypeScript-om, ESLint-om, Expo exportom i proverom paketa.
- Kandidat za izdanje prolazi kompletnu igru u sva tri režima, svih
  šest završnica, revanš, fizički uzorak privatnosti i regresiju resursa.
- Javni zvuk ne menja tok ili rokove igre. U podržanim fizički proverenim
  scenarijima nema preklapanja ni istorijske najave.
- Aktivni audio katalog, veličina i atribucije odgovaraju izdanju.
  Dokumentacija navodi potvrđene platforme, otvorene scenarije i zaštite
  koje važe za nepodržanu javnu reprodukciju.
- Za eventualne neuspehe posebno se odlučuje da li blokiraju izdanje.
  Prelaz u J i objava izdanja zahtevaju odobrenje korisnika.
