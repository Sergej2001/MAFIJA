# MAFIJA – Project instructions

## Project overview

MAFIJA is a multiplayer mobile social deduction game
for 4–20 players.

Every player uses their own smartphone.
The application replaces the human narrator.

The project is currently in the alpha development phase.
It has already been tested with a real group of friends,
with generally positive feedback.

## Game rules specification

See [GAME_RULES.md](GAME_RULES.md) for role rules and
[V0_3_SPECIFICATION.md](V0_3_SPECIFICATION.md) for v0.3.0-alpha behavior.
CLASSIC keeps the original composition. EXTENDED uses a global randomized
specialist count across the full catalogue. CUSTOM configures specialists
and calculates optional counts separately for mafia and town. Older release
test counts and fixed EXTENDED thresholds below are historical.

Develop only in `~/Documents/MAFIJA`. The separate
`~/Documents/MAFIJA-STABLE` checkout is the stable v0.1.0-alpha
version and must not be modified during development.

## Release scope

v0.3.0-alpha supports all 19 roles through ordinary EXTENDED or CUSTOM play.
CUSTOM includes room configuration, phase timers and rules. Active departures,
presence, host transfer and retry after network loss apply across modes.
See [the release notes](docs/RELEASE_NOTES_V0_3_0_ALPHA.md) for the final
verification and known limits. Public online infrastructure is planned
for v0.7.0-alpha.

Use an explicit `EXPO_PUBLIC_API_URL` ending in `/api`. Expo Go supports
HTTP on LAN. Distribution requires HTTPS/WSS. Use
`EXPO_PUBLIC_LAN_BUILD=1` only for explicit local LAN exports.

Track room expiration, WebSocket subscription authorization, request
limits, production HTTPS/WSS, slow connections and additional dependency
security scanning for v0.7.0-alpha. The existing moderate npm findings
share the Expo fingerprint/minimatch chain. Keep the lockfile while the
upstream supported minimatch range excludes the patched major.

The regular mafia ballot allows up to two 30-second runoffs in all modes.
A final tie or a round with no counted ballots means no mafia attack.
Other valid actions still resolve. Blocked living mafia members can
submit and revise ballots during runoffs. Submitted ballots are visible
to eligible teammates. Only unblocked ballots count toward the result,
ties and candidates. Expanded games keep blockers and non-mafia
selections locked through both runoffs.

Release verification passed 520 backend tests, including 13 expanded
integration tests, 22 frontend tests, and all 51 development and 12
standard HTTP scenarios. The separate deterministic Mayor fixture
passed over HTTP. TypeScript, ESLint, Expo export for iOS, Android and
web, Python checks, and git diff --check passed. The production JAR
excludes the development launcher, fixture assignment, and scenarios.
All 25 planned individual iPhone blocks passed, including the Mayor’s
double vote. Both follow-up iPhone regressions passed for the morning
elimination text and the private Silencer transformation notice.
Physical Android and real-group testing were deferred to v0.3.0-alpha.

## Developer communication

- Communicate with me in Serbian.
- Explain important technical decisions.
- Work incrementally, one feature at a time.
- Inspect existing files before making changes.
- Edit project files directly.
- Do not unnecessarily rewrite working functionality.
- Follow the existing project architecture.
- Run relevant automated tests after changes.
- Do not commit, push or merge without my approval.
- Do not expose session tokens or private player roles.
- Treat the actual repository as the source of truth.

## Development environment

- MacBook Air M1
- macOS
- Visual Studio Code
- Java 21
- Spring Boot
- Maven Wrapper
- React Native
- Expo
- TypeScript
- Expo Router
- Git and GitHub
- iPhone and Android support

Project location:
~/Documents/MAFIJA

Private GitHub repository:
https://github.com/Sergej2001/MAFIJA

## Architecture

backend/
  Java Spring Boot REST API
  WebSocket room updates
  In-memory room repository
  Game rules and state management
  Automated JUnit tests
  Python simulation scripts

mobile/
  React Native and Expo
  TypeScript
  Expo Router
  Reusable components
  API services
  Custom React hooks
  Room and language contexts
  Serbian and English translations

The backend is authoritative for all game rules,
role assignments, actions, timers and phase transitions.

Never implement authoritative game rules only
on the frontend.

## Running the project

Backend:

cd ~/Documents/MAFIJA/backend
./mvnw spring-boot:run

Frontend:

cd ~/Documents/MAFIJA/mobile
EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8080/api" npx expo start --lan --clear

Backend port: 8080
Expo port: 8081

Real devices use Expo Go and the same Wi-Fi network.

Restarting the backend currently removes active rooms
because the repository is stored in memory.

## Testing

Backend:

cd backend
./mvnw clean test

Frontend:

cd mobile
node --test tests/*.test.mjs
npx tsc --noEmit
npx eslint src
CI=1 npx expo install --check
npx expo export --platform all --output-dir dist

Interactive simulation with one person on a phone:

cd backend
python3 scripts/simulate_players.py

The interactive simulator prompts for the room code and defaults to five
bots for a new room. Use --room CODE and --bots N (3–19) to choose them
explicitly. For first use, start in a WAITING room with only the host and
enough slots. Start each game or rematch on the phone.

The simulator waits after GAME_OVER and reuses the same bot IDs and
sessions. To resume after stopping with Ctrl+C, run the script again with
the same room, backend URL and state directory. Pass the desired
automation flags again when restarting. By default, bot credentials
are stored outside Git in ~/.local/state/mafija-simulator using a
private directory and files. Additional options:

- --skip-discussion enables automatic skip votes (default off).
- --no-confirm-roles leaves role confirmations to the server timer.
- --no-confirm-morning leaves morning confirmations to the server timer.
- --base-url selects a different rooms API, ending in /api/rooms.
- --state-dir selects a private directory outside the checkout.

Bots from an earlier script run that did not save tokens cannot be
recovered. If a join was committed by the server before its token was
saved, use a new room. The simulator stops rather than creating duplicates.

An isolated HTTP test completed three consecutive games with three bots,
including two rematches and a script restart during an active night.
It verified the same bot IDs and sessions, automatic skip votes and
server confirmation timers. A separate lobby check filled all 19 bot
slots and restarted in WAITING without any duplicate joins.

Autonomous HTTP integration suite, from the repository root:

cd backend
./mvnw spring-boot:run '-Dspring-boot.run.arguments=--server.port=18080 --server.address=127.0.0.1'

In a separate terminal at the repository root:

python3 backend/scripts/simulate_full_game.py --suite --seed 20261127

Run a single configuration with:

python3 backend/scripts/simulate_full_game.py --players 8 --mode EXTENDED --games 2 --seed 20261127

Use --base-url to point at a different test backend and --timeout to set
the per-game limit in seconds (default 420). The seed controls bot choices.
Role assignment remains random on the server. The HTTP simulator preserves
production phase durations and leaves the interactive script available.

## Existing functionality

- Create and join rooms using six-digit codes.
- Host and player management.
- Private session tokens.
- Random role assignment.
- Classic and extended game modes.
- Private role reveal.
- Parallel night actions.
- Mafia voting and runoff voting.
- Private visibility of mafia teammates' votes.
- Night results.
- Detective investigation results.
- Day discussion.
- Discussion countdown.
- Elimination voting.
- Vote results.
- Automatic winner detection.
- WebSocket synchronization.
- Session persistence.
- Rematch in the same room.
- Serbian and English translations.
- Hundreds of automated backend tests.

Verify actual implementation and Git status
before assuming every feature is fully completed.

## Game phases

1. ROLE_REVEAL
2. NIGHT
3. DAY_RESULTS
4. DISCUSSION
5. VOTING
6. VOTE_RESULTS
7. GAME_OVER

The backend controls transitions between phases.

Role reveal duration: up to 30 seconds.
Night duration: 30 seconds.
Morning results duration: up to 15 seconds.
Voting duration: 30 seconds.
Vote results duration: 10 seconds.

Discussion duration is configurable:
60, 120 or 180 seconds.

## Roles

MAFIOSO – Mafijaš
SILENCER – Kurva
CLEANER – Čistač
FRAMER – Falsifikator
INFORMANT – Doušnik
HYPNOTIST – Hipnotizer
CIVILIAN – Civil
DOCTOR – Doktor
DETECTIVE – Detektiv
JOURNALIST – Novinar
JAILOR – Tamničar
SHERIFF – Šerif
SERIAL_KILLER – Serijski ubica
EXECUTIONER – Dželat
PRIEST – Sveštenik
MIMIC – Mimic
BODYGUARD – Telohranitelj
MAYOR – Gradonačelnik
JESTER – Luda

Teams:

MAFIA:
- MAFIOSO
- SILENCER
- CLEANER
- FRAMER
- INFORMANT
- HYPNOTIST

TOWN:
- CIVILIAN
- DOCTOR
- DETECTIVE
- JOURNALIST
- JAILOR
- SHERIFF
- PRIEST
- BODYGUARD
- MAYOR

NEUTRAL:
- JESTER
- SERIAL_KILLER
- EXECUTIONER
- MIMIC

## CLASSIC distribution and historical v0.2.0-alpha balance

Total mafia members:

4–6 players: 1
7–10 players: 2
11–14 players: 3
15–18 players: 4
19–20 players: 5

Detective: from 4 players.
Doctor: from 5 players.

Historical v0.2.0-alpha EXTENDED thresholds:

Silencer: from 8 players.
Bodyguard: from 8 players.
Jester: from 10 players.
Mayor: from 11 players.

The Silencer replaces one regular mafia member.
It is not an additional mafia member.

Remaining positions are filled with civilians.

Important examples:

6 players:
1 Mafioso
1 Doctor
1 Detective
3 Civilians

7 players:
2 Mafiosos
1 Doctor
1 Detective
3 Civilians

8 players, historical v0.2.0-alpha EXTENDED:
1 Mafioso
1 Silencer
1 Doctor
1 Detective
1 Bodyguard
3 Civilians

Do not change these thresholds without approval.

## Current game rules

Mafia members collectively select one victim.
They cannot eliminate another mafia member at night.

If mafia votes are tied, another voting round
is created for the tied candidates.

Doctor can protect themselves.

Detective investigates one other player.

Bodyguard can sacrifice themselves to protect
the selected player according to existing rules.

Mayor has a double vote during elimination voting.

Jester wins when eliminated through daytime voting.

Silencer has an assigned mafia partner.
When that partner dies, Silencer becomes Mafioso.

Mafia wins when living mafia members reach
or exceed the number of other living players.

Town wins when no mafia members remain.

Preserve the implemented rules and their tests.

## Implemented: Majority voting to skip discussion

Rules:

- Each living player has one skip vote.
- Host has no special privileges.
- Mayor has only one skip vote.
- Silenced players may vote.
- Eliminated players cannot vote.
- Votes can be withdrawn before the transition.
- Individual voters are not exposed in the API.
- More than 50% of living players is required.
- Exactly 50% is insufficient.

Required votes:

alivePlayerCount / 2 + 1

When majority is reached, immediately start
elimination voting with a new 30-second timer.

If majority is not reached, the original
discussion countdown continues normally.

The request includes gameId and round
to prevent outdated requests from previous games.

Endpoint:

POST /api/rooms/{code}/game/day/discussion-skip

Request fields:

gameId
round
skip

Backend files involved:

DayState.java
GameState.java
DayPhaseService.java
DayGameService.java
DayGameController.java
DayActionResponse.java
DiscussionSkipRequest.java

Tests:

DiscussionSkipStateTest.java
DiscussionSkipServiceTest.java

43 new automated tests were reported passing.
The full backend test suite was reported passing.

Frontend files involved:

src/types/day.ts
src/services/dayService.ts
src/hooks/useDayAction.ts
src/components/game/DiscussionView.tsx

TypeScript and ESLint checks were reported passing.

Full practical multiplayer testing of discussion
skipping has been intentionally postponed.

The current Python simulator does not yet
automatically vote to skip discussion.

Do not describe the feature as fully integration-tested.

## Implemented: Simplified night actions

The mobile night screen shows only the actions returned by the backend.
The extra decoy selection and its confirmation requirement were removed.

- Mafioso: one elimination target.
- Silencer: one elimination target and one silence target.
- Doctor: one healing target.
- Detective: one investigation target.
- Bodyguard: one protection target.
- Civilian, Mayor and Jester: one suspicion target each.

The 30-second night, parallel actions, private mafia vote visibility,
and mafia runoff remain in place. Players can change their selections
before the deadline.

## Implemented: Silencer abilities

- Silencer can silence any living player, including themselves,
  their mafia partner, and any other mafia member.
- Eliminated players cannot be selected for silence. If the target
  is eliminated that night, the silence does not carry into discussion.
- Detective can investigate Silencer and receives a NOT MAFIA result.
  Once Silencer becomes a regular Mafioso, subsequent checks identify
  that player as mafia.
- Silencer remains on the mafia team and participates in mafia voting.
  Mafia elimination targets still exclude mafia members.

The active parallel night services enforce these rules. The mobile
screen uses the available targets returned by the backend, and the
Silencer descriptions were updated in Serbian and English.

After both changes, all 410 backend tests passed, along with TypeScript,
ESLint, and git diff --check. Practical multiplayer testing for these
two changes and discussion skipping has yet to be performed.

## Implemented: Phase-one mafia specialists

- Cleaner conceals another living mafia teammate for the current night.
- Framer gives a living opponent a positive Detective result for that night.
- Informant learns a living opponent's real role. Reports belong to the
  authenticated recipient and are retained for the active game.
- All three vote in the shared mafia attack. In a fixture using the new
  roles, the first deadline locks other actions during the mafia runoff.
- Night intelligence resolves against living participants before any
  eliminations are applied. A rematch starts a new private report history.
- Silencer can partner any other mafia member. The automatic CLASSIC
  and EXTENDED compositions keep the original eight-role catalogue.

Exercise the controlled compositions in `MafiaSpecialRolesTest`.
For device testing, use a separate development backend with a test-only
room bootstrap that assigns roles server-side. Keep it outside the
production artifact and reuse the existing authenticated session and game
endpoints. No public role-selection or debug endpoint is implemented.
The phase-one checks passed 388 backend tests, including 17 new cases,
three frontend tests, TypeScript, ESLint, Expo exports for iOS, Android
and web, Python syntax, and the 12-game CLASSIC/EXTENDED HTTP matrix
with seed 20261127. The new roles are covered by fixtures. Device
testing with those roles passed on iPhone. Android verification is pending.

## Implemented: Journalist

Journalist is a TOWN role. The parallel night action accepts two
distinct living targets other than the actor in one request and replaces
the accepted pair only after both targets pass validation. The pair is
private and survives the mafia runoff as a locked selection. The
comparison uses actual teams before eliminations and role changes.
The authenticated owner can read the current result in the morning and
previous results for the same game, including after elimination and
reconnection. A rematch resets the report history.

The Journalist checks passed 407 backend tests, including 19 new cases
in `JournalistRoleTest`, and seven frontend tests, including four in
`mobile/tests/journalist.test.mjs`. TypeScript, ESLint, all three Expo
exports, Python syntax and the 12-game CLASSIC/EXTENDED HTTP matrix
with seed 20261127 also passed. Practical Journalist checks passed on
iPhone. Android verification is pending.

## Development role testing

Use the Mac commands under [Praktično testiranje uloga na telefonu](README.md#praktično-testiranje-uloga-na-telefonu).
The role-testing launcher and assignment live in Maven test sources
outside the standard Spring application's component scan. The launcher
activates its own Spring profile and listens on 8082. Expo runs on 8083.
The normal backend can continue to use 8080.

The local simulator binds a private role fixture to the room, host and
player IDs. The server validates composition and checks the exact
roster before starting a game or rematch. Forty-seven JSON scenarios and a
CLI roster cover all eleven expansion roles. The simulator
uses the authenticated game API and stores bot sessions locally with
the existing session storage. Resume with the same room and fixture.
Do not expose fixture data, bot state or tokens through HTTP or logs.

Verification passed 410 backend tests, seven frontend tests, TypeScript,
ESLint, Python checks, eight development HTTP scenarios and the
12-game CLASSIC/EXTENDED regression matrix. Metro responded on 8083.
All 12 practical iPhone checks passed with the development simulator.
They covered all four new roles, target selection and changes, private
investigation reports, both mafia actions, reopening the app, temporary
Wi-Fi loss, and a rematch with the same bot sessions and fresh reports.
Physical Android verification is pending.

## Implemented: Night action blocking

HYPNOTIST and JAILOR are available in the local role-testing launcher.
The first night deadline freezes the outcomes using the selected actions
and living players. The frozen outcome filters mafia votes before both
the first tally and any runoff. Other night actions stay locked in the
runoff. Jail blocks active actions and protects against the mafia attack
before healing and bodyguard protection. Only a successful jail
restricts the next night's target. Report owners retain existing
privacy and session behavior. See `NightBlockingTest` and development
scenarios 09–18. The authenticated day response includes a private boolean only in
DAY_RESULTS and only for a player whose accepted action or mafia vote
was blocked. The outcome survives vote cleanup and reconnection to the
same morning. Public responses and WebSocket updates do not carry it.
The notification checks passed 437 backend tests, ten frontend tests,
TypeScript, ESLint, all 18 development scenarios and the 12-game
CLASSIC/EXTENDED matrix.
Physical device checks for these two roles and the notice are deferred
to the final integration testing of all roles.

## Implemented: Multiple night attacks

Sheriff attacks and Serial Killer attacks are optional, independent of
the mafia vote and locked in the runoff. Sheriff can clear an accepted
choice before the first deadline. The resolver snapshots living roles
and collects attacks before changing any alive flag. Jail, healing,
the personal shield and bodyguard protection apply in that order to
all ordinary attacks on each target. Sheriff penalties and bodyguard
sacrifices are unconditional consequences of their successful effects.
Public morning results list eliminated players. The shield's current
state is private to its owner and resets with a new game. The existing
phase transitions check victory after complete resolution, including
the last-survivor win and the restriction on team wins while a Serial
Killer lives.

See `MultipleNightAttacksTest` and dev scenarios 19–28. Verification
passed 462 backend and 11 frontend tests, TypeScript, ESLint, all three
Expo exports, Python syntax, 28 development scenarios and 12 standard
CLASSIC/EXTENDED games. Device testing is deferred until all 19 roles
are ready. The owner also sees one private shield-consumption notice
in DAY_RESULTS for the round when the shield was spent, including
reconnection. The role card still shows the persistent shield state.
Neither value is sent in room responses or WebSocket updates.

## Implemented: Executioner

The server assigns an eligible secret town target before role reveal.
Only the Executioner's authenticated private role response contains
the target ID. Night elimination of the target converts a surviving
Executioner to Jester after all casualties. Death clears the objective
permanently. The private morning notice and role card survive a refresh
in the same game. Daytime vote results give Jester priority over the
Executioner, then check ordinary victories. The final result lists
initial and final roles for all players, with private objectives and
reports omitted. See `ExecutionerRoleTest` and scenarios 29–33.
Verification passed 479 backend and 12 frontend tests, TypeScript,
ESLint, Expo exports for iOS, Android and web, Python syntax, all
33 development HTTP scenarios and the 12-game CLASSIC/EXTENDED matrix.
Physical device checks are deferred until all 19 roles are ready.

## Implemented: Resurrection and Mimic

Life events retain the role, team, round and phase at each death or
revival. Night resolution uses the pre-attack roster for revivals,
then applies transformations and partner changes before the existing
winner check. The Priest spends the ability only on successful
revival, including when the Priest dies in that night. The Mimic locks
a first-night target before runoff and transfers role state from the
target's death. Investigations remain owned by their original recipient.
Private session snapshots carry revival and transformation notices
during the related results phase. Room and WebSocket responses contain
no private notices or roles. See `ResurrectionAndMimicTest` and scenarios
34–47. Verification passed 499 backend tests, 15 frontend tests, all 12
standard integration scenarios and all 47 development scenarios. Physical
device checks for this phase are pending.

## Implemented: Game session protection

Role confirmation, parallel night actions, morning confirmation, and
elimination voting require the current gameId. Missing or malformed
identifiers return HTTP 400. Requests carrying a previous game's ID
return HTTP 409 even if the phase and round match. Discussion skipping
and rematch reset retain their existing gameId checks.

The mobile client ties game state and results to the current gameId.
The active Python simulator sends the ID of the game it is simulating.

All 414 backend tests passed, along with TypeScript and ESLint.
Practical rematch testing on phones and a simulator run against the
live API are still pending.

## Implemented: Confirmation phase timeouts

- Role reveal ends when all players are ready or after 30 seconds.
  Players who miss confirmation keep their roles and stay alive.
  The private role card is accessible after role reveal.
- Morning results end when all living players confirm or after
  15 seconds. Both paths check for a winner before starting discussion.
- The scheduler tracks each game from role reveal and checks the gameId
  under the room lock. The mobile client displays server-based timers.

All 423 backend tests passed, along with TypeScript and ESLint.
Practical multiplayer testing of timeout and reconnection is pending.

## Implemented: Session restoration and reconnection

- The mobile app persists the room code, player ID and session token
  in Expo SecureStore. A cold start validates the stored credentials
  before routing the player to the lobby or current game.
- The authenticated session snapshot returns the room, game and
  requesting player's private role together. A reconnect preserves
  the server's player identity and alive status and reads the new
  gameId and role after a rematch.
- A single WebSocket connection triggers room refreshes. Foregrounding
  starts an immediate refresh, cancels obsolete reads and refreshes
  phase data and timers. Periodic HTTP refreshes cover missed messages.
- Temporary network failures preserve the session. A missing room or
  rejected credentials clear it and show a localized message on the
  main screen. Hosts are subject to the same server-side phase timers.

Automated checks cover snapshot authentication, eliminated players,
rematches, and ordering of overlapping refreshes. On-device testing
of process restart, network loss and app backgrounding is pending.

Frontend refresh tests:
node --test mobile/tests/roomRefreshQueue.test.mjs

## Implemented: Full-game HTTP integration simulation

The suite covers rooms of 4, 6, 7, 8, 10, 11, 15 and 20 players
across Classic and Extended, with four same-room rematches. It checks
role distribution and privacy, parallel night actions and mafia runoff,
Silencer targeting and conversion, Detective results, Mayor vote weight,
discussion majority and withdrawal, phase deadlines, elimination and winners.

The host inactivity scenario withholds actions and resumes on the same
authenticated session. Rematches test stale gameId rejection.

Two runs at seed 20261127 completed 12/12 games each on a separate
loopback backend. All 426 backend tests and three frontend tests passed,
along with TypeScript, ESLint, Python syntax and git diff --check.

## Implemented: Low-risk code cleanup

Removed the unused mobile sequential-night client, starter-template
components and assets, unused translations and helpers, and obsolete
simulation utilities. The active parallel-night client, both supported
simulators, and the assets referenced by app.json are retained.

All 426 backend tests and three frontend tests passed. TypeScript,
ESLint, Python syntax and git diff --check passed. Expo export
completed for iOS, Android and web.

## Implemented: Removed the sequential backend night flow

The game state and scheduler use the parallel night flow. The existing
night result and Detective investigation endpoints retain their response
formats and authorization. Their service reads results produced by
parallel resolution.

Migrated the fixtures in DayPhaseServiceTest, GameRematchServiceTest,
RoomRematchTest and SessionSnapshotTest to finish a parallel night
with a controlled clock. Removed 64 tests specific to the old flow
and added nine checks for the current flow.

- ParallelNightStateTest covers deadline, voting, runoff, and eligibility.
  Added a split-vote plurality check and an invalid-round check.
- ParallelNightLifecycleTest verifies repeated Doctor and Silencer
  selections across rounds and Silencer conversion after partner death.
- NightResultsHttpTest verifies the morning response, its availability,
  session authentication, and Detective result privacy.
- The existing parallel action, rules, resolution and visibility tests
  continue to cover permitted actions, targets, protection, resolution
  and private mafia voting.

The backend suite went from 426 to 371 tests. The full integration
matrix completed 12/12 games with seed 20261127 on a separate
loopback backend, with production phase durations. The three frontend
tests, TypeScript, ESLint, Python syntax and git diff --check passed.

## Implemented: Dependency and documentation cleanup

Removed three unused Expo modules and two redundant Spring Boot test
starters. The project README and mobile guide describe the current alpha
setup and checks. Both languages now explain that night starts when all
players confirm their role or automatically after 30 seconds.

All 371 backend tests and three frontend tests passed, along with
TypeScript, ESLint, Python syntax and git diff --check. Expo export
completed for iOS, Android and web.

### Technical debt: controlled Expo dependency update

Online Expo validation flagged these five packages. The recommendations
below record the versions reported during cleanup.

| Package | Locked version | Recommended range |
| --- | --- | --- |
| `@expo/ui` | `58.0.29` | `~58.0.30` |
| `expo` | `58.0.26` | `~58.1.0` |
| `expo-glass-effect` | `58.0.5` | `~58.0.6` |
| `expo-router` | `58.0.32` | `~58.0.33` |
| `expo-splash-screen` | `58.0.14` | `~58.0.15` |

Keep the current locked versions for this cleanup. In a separate change,
recheck the recommended versions, rerun the frontend checks and exports,
and verify navigation and the splash screen on iOS and Android.

## Outstanding device verification

Follow MANUAL_TEST_PLAN.md for physical Android and a real-group session.
Track future design work in UI_UX_BACKLOG.md.

- Test app restart and background/foreground transitions on iPhone and Android.
- Test Wi-Fi loss, reconnection, session restoration, and spectator status.
- Verify phase timers, private role displays, and mafia votes on real devices.
- Play a full group session with discussion skipping and same-room rematches.

The release integration matrix is `ExpandedReleaseIntegrationTest`.
It uses valid role rosters, a controlled clock, MockMvc and real
loopback WebSocket connections. Follow `MANUAL_TEST_PLAN.md` for the
deferred Android and real-group checks.

## Known technical limitations

- Rooms are currently stored in memory.
- Backend restart removes current games.
- Full reconnect behavior needs practical testing.
- LAN development is not production hosting.
- Local debug controllers must not expose private
  roles to other players or production environments.

Address these incrementally.

## Future roadmap

- v0.4.0-alpha introduces audio, music, ambience, sound effects and a narrator. See [V0_4_SPECIFICATION.md](V0_4_SPECIFICATION.md).
- v0.4.1-alpha adds functional LAN Cinema Party TV using the current MAFIJA visual identity.
- v0.5.0-alpha covers the mobile and TV UI/UX redesign, tutorial and wider QR integration.
- v0.6.0-alpha covers visual identity, illustrations for all 19 roles, cards and animations for mobile and TV. Stage B is visually approved. Native icon and splash checks remain open. See [the Stage A–J specification](docs/V0_6_SPECIFICATION.md) and [the Stage C illustration plan](docs/V0_6_ROLE_ILLUSTRATIONS.md).
- v0.7.0-alpha and later retain the plan for online backend deployment, persistent storage, production security, larger beta testing, store publication and monetization.

Do not prioritize monetization or major visual
redesign before the core gameplay is stable.

## Git workflow

- Inspect git status before starting work.
- Use feature branches.
- Keep changes focused.
- Never discard existing user changes.
- Never force-push.
- Never commit credentials or session tokens.
- Explain which files were changed and why.
- Request approval before commit, push or merge.
- Keep AGENTS.md updated when major decisions
  or development priorities change.

## v0.3.0-alpha — dobrovoljno napuštanje partije

`V0_3_SPECIFICATION.md` određuje pravila odlaska, a
`MANUAL_TEST_PLAN.md` navodi ponovljive scenarije za dva uređaja. Produkcioni
`POST /api/rooms/{code}/game/leave` prihvata token i originalni gameId.
Mobilni klijent čuva zahtev u SecureStore-u pre lokalnog odvajanja sesije.
Signal prisustva šalje se približno na 10 sekundi u prvom planu i važi
30 sekundi. Sam prekid veze ne pokreće odlazak. Kontrolisana raspodela
ostaje u Maven testnim izvorima. Svih deset manuelnih scenarija odlaska prošlo je na fizičkom iPhone-u.
Fizički Android i grupna igra ostaju otvoreni.
