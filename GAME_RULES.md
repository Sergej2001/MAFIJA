# Pravila igre MAFIJA

## Implementirano u v0.1.0-alpha

Server je autoritet za raspodelu uloga, dozvoljene akcije, rokove, promene faza i pobedu. Soba prima 4–20 igrača. Uloge pripadaju timovima MAFIA (mafija), TOWN (grad) i NEUTRAL (neutralni). Obični mafijaši i civili mogu se ponavljati. Svaka specijalna uloga pojavljuje se najviše jednom u početnoj raspodeli, a Luda je jedina postojeća neutralna uloga.

### Raspodela

| Broj igrača | Ukupan broj članova mafije |
|---|---|
| 4–6 | 1 |
| 7–10 | 2 |
| 11–14 | 3 |
| 15–18 | 4 |
| 19–20 | 5 |

Oba režima imaju Detektiva od 4 i Doktora od 5 igrača. EXTENDED dodaje Kurvu i Telohranitelja od 8, Ludu od 10 i Gradonačelnika od 11 igrača. Kurva zauzima mesto jednog običnog mafijaša. Ostala mesta popunjavaju civili. Server nasumično raspoređuje uloge među igračima.

### Osam postojećih uloga

| Tim | Uloga | Ponašanje u trenutnoj verziji |
|---|---|---|
| Mafija | Mafijaš (`MAFIOSO`) | Glasa za živu metu van mafije u zajedničkom napadu. Živi članovi mafije vide glasove saigrača. |
| Mafija | Kurva (`SILENCER`) | Glasa u zajedničkom napadu i može ućutkati bilo kog živog igrača, uključujući sebe i saigrače. Ućutkivanje važi za narednu diskusiju ako meta preživi. Detektiv dobija negativan nalaz dok je uloga Kurva. Server na početku nasumično bira partnera među običnim mafijašima. Kada partner više nije živ, server svodi ulogu na Mafijaša, pa sledeće istrage daju pozitivan nalaz. |
| Grad | Civil (`CIVILIAN`) | Noću može označiti drugog živog igrača kao sumnjivog. Ta akcija ne utiče na razrešenje noći. |
| Grad | Doktor (`DOCTOR`) | Bira živog igrača, uključujući sebe. Ako je taj igrač meta mafije, sprečava napad i Telohranitelj se ne žrtvuje. |
| Grad | Detektiv (`DETECTIVE`) | Bira drugog živog igrača. Dobija privatan binarni mafijaški nalaz prema ulozi u trenutku istrage, pre napada i promene uloge Kurve. |
| Grad | Telohranitelj (`BODYGUARD`) | Bira drugog živog igrača. Kada je taj igrač meta mafije i Doktor ga nije zaštitio, Telohranitelj gine umesto njega. |
| Grad | Gradonačelnik (`MAYOR`) | Ima dvostruki eliminacioni glas, uključujući glas za preskakanje eliminacije. Pri preskakanju diskusije ima jedan glas. Noću može označiti sumnjivog igrača kao Civil. |
| Neutralni | Luda (`JESTER`) | Pobeđuje ako je eliminisana dnevnim glasanjem. Noću može označiti sumnjivog igrača kao Civil. |

### Tok partije i ishodi

Otkrivanje uloga traje do potvrde svih igrača ili do 30 sekundi. Noć se bira paralelno. Igrači mogu promeniti izbor pre isteka roka od 30 sekundi. Mafija napada metu sa najviše glasova. Ako je prvo mesto izjednačeno, server otvara novi krug od 30 sekundi među izjednačenim metama, čisti prethodne mafijaške glasove i zadržava ostale akcije. Bez važećih mafijaških glasova nema napada. Server sada razrešava samo jedan mogući mafijaški napad po noći.

Jutarnji rezultati traju do potvrde svih živih ili do 15 sekundi. Diskusija traje 60, 120 ili 180 sekundi. Stroga većina živih može da je preskoči, svaki živi ima jedan glas, uključujući ućutkane. Eliminaciono glasanje traje 30 sekundi. Živi mogu glasati za drugog živog igrača ili za preskakanje eliminacije. Najveći jedinstveni zbir za igrača donosi eliminaciju. Izjednačenje na vrhu, pobeda opcije preskakanja ili izostanak glasova ostavljaju sve igrače žive. Rezultati glasanja traju 10 sekundi.

Server proverava pobedu posle prikaza jutarnjih ili izbornih rezultata. Eliminisana Luda ima prioritet ako je izglasana. Bez živih igrača ishod je nerešen. Grad pobeđuje bez živih mafijaša. Mafija pobeđuje kad broj živih mafijaša dostigne broj ostalih živih, uključujući Ludu. Timski rezultat navodi članove pobedničkog tima prema njihovim trenutnim ulogama, uključujući eliminisane.

Javni podaci o sobi sadrže status igrača, dok privatni snimak sesije daje sopstvenu ulogu i dozvoljene podatke o mafijaškim saigračima. Detektivski nalaz je dostupan preko autentifikovanog endpointa i pripada igraču koji ga je dobio. Prikaz sopstvene uloge i akcija zavisi od servera.

## Status implementacije v0.2.0-alpha

Backend i mobilni klijent podržavaju **Čistača, Falsifikatora, Doušnika,
Novinara, Hipnotizera, Tamničara, Šerifa, Serijskog ubicu, Dželata, Sveštenika i Mimica** u kontrolisanim
testnim postavkama. Automatska raspodela u CLASSIC i EXTENDED i dalje koristi
originalnih osam uloga. Svih 19 uloga je implementirano, a nove uloge su
dostupne kroz izolovani razvojni simulator. Ovo izdanje je namenjeno
lokalnoj LAN mreži i nije spremno za javnu online distribuciju. CUSTOM
nije implementiran i planiran je za v0.3.0-alpha.

U postavci sa novim ulogama oba dodatna kruga mafijaškog glasanja
čuvaju i zaključavaju ostale odluke. Svaki igrač može posle ponovnog
povezivanja da vidi svoje prihvaćene zaključane izbore. Kurvin partner može biti bilo koji drugi član
mafije. Server razrešava prikrivanje, falsifikovanje i privatne nalaze
pre primene noćne eliminacije. Doušnik vidi stvarnu ulogu mete ujutru i
može ponovo pročitati svoje nalaze kroz privatni prikaz uloge do kraja
partije. Revanš započinje novu istoriju nalaza.

Novinar bira dve različite žive mete u jednom zahtevu i menja izbor
samo slanjem drugog validnog para pre isteka roka. Nepotpun ili nevažeći
par ne menja prethodno sačuvan izbor. U dodatnom mafijaškom glasanju
može ponovo učitati zaključani par. Server poredi stvarno članstvo u
timovima pre eliminacija i promena uloga. Na primer, Mafijaš i Kurva
daju rezultat „Pripadaju istom timu.“ i kada je Mafijaš prikriven.
Privatni jutarnji nalaz i istorija pripadaju samo Novinaru, čak i nakon
eliminacije ili ponovnog povezivanja. Revanš započinje praznu istoriju.

Server primenjuje hipnozu i zatvaranje na prvom noćnom roku, pre
brojanja mafijaških glasova. Zaključani ishod blokada važi i tokom
dodatnog kruga. Zatvaranje isključuje mafijaški glas, sprečava aktivne
noćne akcije mete i štiti je od mafijaškog napada pre Doktora i
Telohranitelja. Samo uspešno zatvaranje ograničava izbor iste mete
sledeće noći. Izabrane mete blokada vidljive su samo vlasnicima akcija.

Igrač čiji je validan noćni izbor ili mafijaški glas blokiran dobija
privatno obaveštenje tokom jutarnjih rezultata. Poruka glasi „Tvoja noćna
sposobnost je blokirana.“ odnosno „Your night ability was blocked.“
Obaveštenje je dostupno i posle ponovnog povezivanja u istoj jutarnjoj
fazi. Poruka ne navodi vrstu blokade ni izvršioca. Igrač bez validnog
izbora ne dobija obaveštenje. Obaveštenje je ograničeno na odgovarajuću
jutarnju fazu, rundu i partiju. Javni odgovori i WebSocket ga ne prenose.

Šerifov izbor može da se povuče dok traje prvi noćni rok. Šerif i
Serijski ubica šalju nezavisne napade. Server grupiše obične napade po
meti, primenjuje zaštite propisanim redosledom, zatim odjednom evidentira
jedinstvene eliminacije. Jutarnji rezultat prikazuje eliminisane igrače
bez izvora ili uzroka smrti. Pobeda se proverava nakon celog događaja uz
postojeće faze prikaza rezultata. Privatna kartica Serijskog ubice pri
ponovnom povezivanju prikazuje stanje štita te partije. Samo vlasnik
dobija jedno privatno obaveštenje tokom jutarnjih rezultata runde u
kojoj je štit potrošen, uključujući povratak u tu jutarnju fazu.
Poruka ne navodi izvor, vrstu ni broj napada. Ako Tamničar ili Doktor
zaustave napad i štit ostane dostupan, obaveštenje se ne prikazuje.
Javni API i WebSocket ne prenose stanje štita ili obaveštenje.

Dželat dobija tajnu metu iz grada pre otkrivanja uloga. Samo njegova
autentifikovana sesija dobija ID mete. Noćna smrt mete menja ulogu u
Ludu tek pošto su obrađene sve eliminacije i samo ako Dželat preživi.
Jutarnja poruka o transformaciji vezana je za njegovu sesiju, partiju
i rundu. Na kraju partije javno se prikazuju početna i konačna uloga
svakog igrača, uz očuvanu privatnost tajnih meta i nalaza.

Sveštenik bira prethodno eliminisanog igrača. Server troši sposobnost
tek kada oživljavanje uspe. Ujutru odvojeno prikazuje eliminisane i
oživljene, a oživljeni igrač i Sveštenik dobijaju svoja privatna
obaveštenja. Ista sesija oživljenog igrača vraća se u aktivnu igru.
Javni odgovor ne navodi ko je oživljavanje izvršio.

Mimicov potvrđeni izbor zaključava se na prvom noćnom roku. Bez
validnog izbora server bira nasumičnu validnu metu. Izbor se razrešava
i ako je Mimic blokiran. Transformacija koristi ulogu iz evidencije
konkretne smrti i trenutno stanje njenih trajnih sposobnosti, nakon
oživljavanja i pre provere pobede. Dnevna transformacija ima privatno
obaveštenje u rezultatima glasanja. Potrošene sposobnosti, partnerstvo
Kurve i relevantno ograničenje Tamničara prenose se uz ulogu. Istorija
privatnih istraga ostaje vezana za prvobitnog primaoca.

## Usvojena pravila proširenja na 19 uloga (v0.2.0-alpha)

Katalog se proširuje sa 8 na 19 uloga. Početna raspodela za 4–20 igrača može ponavljati običnog Mafijaša i Civila. Svaka specijalna uloga može se pojaviti najviše jednom, a neutralni tim ima najviše jednog igrača pri početnoj raspodeli. Sposobnosti uloga su fiksne. Sve noćne odluke biraju se paralelno. CLASSIC i EXTENDED za sada koriste postojeću raspodelu, pravila i balans.

### Mafija, šest uloga

Svaka mafijaška uloga učestvuje u zajedničkom mafijaškom napadu, uključujući sve specijalne uloge.

1. **Mafijaš** zadržava zajednički mafijaški napad.
2. **Kurva** zadržava pravo da ućutka sebe i druge žive igrače, uključujući članove mafije. Detektiv je vidi kao igrača van mafije. Partner može biti bilo koji drugi član mafije. Posle smrti partnera postaje običan Mafijaš.
3. **Hipnotizer (`HYPNOTIST`)** svake noći bira živog protivnika i blokira mu noćnu sposobnost. Članovi mafije nisu validne mete.
4. **Čistač (`CLEANER`)** svake noći bira drugog živog mafijaša. Detektiv iste noći dobija negativan nalaz za tu metu. Čistač ne može prikriti sebe.
5. **Falsifikator (`FRAMER`)** svake noći bira živog igrača van mafije. Detektiv iste noći dobija pozitivan nalaz za tu metu.
6. **Doušnik (`INFORMANT`)** svake noći bira živog protivnika i privatno saznaje njegovu stvarnu ulogu, uključujući neutralne uloge.

### Grad, devet uloga

7. **Civil** zadržava postojeću akciju označavanja sumnjivog igrača.
8. **Doktor** zadržava postojeći izbor mete i štiti je od svih običnih napada tokom iste noći.
9. **Detektiv** zadržava izbor jedne mete i privatni binarni nalaz. Čistač i Falsifikator mogu promeniti nalaz prema pravilima svojih uloga.
10. **Telohranitelj** žrtvuje sebe da zaštiti metu. Njegova zaštita obuhvata i više napada usmerenih na istu metu tokom te noći.
11. **Gradonačelnik** zadržava dvostruki eliminacioni glas.
12. **Šerif (`SHERIFF`)** može svake noći pokušati napad na jednog drugog živog igrača. Ako je meta stvarno u mafiji, napad se razrešava uz odgovarajuće zaštite. Ako meta nije u mafiji, Šerif umire, a meta ne strada od njegovog pokušaja. Doktor ne može sprečiti tu kaznenu smrt.
13. **Novinar (`JOURNALIST`)** bira dva različita živa igrača, isključujući sebe. Privatno saznaje samo da li su iz istog ili različitih timova. Detektivsko prikrivanje Kurve, Čistač i Falsifikator ne utiču na nalaz.
14. **Tamničar (`JAILOR`)** može zatvoriti drugog živog igrača, ali ne istu osobu dve uzastopne noći. Zatvoreni igrač je zaštićen od spoljašnjih napada i ne može izvršavati noćne akcije. Zatvaranje mafijaša blokira pojedinca, pa ostali mafijaši mogu glasati. U direktnom sukobu sa Hipnotizerom prednost ima Tamničar.
15. **Sveštenik (`PRIEST`)** može jednom u partiji oživeti prethodno eliminisanog igrača iz bilo kog tima. Ne može oživeti sebe ni igrača koji je umro te noći. Oživljeni zadržava ulogu i stanje potrošenih sposobnosti. Ako je njegovu specijalnu ulogu preuzeo Mimic, vraća se kao običan član svog tima.

### Neutralni, četiri uloge

16. **Luda** pobeđuje sopstvenom eliminacijom dnevnim glasanjem.
17. **Serijski ubica (`SERIAL_KILLER`)** može svake noći nezavisno napasti jednog drugog živog igrača. Pobeđuje kao poslednji živi igrač. Automatska jednokratna zaštita pokriva sve obične napade tokom prve noći kada bi inače bio eliminisan. Posle te noći zaštita je potrošena.
18. **Dželat (`EXECUTIONER`)** na početku dobija nasumičnog pripadnika grada kao tajnu metu. Pobeđuje i završava partiju ako, dok je živ, doživi da meta bude eliminisana dnevnim glasanjem. Ako meta umre noću dok je Dželat živ, on postaje Luda. Smrt trajno gasi njegov poseban cilj. Ako oživi, vraća se kao Civil.
19. **Mimic (`MIMIC`)** prve noći bira drugog živog igrača bez uvida u njegovu ulogu. Ako izostane izbor, server mu nasumično dodeljuje validnu metu. Nakon smrti mete, živi Mimic preuzima njenu ulogu, tim i stanje potrošenih jednokratnih sposobnosti. Prelaskom u mafiju dobija odgovarajuće privatne podatke o saigračima. Ako partija završi pre transformacije, Mimic gubi.

### Redosled razrešavanja noći

1. Blokiranje sposobnosti.
2. Prikrivanje i falsifikovanje identiteta.
3. Zaštite.
4. Istrage.
5. Napadi.
6. Oživljavanje.
7. Promene uloga i timova.
8. Konačna provera pobednika.

Validna i neblokirana akcija izvršava se i kada njen izvršilac umre te noći. Pojedinačni rezultati istrage pripadaju isključivo igraču koji ih je dobio. Server ih isporučuje kroz autentifikovan privatni odgovor. Javno stanje, WebSocket obaveštenja i privatni odgovori drugih igrača, uključujući domaćina i mafijaške saigrače, ne sadrže te nalaze. Otkrivanje uloge nakon smrti ne obuhvata nalaze istrage.

### Pobednici

- Luda i Dželat završavaju partiju svojim posebnim pobedama iz dnevnog glasanja, uz prioritet nad običnom timskom pobedom. Ako oboje ispune uslov istom eliminacijom, samo Luda pobeđuje.
- Mafija pobeđuje sa najmanje polovinom živih igrača ako nema živog Serijskog ubice.
- Grad pobeđuje kada nema živih mafijaša ni živog Serijskog ubice, uključujući slučaj kada je samo Luda živa.
- Serijski ubica pobeđuje kao poslednji živi igrač.
- Transformisani Mimic koristi uslov za pobedu preuzete uloge.
- Ako nema živih igrača i nije ostvarena posebna pobeda, ishod je nerešen.
- Konačna timska provera sledi posle oživljavanja i transformacija i koristi ažurirano stanje živih i njihovih timova.

## Planirana podešavanja režima CUSTOM

Domaćin bira od jednog do `⌊(broj igrača − 1) / 2⌋` člana mafije. Preostala mesta pripadaju gradu, uz opcioni neutralni slot koji zauzima jedno mesto grada. Uvek mora ostati bar jedno mesto za grad. Specijalne uloge mogu biti isključene, opcione ili obavezne. Samo domaćin menja podešavanja dok je soba u statusu `WAITING`. Server proverava izvodljivost prema stvarnom broju igrača pri pokretanju. CLASSIC i EXTENDED zadržavaju postojeći balans i pravila.

| Faza | Dostupna trajanja u sekundama |
|---|---|
| Noćne akcije | 15, 30, 45, 60 |
| Diskusija | 60, 120, 180, 300 |
| Eliminaciono glasanje | 15, 30, 45, 60 |
| Dodatno mafijaško glasanje | 30, fiksno po krugu, najviše dva kruga |
| Otkrivanje uloga | 30, fiksni maksimalni rok |
| Jutarnji rezultati | 15, fiksni maksimalni rok |
| Rezultati eliminacionog glasanja | 10, fiksno |

Otkrivanje uloga i jutarnji rezultati i dalje mogu da se završe ranije kada server primi sve potrebne potvrde. Otkrivanje uloga pri smrti je podesivo. Završni prikaz navodi početne i konačne uloge svih igrača. Privatni nalazi i tajne mete ostaju privatni.

Pravila generisanja kombinacije i validacije su u [odluci 9](#9-custom-raspodela-i-otkrivanje-uloga).

## Tehnička analiza buduće implementacije

| Oblast | Trenutna implementacija i predloženi zahvat |
|---|---|
| Raspodela i podešavanja | `RoleAssignmentService` generiše fiksne kompozicije, a `GameMode` i `RoomSettings` predstavljaju dva režima, kapacitet i diskusiju. Za CUSTOM treba proširiti `CreateRoomRequest`, `UpdateRoomSettingsRequest` i `RoomResponse`, proveravati izvodljivost kombinacije prema stvarnom broju igrača pri pokretanju i zadržati proveru domaćina i statusa sobe u servisima. Odabranu raspodelu čuvati privatno u partiji. |
| Stanje igrača i uloge | `GameState` beleži događaje smrti i oživljavanja sa rundom, fazom, ulogom i timom. Odvojeno čuva početne i trenutne uloge, privatne mete, ograničenja zatvaranja i potrošene jednokratne sposobnosti. Trenutni fiksni `silencerPartnerId` i promena uloge prema tom partneru treba prilagoditi dinamičkom nosiocu i partnerstvu. |
| Izbor akcija | `ParallelNightState` čuva pojedinačne mete postojećih akcija i atomske parove za Novinara. `ParallelNightRulesService` i `ParallelNightActionService` treba proširiti na različit broj meta, noćne i trajne uslove, opcione izbore i validne prethodno eliminisane mete. Model akcije, `ParallelNightActionRequest` i `ParallelNightResponse` treba da prenesu izbor svih meta, važeće opcije i stanje izbora. Sačuvati autentifikaciju i provere `gameId`, runde i kruga mafijaškog glasanja. Ne izlagati tuđe blokade kroz listu akcija dok izbor traje. |
| Razrešenje | `ParallelNightResolutionService` koristi isti snimak živih učesnika i uloga za privatne istrage i višestruke napade. `NightAttackResolution` grupiše obične napade i primenjuje zaštite pre jedinstvenih eliminacija. Pod postojećom bravom sobe server evidentira eliminacije, primenjuje oživljavanje, razrešava transformacije i zatim proverava partnerstvo Kurve. Server zamrzava blokade odvojeno pre brojanja mafijaških glasova i izuzima blokirane glasače u svakom krugu. `GameScheduler`, noćno stanje i `DayState` treba da koriste rokove podešene za tekuću partiju, uz očuvanje fiksnih rokova u postojećim režimima. |
| Dnevni događaji i pobeda | `DayPhaseService` danas direktno menja status izglasanog i proverava pobedu nakon prikaza rezultata. Dnevni i noćni ishodi dele obradu transformacija kroz `RoleTransitions`. `WinConditionService`, `Winner`, `GameResult` i `GameResultResponse` treba proširiti za nove ishode i privatne uslove. Uzrok eliminacije i uloge u trenutku događaja treba sačuvati za posebne pobede. |
| Privatnost i API | `GameService`, `PrivateRoleResponse` i `SessionSnapshotResponse` treba da osvežavaju ulogu, tim i dozvoljene privatne podatke po transformaciji i povratku. `NightGameService` zadržava postojeći binarni detektivski odgovor i pruža vlasniku autentifikovan pristup istoriji nalaza Doušnika i Novinara po rundama. Budući tipovi istrage proširuju taj obrazac. Proveru prava vezati za primaoca i dogovorenu dostupnost nakon smrti ili promene uloge. `NightResult` i jutarnji DTO već odvojeno prenose smrti i povratke. Podesivo otkrivanje uloga ostaje deo planiranog CUSTOM režima. |
| Mobilni klijent | Proširiti tipove u `mobile/src/types`, API servise i srpske i engleske prevode. `NightActionView` i `useParallelNight` već podržavaju Novinarov izbor dve mete i mafijaške opcione akcije. Buduća proširenja treba da obuhvate i dozvoljene eliminisane mete. `RoomContext` i ekran partije treba da osveže sopstvenu karticu, nalaze i akcije po promeni uloge, partije ili statusa. `DayResultsView` i završni prikaz treba da prikažu nove ishode. Kreiranje sobe i lobi treba da dobiju CUSTOM podešavanja, odnosno prikaz autorizovanih opcija domaćinu. |
| Testovi i simulatori | Zadržati regresije za CLASSIC i EXTENDED u testovima raspodele, paralelne noći, rokova, dnevnog glasanja, pobede, privatnosti i revanša. Dodati determinističke scenarije za konflikte sposobnosti, više napada, ponovljene smrti, promenu tima i proveru starih zahteva nakon promene uloge ili partije. Pokriti slanje ponovljenih zahteva za jednokratne akcije i ponovno povezivanje posle promene tima. HTTP testirati privatnost iz perspektive cilja, drugog igrača i domaćina. `simulate_players.py` treba da čita oblik akcija, a `simulate_full_game.py` da testira CUSTOM, privatne nalaze, posebne pobede i povratak u aktivnu igru. Zadržati postojeću matricu i proveriti mobilni izbor meta, osvežavanje uloge i tok gledalac–igrač. |

## Usvojene odluke za granične slučajeve

Ova pravila opisuju proširenje i planirani CUSTOM. Scenariji u nastavku daju očekivanja za buduće automatizovane testove.

### 1. Oživljavanje i ponovna smrt

Svaka smrt je zaseban interni događaj sa rundom, ulogom i svim uzrocima koji su primenjeni. Uzroci se ne iznose kroz korisničke odgovore ili poruke. Proveravaju se svi tada važeći efekti smrti, a izvršeni jednokratni efekti ostaju izvršeni. Oživljeni Dželat postaje Civil i trajno gubi poseban cilj. Po povratku igrač zadržava već dobijene privatne nalaze i stanje potrošenih sposobnosti prema pravilima svoje uloge. Objavljeno otkrivanje uloge ostaje istorijski podatak. Ućutkivanje važi samo za diskusiju kojoj pripada. Jutarnji rezultat odvojeno navodi smrti i povratke.

**Scenariji**

- Dželat umre, oživi kao Civil, pa njegova bivša meta bude izglasana. Dželatov poseban ishod se ne dodeljuje. Taj igrač može pobediti kao član grada.
- Ana umre prve noći i vrati se druge, dok Boris iste noći umre. Drugi jutarnji rezultat prikazuje Anin povratak i Borisovu smrt. Kad Ana kasnije ponovo umre, beleži se nova smrt, a Mimic koji je već preuzeo njenu ulogu ne transformiše se ponovo.
- Oživljeni Detektiv vidi svoje ranije nalaze. Ućutkivanje iz završene diskusije se ne vraća, a prethodno javno otkrivena uloga ostaje vezana za tadašnju smrt.

### 2. Napadi i zaštite

Obični napadi su zajednički mafijaški napad, napad Serijskog ubice i napad Šerifa na pravog člana mafije. Za svaku metu zajedno razrešiti sve obične napade po redosledu **Tamničar → Doktor → lični štit Serijskog ubice → Telohranitelj**. Ranija uspešna zaštita sprečava aktiviranje kasnije. Štit se može potrošiti samo jednom i tada pokriva sve obične napade na tu metu te noći. Aktivirana zaštita Telohranitelja pokriva sve obične napade na njegovu metu te noći uz jednu žrtvu.

Kaznena smrt Šerifa i žrtva Telohranitelja zaobilaze sve zaštite. Validna zaštita Telohranitelja se primenjuje i kada je on zasebna meta napada. Za jednog igrača beleži se jedna smrt i kada postoji više uzroka.

**Scenariji**

- Zatvoreni Serijski ubica je lečen i napadnut. Preživljava zahvaljujući zatvoru i zadržava lični štit. Bez zatvora, ali uz lečenje, štit takođe ostaje netaknut.
- Mafija i Serijski ubica napadnu Anu. Samo je Telohranitelj čuva, Doktor leči Telohranitelja. Ana preživljava oba napada, Telohranitelj gine.
- Telohranitelj i njegova meta zasebno su napadnuti. Njegova validna zaštita spasava metu, a njegova smrt beleži se jednom.
- Šerif napadne Civila dok ima zaštitu Doktora i Telohranitelja. Šerif umire od kazne bez aktiviranja zaštita. Civil ne strada od tog pokušaja. Ako je Šerif blokiran, pokušaja i kazne nema.

### 3. Blokiranje i obavezni izbori

Hipnoza i zatvor blokiraju aktivne noćne akcije. Pasivni štit, dnevni uslovi pobede i transformacije zbog smrti ostaju na snazi. Izbor Mimicove mete je podešavanje cilja i ne može biti blokiran. Ako prve noći nema njegovog validnog izbora, server bira nasumičnu validnu metu. Bez validne mete Mimic ostaje netransformisan. Ostale akcije bez potpunog i validnog izbora do isteka roka preskaču se.

Sveštenik troši sposobnost tek po uspešnom oživljavanju. Neuspešan, blokiran ili dupliran zahtev ne troši dodatnu upotrebu. Samo stvarno zatvaranje ograničava metu u neposredno sledećoj noći.

**Scenariji**

- Hipnotisani Serijski ubica ne napada, ali njegov raspoloživi štit može sprečiti običan napad na njega.
- Mimic izabere živu Anu, pa istu noć bude zatvoren. Ana ostaje njegova meta. Ako Mimic izostavi izbor, server dodeljuje jednu validnu metu, kada postoji.
- Novinar ima samo jednu dozvoljenu metu. Po isteku roka nema istrage niti nasumične dopune. Blokirani Sveštenik može pokušati oživljavanje sledeće noći.
- Tamničar neuspešno pokuša da zatvori Anu. Sledeće noći je ponovo može izabrati. Posle uspešnog zatvaranja iste osobe, jedna noć pauze prekida zabranu.

### 4. Tamničar, Hipnotizer i mafijaško glasanje

Kada Tamničar i Hipnotizer izaberu jedan drugog, zatvaranje uspeva, a Hipnotizerova blokada i mafijaški glas se poništavaju. Ako Hipnotizer cilja Tamničara koji je izabrao treću osobu, hipnoza sprečava zatvaranje. Ako Tamničar cilja Hipnotizera koji je izabrao treću osobu, zatvaranje sprečava hipnozu. Kada obojica ciljaju treće igrače, obe akcije uspevaju.

Blokade i izbori ostalih noćnih akcija zaključavaju se po isteku prvog noćnog roka, pre brojanja, u partijama sa proširenim pravilima. Standardni CLASSIC i EXTENDED zadržavaju postojeću mogućnost menjanja ostalih akcija.

Posle redovnog glasanja dozvoljena su najviše dva dodatna kruga od po 30 sekundi. Ako drugi dodatni krug završi nerešeno ili bilo koji krug završi bez važećih glasova, mafija ne napada. Ostale validne akcije se razrešavaju. Brojač se resetuje svake noći i pri revanšu. Ograničenje važi za CLASSIC, EXTENDED i planirani CUSTOM.

Živi blokirani mafijaš tokom dodatnog glasanja dobija iste kandidate kao ostali mafijaši i može predati ili promeniti glas do roka. Server čuva i prikazuje predate mafijaške glasove, dok za stvarni rezultat broji samo neblokirane. Blokirani glas ne utiče na metu, izjednačenje ili izbor kandidata. Tokom noći odgovor ne označava blokadu ili izuzeti glas. Ujutru se primenjuje postojeće privatno obaveštenje.

**Scenariji**

- Tamničar i Hipnotizer ciljaju jedan drugog. Hipnotizer je zatvoren i njegov glas se ne računa. Ako Tamničar umesto toga cilja Doktora, Doktor nije zatvoren.
- Dva mafijaša biraju različite mete, a jedan je zatvoren. Važi samo glas drugog i nema dodatnog kruga. Kada neblokirani glasovi jesu izjednačeni, počinje krug od 30 sekundi i Tamničar tada ne može menjati izbor.
- Dva neblokirana mafijaša i u drugom dodatnom krugu biraju različite mete. Zatvoreni mafijaš predaje glas za jednu od njih. Treći glas se vidi među predatima, stvarni rezultat ostaje nerešen i Detektiv i dalje dobija svoj validni nalaz.

### 5. Mimic preuzima Kurvu

Mimic preuzima ulogu iz trenutka smrti i postojeće partnerstvo. Posle oživljavanja i promena timova proverava se da li je isti partner živ i u mafiji. Ako nije, Mimic postaje običan Mafijaš. Zamenski partner se ne dodeljuje, čak ni kada ima drugih živih mafijaša. Istovremene smrti beleže se prema istom stanju uloga.

**Scenariji**

- Kurva umre i Mimic preuzme njenu ulogu. Živi Hipnotizer ostaje partner novog nosioca uloge.
- Kurva i njen partner umru iste noći. Mimic preuzima Kurvu sa njenim partnerstvom i zatim postaje Mafijaš jer partner nije živ. Isto važi ako preuzimanjem postaje jedini živi mafijaš.

### 6. Povratak mafijaškog partnera

Završena konverzija Kurve u Mafijaša je trajna, uključujući konverziju transformisanog Mimica. Povratak partnera ne vraća Kurvu i ne dodeljuje novo partnerstvo. U istom razrešenju partnerstvo se proverava prema stanju posle oživljavanja i promena timova. Važeće partnerstvo može se naslediti samo ako specijalna uloga još postoji.

**Scenariji**

- Partner umre i Kurva postane Mafijaš. Posle partnerovog oživljavanja ona ostaje Mafijaš.
- U izolovanom testu redosleda, ako uloga Kurve i dalje postoji i njen partner je ponovo živ do provere partnerstva, Mimic nasleđuje validno partnerstvo. Ako je Kurva već u prethodnoj fazi bila pretvorena u Mafijaša, Mimic preuzima Mafijaša i povratak partnera to ne menja.

### 7. Pobeda posle smrti i promena timova

Server beleži smrti i moguće posebne dnevne pobede prema ulozi i uzroku u trenutku eliminacije. Zatim razrešava oživljavanje, transformacije i partnerstva, pa jednom proverava konačni ishod. Dnevno razrešenje primenjuje isti redosled bez oživljavanja. Posebne pobede imaju prednost nad timskim. Ako Luda i Dželat ispune uslov istovremeno, samo Luda pobeđuje. Timska pobeda pripada igračima prema konačnom timu, uključujući eliminisane članove tima. Ako je jedini živi igrač Luda, Grad pobeđuje. Ako nema živih i nema posebne pobede, rezultat je nerešen.

**Scenariji**

- Poslednji mafijaš umre, ali Mimic preuzme njegovu ulogu ili Sveštenik vrati ranije mrtvog mafijaša. Grad ne pobeđuje samo na osnovu prvobitne smrti.
- U izolovanom testu pravila pobede, Dželat i Luda ispune uslov istom eliminacijom. Rezultat sadrži samo Ludu. U regularnoj početnoj raspodeli postoji najviše jedan neutralni slot.
- Samo Luda preživi noć. Pobednik je Grad, bez posebne pobede Lude. Ako niko nije živ i nema posebne pobede, rezultat je nerešen.
- Mimic pređe u mafiju i kasnije pogine. Kada mafija pobedi, Mimic je među pobednicima kao član svog konačnog tima.

### 8. Mimic i prenos stanja

Mimic nasleđuje stanje koje određuje naredne poteze uloge, uključujući potrošene sposobnosti, ograničenje iz poslednjeg uspešnog zatvaranja, partnerstvo i privatni cilj uloge kada je primenljiv. Privatni nalazi i istorija prethodnih poteza ne prelaze na novog igrača. Prvobitni primalac zadržava pristup nalazima do kraja partije i posle smrti, promene uloge ili ponovnog povezivanja.

Transformacija se razrešava i posle dnevne eliminacije pre provere pobede. Privremeni prekid veze ne menja život ili ulogu. Samo napuštanje sobe ne pokreće transformaciju ni posebnu pobedu. Kada Sveštenik oživi nekadašnjeg nosioca specijalne uloge koju je Mimic preuzeo, vraća ga kao Civila za grad ili Mafijaša za mafiju. Sa jednim neutralnim slotom koji zauzima Mimic, povratak nekadašnjeg nosioca tako preuzete neutralne uloge nije dostižan.

**Scenariji**

- Mimic preuzme Sveštenika sa potrošenim oživljavanjem ili Tamničara sa zabranom ponovnog zatvaranja iste mete. Ista ograničenja važe i za Mimica.
- Mimic preuzme Detektiva. Raniji nalaz ostaje izvornom primaocu, a Mimic dobija samo rezultat svoje sledeće uspešne istrage.
- Izglasan je Mimicov cilj koji je ranije bio Kurva, ali je pri smrti Mafijaš. Mimic postaje Mafijaš pre provere pobede. Ako meta samo izgubi vezu ili napusti sobu, nema transformacije.
- Mimic preuzme ulogu mrtvog Doktora. Ako ga Sveštenik kasnije oživi, nekadašnji Doktor vraća se kao Civil.

### 9. CUSTOM raspodela i otkrivanje uloga

Server prvo proverava broj mesta, obavezne uloge i preduslove uloga. Više obaveznih neutralnih uloga, opciono podešen neutralni slot uz obaveznu neutralnu ulogu i obavezne uloge koje ne staju u tim su nevažeće postavke. Za jednu obaveznu neutralnu ulogu potreban je obavezan neutralni slot. Ako obavezan slot nema validnu kombinaciju, start se odbija. Nasumičan neutralni slot ima tačno 50% verovatnoće ako postoji validna kombinacija sa neutralnom ulogom. Ako takva kombinacija ne postoji, slot se dodeljuje gradu. Isključen neutralni režim uvek dodeljuje to mesto gradu.

Kada su određeni kapaciteti timova i raspoređene obavezne uloge, server odvojeno za mafiju i grad računa donju granicu kao polovinu preostalih mesta zaokruženu naviše. Gornja granica je maksimalni ostvariv broj validnih opcionih specijalnih uloga. Ako je gornja granica manja od donje, koristi se gornja. Inače se ravnomerno nasumično bira ostvariv broj u tom rasponu, pa validna kombinacija različitih opcionih uloga te veličine. Preostala mesta popunjavaju Mafijaši ili Civili. Server bira samo potpune validne kombinacije, uključujući potreban kapacitet grada posle eventualne neutralne dodele. Domaćin zna šta je označio kao obavezno, dok izvučene opcione uloge i pojedinačna raspodela ostaju privatne.

Ako je otkrivanje pri smrti uključeno, objavljuje se uloga iz trenutka te smrti. Pri oživljavanju javno se objavljuje povratak, a aktuelna uloga se dostavlja privatno prema redovnim dozvolama. Na završnom ekranu prikazuju se početne i konačne uloge svih igrača, uz očuvanu privatnost nalaza i tajnih meta.

**Scenariji**

- Četiri igrača uz dva zahtevana mafijaša, tri obavezne mafijaške uloge uz dva mesta ili obavezna Kurva bez partnera blokiraju početak.
- Uz nasumičan neutralni režim i validnu neutralnu kombinaciju, kontrolisani test slučajnosti potvrđuje prag od 50%. Bez ijedne validne neutralne kombinacije očekuje se grad na tom mestu. Ako je neutralni slot obavezan, ista postavka blokira početak. Dve obavezne neutralne uloge takođe blokiraju početak.
- Posle obaveznih uloga grad ima pet slobodnih mesta i najviše četiri validne opcione uloge. Bira se tri ili četiri. Ako su ostvarive samo dve, bira se dve, a ostala mesta popunjavaju Civili. Mafija svoj broj računa zasebno.
- U CUSTOM sobi noć od 15 sekundi i diskusija od 300 sekundi se prihvataju, glasanje od 20 sekundi se odbija, a dodatni mafijaški krug traje 30 sekundi i kada prva noć traje 60.
- Mimic umre kao Doktor uz uključeno otkrivanje, pa javni događaj smrti prikazuje Doktora. Na kraju se vide njegova početna uloga Mimic i konačna uloga Doktor, bez detektivskih nalaza ili tajnih meta.
