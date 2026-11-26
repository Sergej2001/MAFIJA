export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  'http://192.168.0.41:8080/api';

export const API_TIMEOUT = 10000;

export const WS_BASE_URL = API_BASE_URL
  .replace(/^http/, 'ws')
  .replace(/\/api\/?$/, '');

export const WS_RECONNECT_DELAY = 2000;