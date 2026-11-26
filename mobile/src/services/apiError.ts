import { ApiError } from './roomService';

import type {
  Language,
  translations,
} from '../i18n/translations';

type NetworkTranslations =
  (typeof translations)[Language]['network'];

export function getApiErrorMessage(
  error: unknown,
  t: NetworkTranslations
): string {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 400:
        return t.invalidRequest;

      case 401:
        return t.unauthorized;

      case 404:
        return t.roomNotFound;

      case 409:
        return t.conflict;

      default:
        return t.serverError;
    }
  }

  return t.connection;
}