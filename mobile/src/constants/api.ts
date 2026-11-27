import { resolveApiConfiguration } from '../services/apiConfiguration';

const configuration = resolveApiConfiguration(
  process.env.EXPO_PUBLIC_API_URL,
  process.env.EXPO_PUBLIC_LAN_BUILD !== '1' && !__DEV__,
);

export const API_CONFIGURED = configuration !== null;
export const API_BASE_URL = configuration?.api ?? '';
export const WS_BASE_URL = configuration?.websocket ?? '';
export const API_TIMEOUT = 10000;
export const WS_RECONNECT_DELAY = 2000;
