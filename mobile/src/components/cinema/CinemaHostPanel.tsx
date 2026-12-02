import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { API_BASE_URL } from '../../constants/api';
import { Colors } from '../../constants/colors';
import { useLanguage } from '../../i18n/LanguageContext';
import { ApiError, request } from '../../services/roomService';
import { useRoom } from '../../stores/RoomContext';
import type { RoomSession } from '../../types/room';
import { AppButton } from '../ui/AppButton';
import { InvestigationButton } from '../investigation/controls';
import { investigation } from '../investigation/theme';

const labels = {
  sr: {
    open: 'Cinema Party TV', close: 'Zatvori Cinema Party TV', enable: 'Aktiviraj', disable: 'Deaktiviraj',
    issue: 'Generiši novi kod', approve: 'Potvrdi povezivanje', decline: 'Odbij povezivanje',
    disconnect: 'Diskonektuj TV', replace: 'Zameni TV', connected: 'TV sesija je povezana',
    disconnected: 'TV sesija nije povezana', pending: 'TV čeka tvoju potvrdu',
    address: 'Otvori u Chrome-u na MacBook-u', room: 'Kod sobe', expires: 'Kod važi još',
    unavailable: 'Cinema Party TV nije dostupan na ovom serveru.', error: 'Cinema zahtev nije uspeo.',
    loading: 'Učitavanje Cinema podešavanja…',
  },
  en: {
    open: 'Cinema Party TV', close: 'Close Cinema Party TV', enable: 'Enable', disable: 'Disable',
    issue: 'Generate new code', approve: 'Approve pairing', decline: 'Decline pairing',
    disconnect: 'Disconnect TV', replace: 'Replace TV', connected: 'TV session connected',
    disconnected: 'No TV session connected', pending: 'TV is awaiting your approval',
    address: 'Open in Chrome on the MacBook', room: 'Room code', expires: 'Code expires in',
    unavailable: 'Cinema Party TV is unavailable on this server.', error: 'The Cinema request failed.',
    loading: 'Loading Cinema settings…',
  },
};

type Status = {
  enabled: boolean;
  connected: boolean;
  code: string | null;
  expiresAt: string | null;
  attemptId: string | null;
  serverNow: string;
};
type Action = 'ENABLE' | 'DISABLE' | 'ISSUE' | 'APPROVE' | 'DECLINE' | 'DISCONNECT' | 'REPLACE';

export function isCinemaHost(session: RoomSession | null) {
  return session?.room.players.some(player => player.id === session.playerId && player.host && !player.departed) ?? false;
}

export function CinemaHostPanel({ investigationStyle = false, embedded = false }: {
  investigationStyle?: boolean; embedded?: boolean;
} = {}) {
  const { session } = useRoom();
  if (!session || !isCinemaHost(session)) return null;
  return <HostPanel key={session.room.id} code={session.room.code} token={session.sessionToken}
    investigationStyle={investigationStyle} embedded={embedded} />;
}

function CinemaAction({ label, onPress, busy, themed }: {
  label: string; onPress: () => void; busy: boolean; themed: boolean;
}) {
  return themed ? <InvestigationButton label={label} variant="outline" disabled={busy} onPress={onPress} />
    : <AppButton title={label} variant="text" disabled={busy} onPress={onPress} />;
}

function HostPanel({ code, token, investigationStyle, embedded }: {
  code: string; token: string; investigationStyle: boolean; embedded: boolean;
}) {
  const { language } = useLanguage();
  const t = labels[language];
  const [expanded, setExpanded] = useState(false);
  const open = embedded || expanded;
  const [status, setStatus] = useState<Status>();
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'error' | 'unavailable'>();
  const windowRef = useRef({ deadline: 0, poll: undefined as AbortController | undefined,
    command: undefined as AbortController | undefined });
  const path = `/rooms/${code}/cinema`;

  function display(next: Status) {
    const remaining = next.expiresAt ? Date.parse(next.expiresAt) - Date.parse(next.serverNow) : 0;
    windowRef.current.deadline = Date.now() + remaining;
    setSeconds(Math.max(0, Math.ceil(remaining / 1000)));
    setStatus(next);
  }

  useEffect(() => {
    if (!open) return;
    const work = windowRef.current;
    let active = true;
    function update() {
      setSeconds(Math.max(0, Math.ceil((work.deadline - Date.now()) / 1000)));
      if (work.poll || work.command) return;
      const controller = new AbortController();
      work.poll = controller;
      void request<Status>(path, { headers: { 'X-Session-Token': token }, signal: controller.signal })
        .then(next => {
          if (active && !controller.signal.aborted) {
            display(next);
            setError(current => current === 'unavailable' ? undefined : current);
          }
        })
        .catch((failure: unknown) => {
          if (!active || controller.signal.aborted) return;
          setStatus(undefined);
          setError(failure instanceof ApiError && failure.status === 404 ? 'unavailable' : 'error');
        })
        .finally(() => { if (work.poll === controller) work.poll = undefined; });
    }
    update();
    const timer = setInterval(update, 1000);
    return () => {
      active = false;
      clearInterval(timer);
      work.poll?.abort();
      work.command?.abort();
    };
  }, [open, path, token]);

  async function send(action: Action) {
    const work = windowRef.current;
    if (work.command) return;
    work.poll?.abort();
    const controller = new AbortController();
    work.command = controller;
    setBusy(true);
    setError(undefined);
    try {
      const next = await request<Status>(path, {
        method: 'POST', headers: { 'X-Session-Token': token }, signal: controller.signal,
        body: JSON.stringify({ action, attemptId: status?.attemptId }),
      });
      if (!controller.signal.aborted) display(next);
    } catch {
      if (!controller.signal.aborted) setError('error');
    } finally {
      if (work.command === controller) work.command = undefined;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const ink = (style: typeof styles.text | typeof styles.code) => embedded
    ? [style, styles.sheetInk] : investigationStyle ? [style, styles.investigationInk] : style;

  const content = open && <>
    <Text style={ink(styles.text)}>{t.address}</Text>
    <Text style={ink(styles.text)} selectable>{new URL('/tv/', API_BASE_URL).href}</Text>
    <Text style={ink(styles.text)}>{t.room} {code}</Text>
    {status && !status.enabled && <CinemaAction label={t.enable} busy={busy} themed={investigationStyle} onPress={() => void send('ENABLE')} />}
    {status?.enabled && <>
      <Text style={ink(styles.text)}>{status.connected ? t.connected : t.disconnected}</Text>
      {status.connected ? <>
        {<CinemaAction label={t.disconnect} busy={busy} themed={investigationStyle} onPress={() => void send('DISCONNECT')} />}
        {<CinemaAction label={t.replace} busy={busy} themed={investigationStyle} onPress={() => void send('REPLACE')} />}
      </> : <CinemaAction label={t.issue} busy={busy} themed={investigationStyle} onPress={() => void send('ISSUE')} />}
      {status.code && seconds > 0 && <>
        <Text style={ink(styles.code)} selectable>{status.code}</Text>
        <Text style={ink(styles.text)}>{t.expires} {seconds} s</Text>
      </>}
      {status.attemptId && <>
        <Text style={ink(styles.text)}>{t.pending}</Text>
        {<CinemaAction label={t.approve} busy={busy} themed={investigationStyle} onPress={() => void send('APPROVE')} />}
        {<CinemaAction label={t.decline} busy={busy} themed={investigationStyle} onPress={() => void send('DECLINE')} />}
      </>}
      {<CinemaAction label={t.disable} busy={busy} themed={investigationStyle} onPress={() => void send('DISABLE')} />}
    </>}
    {error && <Text accessibilityLiveRegion="polite" style={ink(styles.text)}>{t[error]}</Text>}
    {!status && !error && <Text style={ink(styles.text)}>{t.loading}</Text>}
  </>;

  if (embedded) return content;

  return (
    <View style={investigationStyle ? styles.investigationPanel : styles.panel}>
      <CinemaAction label={open ? t.close : t.open} busy={busy} themed={investigationStyle}
        onPress={() => { setExpanded(!expanded); setStatus(undefined); setError(undefined); }} />
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  investigationPanel: { gap: investigation.space.sm },
  investigationInk: { color: investigation.color.light },
  sheetInk: { color: investigation.color.ink },
  panel: { backgroundColor: Colors.surface, borderRadius: 12, paddingHorizontal: 12, gap: 4 },
  text: { color: Colors.text, fontSize: 15 },
  code: { color: Colors.gold, fontWeight: '700', fontSize: 24, letterSpacing: 3 },
});
