# v0.5 etapa I — Kako se igra i dosijei uloga

Početni ekran i globalna podešavanja otvaraju produkcijske rute
`/rules` i `/role-dossiers`. U lobiju i partiji isti sadržaj otvara se
unutar postojećeg panela podešavanja. Dugme **Nazad** vodi iz detalja
u filtriranu arhivu, iz pomoći u podešavanja i potom nazad u partiju.
Partija ostaje montirana, a pomoć ne koristi sesiju kao izvor sadržaja.

## Sadržaj i izvori

- Vodič ima 13 poglavlja na oba jezika. Obuhvata sobu, faze, sva tri
  režima, završno otkrivanje, revanš, zvuk i Cinema Party TV.
- Arhiva ima 19 dosijea. Filteri prikazuju svih 19, šest mafijaških,
  devet gradskih ili četiri neutralna. Boje i neutralne siluete koriste
  postojeće Investigation komponente.
- Nazivi i kratki opisi koriste postojeće prevode. Faza, ograničenja,
  sposobnosti, interakcije, transformacije i uslovi pobede provereni su
  prema `GAME_RULES.md`, `V0_3_SPECIFICATION.md` i serverskoj implementaciji.
  Za pravila noći referenca su `ParallelNightRulesService`,
  `NightBlockingResolution`, `NightAttackResolution` i
  `ParallelNightIntelligence`. Za završnicu, raspodelu i rokove koriste
  se `WinConditionService`, servisi raspodele uloga i `DayPhaseService`.
- Regresije pokrivaju mafijaške specijaliste, Novinara, blokade,
  višestruke napade, Dželata, oživljavanje i Mimica. Test kataloga
  upoređuje svih 19 uloga i njihove timove sa serverskim enumom.
- Arhiva prikazuje opšta pravila, bez povezivanja uloga sa igračima.
  Uputstvo za završnicu prati checkpoint koji otkriva završne uloge
  tek nakon serverskog `GAME_OVER`.

## Rezultati tehničke provere

Prošli su 161 mobilni i 654 backend testa, TypeScript, ESLint,
Expo export za iOS, Android i web i `git diff --check`. Chrome je
proverio svih 13 poglavlja, svih 19 detalja uloge i četiri filtera na
oba jezika, početne kartice, globalna i sobna podešavanja i širine od
320 do 768 px.

U stvarnoj CLASSIC partiji nad lokalnim JAR-om, povratak iz pomoći
sačuvao je nepredatu noćnu metu i dnevni glas. Serverski rokovi i
zajednički audio kontekst ostali su isti. Snimci prikazuju produkcijske
rute u mobilnom Chrome prikazu.

## Vizuelno odobrenje i fizičke provere

Korisnik je odobrio svih **11/11** stavki završnog vizuelnog pregleda
etape I i prethodnih dorada. Odobrenje obuhvata vodič, svih 19 dosijea,
filtere, srpski i engleski jezik, završno otkrivanje uloga na telefonu i
TV-u i tematske dijaloge. Time je etapa I završena.

Za Expo Go pokreni [postojeće lokalno LAN okruženje](V0_5_MOBILE_LOBBY.md#fizička-lan-provera).
Na početnom ekranu otvori obe kartice, promeni jezik kroz Podešavanja,
prođi filtere i otvori detalj uloge iz filtrirane arhive. Tokom partije
izaberi metu, otvori pomoć i vrati se pre isteka faze. Proveri da izbor
ostaje zapamćen i da tajmer nastavlja da teče. Ponovi korake sa glasom.

Fizički pregled čitljivosti, VoiceOver/TalkBack, sistemskog dugmeta Nazad
i stvarnog audio izlaza tokom pomoći ostaje otvoren. Web prikaz može
prikazati postojeću poruku o nedostupnom SecureStore-u.
