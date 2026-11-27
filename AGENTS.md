# MAFIJA – Project instructions

## Project overview

MAFIJA is a multiplayer mobile social deduction game
for 4–20 players.

Every player uses their own smartphone.
The application replaces the human narrator.

The project is currently in the alpha development phase.
It has already been tested with a real group of friends,
with generally positive feedback.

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
npx tsc --noEmit
npx eslint src

Simulation:

cd backend
python3 scripts/simulate_players.py

The simulator joins five additional players
and performs automated game actions.

Some older Python scripts may still use obsolete APIs.
Inspect them before relying on their results.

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

Night duration: 30 seconds.
Voting duration: 30 seconds.
Vote results duration: 10 seconds.

Discussion duration is configurable:
60, 120 or 180 seconds.

## Roles

MAFIOSO – Mafijaš
SILENCER – Kurva
CIVILIAN – Civil
DOCTOR – Doktor
DETECTIVE – Detektiv
BODYGUARD – Telohranitelj
MAYOR – Gradonačelnik
JESTER – Luda

Teams:

MAFIA:
- MAFIOSO
- SILENCER

TOWN:
- CIVILIAN
- DOCTOR
- DETECTIVE
- BODYGUARD
- MAYOR

NEUTRAL:
- JESTER

## Role distribution

Total mafia members:

4–6 players: 1
7–10 players: 2
11–14 players: 3
15–18 players: 4
19–20 players: 5

Detective: from 4 players.
Doctor: from 5 players.

Extended mode only:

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

8 players, extended:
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

## Latest completed implementation

Feature: majority voting to skip discussion.

Branch expected:
feature/discussion-skip

Verify branch and commit status locally.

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

## Next priority 1: Simplify night actions

Feedback from real players:

The additional decoy selection window is confusing.
Players do not understand why they need to make
two selections during the night.

Required behavior:

MAFIOSO:
One victim selection.

SILENCER:
One mafia victim selection.
One silence target selection.

DOCTOR:
One healing selection.

DETECTIVE:
One investigation selection.

BODYGUARD:
One protection selection.

CIVILIAN:
One suspicion selection.

MAYOR:
One suspicion selection.

JESTER:
One suspicion selection.

Remove the unnecessary second decoy selection.

Keep the existing night duration and simultaneous
night actions.

Preserve mafia vote visibility and runoff logic.

Inspect NightActionView.tsx and useParallelNight.ts
before implementation.

## Next priority 2: Improve Silencer abilities

Requested changes:

- Silencer may silence themselves.
- Silencer may silence another mafia member.
- Silencer may silence other living players.
- Eliminated players cannot be silence targets.
- Detective can investigate Silencer,
  but the result must indicate NOT MAFIA.
- Silencer remains a mafia team member.
- Silencer still participates in mafia voting.
- Mafia elimination targets must still exclude
  mafia teammates and themselves.

Proposed additional rule:

After Silencer becomes a regular Mafioso,
Detective should identify that player as mafia.

Confirm this behavior with me if clarification
is needed.

Inspect active parallel night rule and resolution
services and their tests.

Do not accidentally implement changes only in
the obsolete sequential night system.

## Next priority 3: Integration testing

After the two remaining gameplay improvements:

- Update the Python simulator.
- Test discussion skipping by multiple players.
- Test vote withdrawal.
- Test automatic phase transitions.
- Test new Silencer target rules.
- Test Detective results for Silencer.
- Test six-, seven- and eight-player games.
- Test rematches.
- Test session restoration and disconnection.
- Run the full backend and frontend checks.
- Perform real multiplayer testing.

## Known technical limitations

- Rooms are currently stored in memory.
- Backend restart removes current games.
- Role reveal can wait indefinitely for a player.
- Morning confirmation can wait indefinitely.
- Older APIs may not validate gameId.
- Some older night classes remain in the project.
- Python simulation scripts need maintenance.
- Full reconnect behavior needs practical testing.
- LAN development is not production hosting.
- Local debug controllers must not expose private
  roles to other players or production environments.

Address these incrementally.

## Future roadmap

1. Improve gameplay based on player feedback.
2. Improve stability and reconnection.
3. Custom role selection and room settings.
4. Professional UI and UX.
5. Cartoon-style character illustrations.
6. Animations and transitions.
7. Sound effects and background atmosphere.
8. Optional voice narrator.
9. Online backend deployment.
10. Persistent storage and production security.
11. Larger beta testing.
12. App Store and Google Play publication.
13. Monetization options.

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