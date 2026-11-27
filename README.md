# MAFIJA

MAFIJA is a mobile social deduction game for 4–20 players. Each player joins on their own phone, and the app runs the game in place of a human narrator.

**Status: alpha.** The project has been tried with a real group and has automated tests for the current game flow. Multiplayer device checks for reconnection, timing and rematches are still pending.

## Current features

- Six-digit rooms, host controls, and Classic and Extended modes.
- Random role assignment and private role reveal. Night starts when all players confirm or after 30 seconds.
- Parallel night actions, mafia runoff voting and private mafia vote visibility.
- Morning results and a private result for the Detective. Morning confirmation has a 15-second limit.
- Timed discussion with majority skip and vote withdrawal, elimination voting and automatic winner detection.
- WebSocket updates, session restoration, spectator mode for eliminated players, and same-room rematches.
- Serbian and English interface.

## Stack and project structure

| Directory | Contents |
| --- | --- |
| `backend/` | Java 21, Spring Boot, Maven Wrapper, REST and WebSocket services, game rules, JUnit tests |
| `backend/scripts/` | Python 3 interactive and autonomous simulators |
| `mobile/` | React Native, TypeScript, Expo SDK 58 and Expo Router for iOS and Android |
| `mobile/tests/` | Node.js tests for session refresh ordering |

The backend controls game state and phase transitions. See [AGENTS.md](AGENTS.md) for role rules, verification history and development priorities.

## Run locally

Start the backend from the repository root:

```sh
cd backend
./mvnw spring-boot:run
```

The backend listens on port 8080. From the repository root in a separate terminal, on macOS:

```sh
cd mobile
npm ci
EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8080/api" npx expo start --lan
```

If Wi-Fi uses a different interface, use the computer's LAN IP address in `EXPO_PUBLIC_API_URL`. Connect the phones and computer to the same Wi-Fi network. Open the project in Expo Go using the QR code printed by Expo, then create a room and share its six-digit code with the other players. See the [mobile guide](mobile/README.md) for frontend checks.

## Automated tests

Run these from the repository root:

```sh
(cd backend && ./mvnw clean test)
(cd mobile && node --test tests/*.test.mjs)
(cd mobile && npx tsc --noEmit)
(cd mobile && npx eslint src)
```

## Simulators

**Interactive.** Start the backend on port 8080 and create a room on a phone with space for the host and bots. Run the script and enter the room code. It adds five bots by default. Start each game or rematch on the phone.

```sh
python3 backend/scripts/simulate_players.py
```

The simulator keeps the bots for rematches and can resume an active game
after a restart. Use `--bots 3` through `--bots 19` to choose the count,
`--skip-discussion` for automatic skip votes, and `--no-confirm-roles` or
`--no-confirm-morning` to exercise the server timers. See
[AGENTS.md](AGENTS.md) for local session storage and recovery limits.

**Autonomous.** Run a separate backend instance for the full integration matrix. In one terminal from the repository root:

```sh
cd backend
./mvnw spring-boot:run '-Dspring-boot.run.arguments=--server.port=18080 --server.address=127.0.0.1'
```

In another terminal from the repository root:

```sh
python3 backend/scripts/simulate_full_game.py --suite --seed 20261127
```

The suite runs 12 games including same-room rematches, with normal phase durations. The seed controls bot choices. The server randomly assigns roles.

## Current limitations

- Rooms and games live in backend memory. A backend restart clears them.
- Local play requires network access to the development backend. Production hosting and persistent room storage are still planned.
- Secure session restoration depends on the room still existing. Force-close recovery, Wi-Fi interruption and foreground timer resynchronization still need practical iOS and Android verification.
