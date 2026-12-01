export const AUDIO_CATEGORIES = ['MUSIC', 'AMBIENCE', 'SOUND_EFFECTS', 'NARRATOR'] as const;
export type Category = typeof AUDIO_CATEGORIES[number];
export type Preferences = Record<Category, { enabled: boolean; volume: number }> & { vibration: boolean };

export function defaults(): Preferences {
  return {
    MUSIC: { enabled: true, volume: 0.4 },
    AMBIENCE: { enabled: true, volume: 0.35 },
    SOUND_EFFECTS: { enabled: true, volume: 0.7 },
    NARRATOR: { enabled: true, volume: 1 },
    vibration: true,
  };
}

export function validatePreferences(value: unknown): Preferences {
  const preferences = defaults();
  if (!value || typeof value !== 'object') return preferences;
  const stored = value as Partial<Preferences>;
  for (const category of AUDIO_CATEGORIES) {
    const item = stored[category];
    if (typeof item?.enabled === 'boolean') preferences[category].enabled = item.enabled;
    if (typeof item?.volume === 'number' && Number.isFinite(item.volume) && item.volume >= 0 && item.volume <= 1) {
      preferences[category].volume = item.volume;
    }
  }
  if (typeof stored.vibration === 'boolean') preferences.vibration = stored.vibration;
  return preferences;
}

export function preferenceStorage(storage: {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}) {
  const key = 'mafija.audio.preferences';
  let writes: Promise<void> = Promise.resolve();
  let revision = 0;
  return {
    async load() {
      await writes;
      const raw = await storage.getItem(key);
      try {
        const entry = JSON.parse(raw ?? 'null');
        return validatePreferences(entry?.version === 1 ? entry.preferences : null);
      } catch {
        return defaults();
      }
    },
    save(preferences: Preferences) {
      const current = ++revision;
      const json = JSON.stringify({ version: 1, preferences });
      const operation = writes.then(async () => {
        if (current === revision) await storage.setItem(key, json);
      });
      writes = operation.catch(() => {});
      return operation;
    },
  };
}

export function createPreferenceStore(storage: ReturnType<typeof preferenceStorage>) {
  let snapshot = { preferences: defaults(), ready: false, storageError: false };
  let loading: Promise<void> | undefined;
  let revision = 0;
  const listeners = new Set<() => void>();

  function publish(update: Partial<typeof snapshot>) {
    snapshot = { ...snapshot, ...update };
    for (const listener of listeners) listener();
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    load() {
      if (snapshot.ready) return Promise.resolve();
      loading ??= storage.load().then(
        preferences => publish({ preferences, ready: true, storageError: false }),
        () => publish({ storageError: true }),
      ).finally(() => { loading = undefined; });
      return loading;
    },
    update(change: (current: Preferences) => Preferences) {
      if (!snapshot.ready) return;
      const preferences = validatePreferences(change(snapshot.preferences));
      const current = ++revision;
      publish({ preferences });
      void storage.save(preferences).then(
        () => { if (current === revision && snapshot.storageError) publish({ storageError: false }); },
        () => { if (current === revision) publish({ storageError: true }); },
      );
    },
  };
}

export function publicPreferences(local: Preferences, mix?: {
  master: number; music: number; ambience: number; effects: number; narrator: number;
}): Preferences {
  if (!mix) return local;
  const adjust = (category: Category, percent: number) => ({
    ...local[category], volume: local[category].volume * mix.master * percent / 10000,
  });
  return {
    MUSIC: adjust('MUSIC', mix.music),
    AMBIENCE: adjust('AMBIENCE', mix.ambience),
    SOUND_EFFECTS: adjust('SOUND_EFFECTS', mix.effects),
    NARRATOR: adjust('NARRATOR', mix.narrator),
    vibration: local.vibration,
  };
}
