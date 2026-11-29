# MAFIJA mobile

The iOS and Android client uses React Native, TypeScript, Expo SDK 58 and Expo Router. Screens are in `src/app/`. The Spring Boot backend controls game state, roles and phase deadlines.

## Run on a phone

Start the backend in `../backend` with `./mvnw spring-boot:run`. From this directory on macOS:

```sh
npm ci
EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8080/api" npx expo start --lan
```

Connect the computer and phone to the same Wi-Fi network. Open the project in Expo Go using the Expo QR code. If the command returns no IP address, set `EXPO_PUBLIC_API_URL` to the computer's Wi-Fi IP followed by `:8080/api`.

## Checks

```sh
node --test tests/*.test.mjs
npx tsc --noEmit
npx eslint src
CI=1 npx expo install --check
EXPO_PUBLIC_LAN_BUILD=1 EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8080/api" \
  npx expo export --platform all --output-dir dist
```

See the [project README](../README.md) for both simulators and the alpha status. See [project instructions](../AGENTS.md) for gameplay rules and outstanding device tests.
