import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { languagePreference } from './languagePreference';

import {
  Language,
  translations,
} from './translations';

type LanguageContextType = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (typeof translations)[Language];
};

const LanguageContext =
  createContext<LanguageContextType | undefined>(
    undefined
  );

const preference = languagePreference(AsyncStorage);

export function LanguageProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [language, applyLanguage] =
    useState<Language>('sr');
  const changed = useRef(false);

  useEffect(() => {
    let active = true;
    void preference.read().then(saved => {
      if (active && !changed.current && saved) applyLanguage(saved);
    });
    return () => { active = false; };
  }, []);

  function setLanguage(next: Language) {
    changed.current = true;
    applyLanguage(next);
    void preference.save(next);
  }

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t: translations[language],
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error(
      'useLanguage must be used within LanguageProvider'
    );
  }

  return context;
}