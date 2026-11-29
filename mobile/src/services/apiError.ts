import { ApiError } from './roomApiError';
import { customErrorMessageForCode } from '../i18n/customRoomTranslations';
import { isCustomErrorCode } from './roomSettings';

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
export function getCustomApiErrorMessage(error: unknown, language: Language): string | undefined {
  if (!(error instanceof ApiError) || !isCustomErrorCode(error.code)) return;
  return customErrorMessageForCode(error.code, language, error.playerCount);
}
