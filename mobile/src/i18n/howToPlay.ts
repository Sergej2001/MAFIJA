type Translation = { title: string; paragraphs: readonly string[] };
type Chapter = { id: string; sr: Translation; en: Translation };

export const howToPlay: readonly Chapter[] = [
  {
    id: 'objective',
    sr: { title: 'Cilj igre', paragraphs: [
      'MAFIJA je lokalna igra zaključivanja za 4–20 igrača. Svako koristi svoj telefon. Aplikacija deli uloge, vodi faze i objavljuje ishode.',
      'Grad pokušava da otkrije i eliminiše pretnje. Mafija se dogovara o napadu i pokušava da izjednači ili nadbroji ostale. Neutralne uloge imaju sopstvene ciljeve. Uloga i privatne informacije ostaju na tvom telefonu.',
    ] },
    en: { title: 'Objective', paragraphs: [
      'MAFIJA is a local deduction game for 4–20 players. Each player uses their own phone. The app assigns roles, runs the phases and announces outcomes.',
      'Town tries to identify and eliminate threats. Mafia coordinates attacks and aims to match or outnumber everyone else. Neutral roles have their own objectives. Your role and private information stay on your phone.',
    ] },
  },
  {
    id: 'room',
    sr: { title: 'Soba i priprema', paragraphs: [
      'Povežite telefone na istu lokalnu mrežu. Domaćin kreira sobu i deli šestocifreni kod. Ostali biraju Pridruži se sobi i unose ime i kod.',
      'U lobiju domaćin otvara Podesi partiju i menja režim, kapacitet i dostupna pravila. Sa najmanje četiri igrača, domaćin može da pokrene validnu postavu. Server proverava stvarni broj igrača.',
      'Otvori samo svoj poverljivi dosije i potvrdi ulogu. Prva noć počinje kada pristignu sve potrebne potvrde ili posle najviše 30 sekundi. Ako propustiš potvrdu, zadržavaš ulogu.',
    ] },
    en: { title: 'Room and setup', paragraphs: [
      'Connect your phones to the same local network. The host creates a room and shares its six-digit code. Everyone else selects Join room and enters their name and the code.',
      'In the lobby, the host opens Configure game to change the mode, capacity and available rules. With at least four players, the host can start a valid setup. The server checks the actual player count.',
      'Read your own confidential dossier and confirm your role. The first night starts once all required confirmations arrive or after up to 30 seconds. You keep your role if you miss the confirmation.',
    ] },
  },
  {
    id: 'night',
    sr: { title: 'Noć i mafijaški međukrugovi', paragraphs: [
      'Telefon prikazuje akcije i mete koje tvoja uloga može da koristi. Odaberi metu i potvrdi izbor pre roka. Važeći izbori rešavaju se zajedno, a preskočena ili nepotvrđena akcija uglavnom nema efekta. Mimic ima posebno pravilo za dodelu prve mete.',
      'Svi mafijaši biraju zajedničku metu van mafije. Nerešeni rezultat može pokrenuti najviše dva dodatna kruga od po 30 sekundi. Bez važećih glasova ili uz nerešeno posle poslednjeg kruga nema mafijaškog napada. Ostale važeće akcije se i dalje razrešavaju.',
      'U međukrugu jedina preostala validna meta može biti izabrana automatski ako mafija još ima pravo na napad. Blokade mogu izuzeti glas iz zbira iako je predat. Prati na telefonu koje akcije i izbori su još dostupni.',
      'Zatvor, lečenje, lični štit i zaštita Telohranitelja primenjuju se tim redom. Zatim se razrešavaju oživljavanja i promene uloga. Ne pokazuj privatne izbore drugim igračima.',
    ] },
    en: { title: 'Night and mafia runoffs', paragraphs: [
      'Your phone shows the actions and targets available to your role. Select a target and confirm before the deadline. Valid choices resolve together. Skipped or unconfirmed actions generally have no effect. The Mimic has a special rule for assigning the first target.',
      'All mafia members vote on a shared target outside the mafia. A tie can start up to two 30-second runoffs. The mafia does not attack if there are no valid votes or the last runoff is tied. Other valid actions still resolve.',
      'The only valid target left in a runoff can be selected automatically if the mafia can still attack. Blocking can exclude a submitted ballot from the tally. Your phone shows which actions and choices are still available.',
      'Jail, healing, the personal shield and Bodyguard protection apply in that order. Revivals and role changes resolve afterward. Keep your private choices to yourself.',
    ] },
  },
  {
    id: 'morning',
    sr: { title: 'Jutarnji rezultati', paragraphs: [
      'Jutarnji prikaz objavljuje eliminacije i oživljavanja. Privatni nalazi i obaveštenja o sposobnosti stižu samo igraču kome pripadaju.',
      'Potvrdi da si video rezultat. Jutro se završava kada ga potvrde svi potrebni igrači ili istekne najviše 15 sekundi. Server proverava pobednika pre diskusije.',
    ] },
    en: { title: 'Morning results', paragraphs: [
      'The morning announces eliminations and revivals. Private reports and ability notices go only to the player entitled to see them.',
      'Confirm that you saw the results. The morning ends after all required confirmations or after up to 15 seconds. The server checks for a winner before discussion.',
    ] },
  },
  {
    id: 'discussion',
    sr: { title: 'Diskusija', paragraphs: [
      'Živi igrači razgovaraju i iznose sumnje. Ućutkani igrač preskače razgovor i zadržava pravo glasa.',
      'Ako je preskakanje diskusije uključeno, potrebno je više od polovine živih. Na primer, sa šest živih potrebna su četiri glasa. Svako ima najviše jedan glas, pa i Gradonačelnik. Glas možeš povući pre prelaza.',
    ] },
    en: { title: 'Discussion', paragraphs: [
      'Living players discuss the round and share their suspicions. A silenced player sits out the discussion and can still vote.',
      'If discussion skipping is enabled, more than half of living players must agree. For example, six living players need four votes. Everyone gets one vote, including the Mayor. You can withdraw it before the phase changes.',
    ] },
  },
  {
    id: 'voting',
    sr: { title: 'Glasanje i eliminacije', paragraphs: [
      'Živi igrači biraju drugog živog igrača ili glasaju za preskakanje eliminacije kada je dozvoljeno. Potvrdi glas pre isteka roka. Glasanje može da se završi ranije ako svi potrebni igrači glasaju.',
      'Igrač sa jedinim najvećim zbirom ispada ako ima više glasova od opcije preskakanja. Ako preskakanje dobije više glasova, najveći zbir je nerešen ili nema važećih glasova, niko ne ispada. Gradonačelnikov glas vredi dva i za kandidata i za preskakanje eliminacije.',
      'Zbirni rezultat traje 10 sekundi. Eliminisani posmatraju i ne glasaju, a Sveštenik ih može vratiti kada pravila dozvoljavaju. Ako je otkrivanje pri eliminaciji uključeno, rezultat prikazuje ulogu iz trenutka eliminacije.',
      'Dobrovoljni odlazak je drugačiji od eliminacije. Nepovratan je za tu partiju i ne otkriva ulogu tokom igre. Privremeni prekid veze omogućava ponovno povezivanje.',
    ] },
    en: { title: 'Voting and eliminations', paragraphs: [
      'Living players choose another living player or vote to skip elimination when that option is enabled. Confirm before the deadline. Voting can finish early if everyone required submits a ballot.',
      'The sole top candidate is eliminated if they have more votes than the skip option. A higher skip tally, a tie for the highest tally or no valid ballots leaves everyone in play. The Mayor’s ballot counts twice for a candidate or a skip.',
      'The aggregate result is shown for 10 seconds. Eliminated players spectate and cannot vote. A Priest can bring them back when permitted. If elimination reveals are enabled, the result shows the role at the time of elimination.',
      'Voluntary departure is separate from elimination. It is irreversible for that game and does not reveal a role during play. A temporary network interruption allows reconnection.',
    ] },
  },
  {
    id: 'classic',
    sr: { title: 'CLASSIC', paragraphs: [
      'Jednostavna postava. Detektiv je u svakoj partiji, Doktor od pet igrača, a ostala mesta popunjavaju Mafijaši i Civili. Na primer, za šest igrača dobijaš jednog Mafijaša, Detektiva, Doktora i tri Civila.',
      'Broj mafijaških mesta po veličini grupe je 1 za 4–6, 2 za 7–10, 3 za 11–14, 4 za 15–18 i 5 za 19–20 igrača. Noć i glasanje traju po najviše 30 sekundi. Diskusija može trajati 60, 120 ili 180 sekundi.',
    ] },
    en: { title: 'CLASSIC', paragraphs: [
      'The simplest lineup. Every game has a Detective, and games with five or more players have a Doctor. Mafiosi and Civilians fill the remaining seats. For example, six players get one Mafioso, a Detective, a Doctor and three Civilians.',
      'Mafia seats scale with the group: 1 for 4–6, 2 for 7–10, 3 for 11–14, 4 for 15–18 and 5 for 19–20 players. Night and voting have 30-second deadlines. Discussion can last 60, 120 or 180 seconds.',
    ] },
  },
  {
    id: 'extended',
    sr: { title: 'EXTENDED', paragraphs: [
      'Broj mafijaških mesta i trajanja isti su kao u CLASSIC-u. Server nasumično izvlači specijaliste iz šireg kataloga. Ukupan broj specijalista bira se zajednički za mafiju i grad, uz ograničenja oba tima. Svaki specijalista je jedinstven pri startu.',
      'Zagarantovan je najmanje jedan Civil. Doktor, Detektiv i običan Mafijaš mogu izostati. Kurva i Čistač zahtevaju još jednog mafijaša.',
      'Od osam igrača može se posebno dodeliti najviše jedna neutralna uloga. Ako su moguće validne postave sa neutralnom i bez nje, šansa za neutralnu je 50%.',
    ] },
    en: { title: 'EXTENDED', paragraphs: [
      'Mafia seats and timings follow CLASSIC. The server randomly draws specialists from the wider catalogue. It chooses a combined specialist count across mafia and town while respecting both team capacities. Each specialist is unique at the start.',
      'At least one Civilian is guaranteed. The Doctor, Detective and ordinary Mafioso can be absent. The Silencer and Cleaner require another mafia member.',
      'At eight or more players, up to one neutral role can be drawn separately. If valid lineups exist both with and without a neutral, the neutral has a 50% chance.',
    ] },
  },
  {
    id: 'custom',
    sr: { title: 'CUSTOM', paragraphs: [
      'Domaćin bira broj mafijaša od 1 do polovine vrednosti „broj igrača minus jedan“, zaokružene naniže. Na primer, u sobi sa šest igrača može da izabere najviše dva. Specijalista može biti isključen, nasumičan ili obavezan.',
      'Obavezni specijalisti se prvo raspoređuju, a zatim se opcioni biraju odvojeno za mafiju i grad. Civil i Mafijaš popunjavaju slobodna mesta svojih timova. Neutralna uloga je dozvoljena od osam igrača i najviše jedna ulazi. Obavezna neutralna mora stati u postavu. Opciona ima 50% šanse kad su obe postave validne. Neizvodljiva postava blokira start.',
      'Noć i glasanje imaju opcije 15, 30, 45 i 60 sekundi. Diskusija ima opcije 60, 120, 180 i 300 sekundi. Početni rokovi su 30, 120 i 30 sekundi tim redom. Domaćin može uključiti otkrivanje uloga pri eliminaciji ili isključiti preskakanje diskusije i eliminacije. Nerešen rezultat i odsustvo glasova i dalje mogu završiti bez eliminacije.',
    ] },
    en: { title: 'CUSTOM', paragraphs: [
      'The host picks the mafia count from one up to (player count − 1) ÷ 2, rounded down. For example, six players allow up to two mafia. A specialist can be Off, Random or Required.',
      'Required specialists are placed first. Optional specialists are drawn separately for mafia and town. Civilians and Mafiosi fill spare seats on their teams. A neutral role is allowed from eight players, with at most one assigned. A Required neutral must fit. An optional one has a 50% chance when both lineups are valid. An impossible setup blocks the start.',
      'Night and voting can last 15, 30, 45 or 60 seconds. Discussion can last 60, 120, 180 or 300 seconds. The defaults are 30, 120 and 30 seconds respectively. The host can enable elimination role reveals or disable discussion skipping and elimination skipping. Ties and ballots with no valid votes can still end without elimination.',
    ] },
  },
  {
    id: 'victory',
    sr: { title: 'Pobeda i završni dosijei', paragraphs: [
      'Grad pobeđuje kada nema živog mafijaša ni Serijskog ubice. Mafija pobeđuje kada živih mafijaša ima bar koliko svih ostalih živih, pod uslovom da Serijski ubica više nije živ. Serijski ubica pobeđuje ako ostane jedini živ.',
      'Luda pobeđuje kada je podobna i izglasana danju. Živi i podobni Dželat pobeđuje ako je njegova tajna meta izglasana. Posebne pobede imaju prednost nad običnim timskim pobedama, a Luda ima prednost nad Dželatom. Mimic nasleđuje uslov pobede tek kada promeni ulogu.',
      'Timska pobeda pripada konačnom timu, uključujući eliminisane koji su ostali u partiji. Dobrovoljni odlazak isključuje pravo na pobedu. Kada nema preživelih i nema posebne pobede, ili nema podobnog dobitnika, ishod je nerešen.',
      'Tek kada server zvanično završi partiju, završni dosijei otkrivaju uloge svih učesnika koji su evidentirani u partiji. Privatni nalazi, pojedinačni glasovi i tajne mete se ne objavljuju.',
    ] },
    en: { title: 'Winning and revealed dossiers', paragraphs: [
      'Town wins when no mafia member or Serial Killer remains alive. Mafia wins when its living members match or outnumber all other living players, provided the Serial Killer is no longer alive. The Serial Killer wins as the sole survivor.',
      'An eligible Jester wins by being voted out by day. A living, eligible Executioner wins when their secret target is voted out. Special wins take priority over ordinary team wins, with Jester ahead of Executioner. The Mimic inherits a win condition only after transforming.',
      'Team wins follow the final team, including eliminated players who stayed in the game. Voluntary departure forfeits eligibility. No survivors with no special win, or no eligible team members to win, results in a draw.',
      'Revealed dossiers show the roles of all recorded participants once the server officially ends the game. Private reports, individual ballots and secret targets remain private.',
    ] },
  },
  {
    id: 'rematch',
    sr: { title: 'Revanš', paragraphs: [
      'Po završetku domaćin vraća igrače u isti lobi. Može promeniti podešavanja i zatim pokrenuti novu partiju. Raspodela i privatne informacije prethodne partije se poništavaju.',
    ] },
    en: { title: 'Rematch', paragraphs: [
      'After the game the host can return everyone to the same lobby, change the settings and start a new game. Roles are assigned again and the previous game’s private information clears from the new game.',
    ] },
  },
  {
    id: 'audio',
    sr: { title: 'Zvuk partije i lični zvuk', paragraphs: [
      'Zvuk partije je zajednički. Samo jedan ovlašćeni uređaj reprodukuje javni zvuk. Domaćin može predložiti drugi uređaj, a igrač potvrđuje preuzimanje kada se traži saglasnost. Jezik javnog naratora bira domaćin.',
      'Lični zvuk, jačine kategorija i vibracije podešavaš za svoj uređaj. Promena jezika aplikacije ne menja jezik naratora u sobi. Iz podešavanja možeš otvoriti vodič i dosijee tokom igre. Dok čitaš, rok faze nastavlja da teče.',
    ] },
    en: { title: 'Game audio and personal audio', paragraphs: [
      'Game audio is shared. Only one authorized device plays public sound. The host can suggest another device and the player accepts the transfer when consent is required. The host sets the public narrator’s language.',
      'Personal audio, category volumes and vibration are configured for your device. Changing the app language does not change the narrator’s language in the room. Open the guide and dossiers from settings during play. The phase countdown keeps running while you read.',
    ] },
  },
  {
    id: 'cinema',
    sr: { title: 'Cinema Party TV i Controller Mode', paragraphs: [
      'Domaćin uključi Cinema Party TV, otvori prikaz u browseru, generiše poseban kod za TV i potvrdi uparivanje. Kod ili QR za pridruživanje igrača je odvojen. TV prikazuje javni tok partije i može preuzeti javni zvuk gde je podržano.',
      'Dok TV prikaz radi, telefoni prikazuju interaktivne korake i privatne podatke. Ako TV veza nestane, telefoni vraćaju puni prikaz bez zaustavljanja partije. Ako je TV imao javni zvuk, podoban telefon može da ga preuzme. Za zvuk na ponovo povezanom TV-u domaćin ga ponovo bira.',
    ] },
    en: { title: 'Cinema Party TV and Controller Mode', paragraphs: [
      'The host enables Cinema Party TV, opens the display in a browser, generates a separate TV code and approves pairing. The player join code or QR is separate. TV shows the public parts of the game and can take over public sound where supported.',
      'While the TV display is active, phones show interactive steps and private information. If the TV disconnects, phones return to the full game display without stopping play. If the TV had public audio, an eligible phone can take over. To restore audio to a reconnected TV, the host selects it again.',
    ] },
  },
];
