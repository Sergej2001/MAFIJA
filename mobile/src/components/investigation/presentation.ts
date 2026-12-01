export type DossierStatus = 'active' | 'eliminated' | 'departed' | 'connected' | 'disconnected';
export type DossierSelection = 'available' | 'selected' | 'unavailable' | 'disabled' | 'confirmed';
export type InvestigationLanguage = 'sr' | 'en';

const labels = {
  sr: {
    active: 'U igri', eliminated: 'Eliminisan', departed: 'Napustio sobu', connected: 'Povezan',
    disconnected: 'Van mreže', host: 'Domaćin', selected: 'Izabran', unavailable: 'Nedostupan',
    disabled: 'Onemogućen', confirmed: 'Potvrđeno', available: 'Dostupan za izbor',
  },
  en: {
    active: 'In game', eliminated: 'Eliminated', departed: 'Left the room', connected: 'Connected',
    disconnected: 'Offline', host: 'Host', selected: 'Selected', unavailable: 'Unavailable',
    disabled: 'Disabled', confirmed: 'Confirmed', available: 'Available for selection',
  },
};

export function dossierState(status: DossierStatus, host: boolean, selection: DossierSelection | undefined,
                            language: InvestigationLanguage) {
  const copy = labels[language];
  return {
    publicLabel: [copy[status], host ? copy.host : null].filter(Boolean).join(' · '),
    selectionLabel: selection ? copy[selection] : undefined,
    selected: selection === 'selected' || selection === 'confirmed',
    disabled: selection === 'disabled' || selection === 'unavailable' || selection === 'confirmed',
    crossedOut: status === 'eliminated',
  };
}

export function dossierColumns(width: number, fontScale: number, maximum: 2 | 3) {
  const effectiveWidth = width / Math.max(1, fontScale);
  return maximum === 3 && effectiveWidth >= 356 ? 3 : effectiveWidth >= 224 ? 2 : 1;
}

export function roomCodeInput(value: string) {
  return value.replace(/[^0-9]/g, '').slice(0, 6);
}

export function timerDisplay(seconds: number) {
  const remaining = Number.isFinite(seconds) ? Math.max(0, Math.ceil(seconds)) : 0;
  return [Math.floor(remaining / 60), remaining % 60].map(part => String(part).padStart(2, '0')).join(':');
}
