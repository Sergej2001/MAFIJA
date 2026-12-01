import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { API_BASE_URL } from '../../constants/api';
import { Colors } from '../../constants/colors';
import { useLanguage } from '../../i18n/LanguageContext';
import { ApiError, request } from '../../services/roomService';
import { useRoom } from '../../stores/RoomContext';
import { AppButton } from '../ui/AppButton';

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

export function CinemaHostPanel() {
  const { session } = useRoom();
  if (!session?.room.players.some(player => player.id === session.playerId && player.host && !player.departed)) {
    return null;
  }
  return <HostPanel key={session.room.id} code={session.room.code} token={session.sessionToken} />;
}

function HostPanel({ code, token }: { code: string; token: string }) {
  const { language } = useLanguage();
  const t = labels[language];
  const [open, setOpen] = useState(false);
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

  const button = (title: string, action: Action) =>
    <AppButton title={title} variant="text" disabled={busy} onPress={() => void send(action)} />;

  return (
    <View style={styles.panel}>
      <AppButton title={open ? t.close : t.open} variant="text" disabled={busy}
        onPress={() => { setOpen(!open); setStatus(undefined); setError(undefined); }} />
      {open && <>
        <Text style={styles.text}>{t.address}</Text>
        <Text style={styles.text} selectable>{new URL('/tv/', API_BASE_URL).href}</Text>
        <Text style={styles.text}>{t.room} {code}</Text>
        {status && !status.enabled && button(t.enable, 'ENABLE')}
        {status?.enabled && <>
          <Text style={styles.text}>{status.connected ? t.connected : t.disconnected}</Text>
          {status.connected ? <>
            {button(t.disconnect, 'DISCONNECT')}
            {button(t.replace, 'REPLACE')}
          </> : button(t.issue, 'ISSUE')}
          {status.code && seconds > 0 && <>
            <Text style={styles.code} selectable>{status.code}</Text>
            <Text style={styles.text}>{t.expires} {seconds} s</Text>
          </>}
          {status.attemptId && <>
            <Text style={styles.text}>{t.pending}</Text>
            {button(t.approve, 'APPROVE')}
            {button(t.decline, 'DECLINE')}
          </>}
          {button(t.disable, 'DISABLE')}
        </>}
        {error && <Text accessibilityLiveRegion="polite" style={styles.text}>{t[error]}</Text>}
        {!status && !error && <Text style={styles.text}>{t.loading}</Text>}
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: Colors.surface, borderRadius: 12, paddingHorizontal: 12, gap: 4 },
  text: { color: Colors.text, fontSize: 15 },
  code: { color: Colors.gold, fontWeight: '700', fontSize: 24, letterSpacing: 3 },
});
