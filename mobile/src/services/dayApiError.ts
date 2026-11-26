import { DayApiError } from './dayService';

import {
  dayTranslations,
} from '../i18n/dayTranslations';

type DayTranslations =
  (typeof dayTranslations)['sr' | 'en'];

export function getDayApiErrorMessage(

  error: unknown,

  translations: DayTranslations

): string {

  if (error instanceof DayApiError) {

    switch (error.status) {

      case 400:

        return translations.invalidRequest;

      case 401:

        return translations.unauthorized;

      case 403:

        return translations.forbidden;

      case 409:

        return translations.conflict;

      default:

        return translations.connectionError;
    }
  }

  return translations.connectionError;
}