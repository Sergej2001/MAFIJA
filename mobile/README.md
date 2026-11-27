# MAFIJA mobile

The Expo app uses Expo Router. Screens are in `src/app/`.

From this directory, install dependencies with `npm ci`. Start the backend from `../backend` with `./mvnw spring-boot:run`. For testing on a phone, connect the phone and computer to the same Wi-Fi network and start Expo with:

```sh
EXPO_PUBLIC_API_URL="http://$(ipconfig getifaddr en0):8080/api" npx expo start --lan
```

Open the project in Expo Go. The backend address must be reachable from the phone.

Run the mobile checks from this directory:

```sh
npx tsc --noEmit
npx eslint src
node --test tests/*.test.mjs
```

See [AGENTS.md in the project root](../AGENTS.md) for backend and integration simulation commands.
