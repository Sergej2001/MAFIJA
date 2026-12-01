import type { Language } from './translations';

type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};

export function languagePreference(storage: Storage) {
  const key = 'mafija.language';
  let writes: Promise<void> = Promise.resolve();
  return {
    async read(): Promise<Language | null> {
      await writes;
      const value = await storage.getItem(key).catch(() => null);
      return value === 'sr' || value === 'en' ? value : null;
    },
    save(language: Language) {
      writes = writes.then(() => storage.setItem(key, language)).catch(() => {});
      return writes;
    },
  };
}
