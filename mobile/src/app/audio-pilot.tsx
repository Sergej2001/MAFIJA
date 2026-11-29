import { Slider } from '@expo/ui/community/slider';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AUDIO_PILOT_ENABLED, useAudio } from '../audio/AudioProvider';
import { AUDIO_CATEGORIES, defaults } from '../audio/preferences';
import { Colors } from '../constants/colors';

const categoryLabels = {
  MUSIC: 'Music', AMBIENCE: 'Ambience', SOUND_EFFECTS: 'Sound Effects', NARRATOR: 'Narrator',
};

function Control({ title, onPress, disabled }: { title: string; onPress(): void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [styles.control, (disabled || pressed) && styles.dim]}>
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
      {children}
    </View>
  );
}

function Pilot() {
  const { manager, preferences, update, ready, storageError, loadPreferences, vibrate } = useAudio();
  const [diagnostics, setDiagnostics] = useState(() => manager.diagnostics());

  useFocusEffect(useCallback(() => {
    const timer = setInterval(() => setDiagnostics(manager.diagnostics()), 200);
    return () => {
      clearInterval(timer);
      manager.stopAll();
      manager.setPlaysInSilentMode(false);
    };
  }, [manager]));

  const music = (key: string) => void manager.play('MUSIC', key, { loop: true, fadeMs: 1500, crossfade: true });
  const narrator = (key: string) => manager.enqueueNarration(key);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>Audio pilot</Text>
        <Control title="Close" onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/');
        }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Section title="Pilot audio session">
          <View style={styles.between}>
            <Text style={styles.label}>Allow public audio in Silent Mode</Text>
            <Switch accessibilityLabel="Allow public audio in Silent Mode" value={diagnostics.playsInSilentMode}
              onValueChange={enabled => {
                manager.setPlaysInSilentMode(enabled);
                setDiagnostics(manager.diagnostics());
              }} />
          </View>
          <Text style={styles.detail}>
            {diagnostics.playsInSilentMode ? 'Public audio test' : 'Silent Mode respected · private effect test'}
            {' · Changing mode stops playback.'}
          </Text>
        </Section>
        <Section title="Music">
          <View style={styles.controls}>
            <Control title="Play A" onPress={() => music('musicA')} />
            <Control title="Play B" onPress={() => music('musicB')} />
            <Control title="Pause" onPress={() => manager.pause('MUSIC')} />
            <Control title="Resume" onPress={() => manager.resume('MUSIC')} />
            <Control title="Stop" onPress={() => manager.stop('MUSIC', 1500)} />
          </View>
        </Section>
        <Section title="Ambience">
          <View style={styles.controls}>
            <Control title="Play" onPress={() => void manager.play('AMBIENCE', 'ambience', { loop: true, fadeMs: 500 })} />
            <Control title="Stop" onPress={() => manager.stop('AMBIENCE')} />
          </View>
        </Section>
        <Section title="Sound Effects">
          <Control title="Test" onPress={() => void manager.play('SOUND_EFFECTS', 'effect')} />
        </Section>
        <Section title="Narrator">
          <View style={styles.controls}>
            <Control title="Test A" onPress={() => narrator('voiceA')} />
            <Control title="Test B" onPress={() => narrator('voiceB')} />
            <Control title="Sequence" onPress={() => { narrator('voiceA'); narrator('voiceB'); }} />
          </View>
        </Section>
        <Section title="Vibrations">
          <View style={styles.between}>
            <Control title="Test" disabled={!preferences.vibration} onPress={vibrate} />
            <Switch accessibilityLabel="Vibrations" value={preferences.vibration} disabled={!ready}
              onValueChange={vibration => update(current => ({ ...current, vibration }))} />
          </View>
        </Section>
        <Section title="Volume">
          {AUDIO_CATEGORIES.map(category => {
            const settings = preferences[category];
            const label = categoryLabels[category];
            return (
              <View key={category}>
                <View style={styles.between}>
                  <Text style={styles.label}>{label} · {Math.round(settings.volume * 100)}%</Text>
                  <Switch accessibilityLabel={`Enable ${label}`} disabled={!ready} value={settings.enabled}
                    onValueChange={enabled => update(current => ({ ...current, [category]: { ...current[category], enabled } }))} />
                </View>
                {ready && <Slider accessibilityLabel={`${label} volume`} value={settings.volume}
                  minimumValue={0} maximumValue={1} step={0.01} minimumTrackTintColor={Colors.gold}
                  onValueChange={volume => update(current => ({ ...current, [category]: { ...current[category], volume } }))} />}
              </View>
            );
          })}
        </Section>
        <Section title="Global">
          <View style={styles.controls}>
            <Control title="Stop all" onPress={() => manager.stopAll()} />
            <Control title="Reset" disabled={!ready} onPress={() => update(defaults)} />
          </View>
        </Section>
        <Section title="Diagnostics">
          <Text style={styles.detail}>Manager · {diagnostics.status}</Text>
          <Text style={styles.detail}>Loading · {diagnostics.loading.join(', ') || 'None'}</Text>
          <Text style={styles.detail}>Active players · {diagnostics.players.length}</Text>
          {diagnostics.players.map(player => (
            <Text key={player.id} style={styles.detail}>
              {player.category} · {player.key} · {player.playback}
            </Text>
          ))}
          <Text style={styles.detail}>Narrator queue · {diagnostics.narration.join(' → ') || 'Empty'}</Text>
          {!ready && storageError && <Control title="Retry preferences" onPress={() => void loadPreferences()} />}
          <Text style={storageError || diagnostics.lastError ? styles.error : styles.detail}>
            Last error · {storageError ? (ready ? 'Preferences could not be saved' : 'Preferences could not be loaded') : diagnostics.lastError ?? 'None'}
          </Text>
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingBottom: 6 },
  title: { color: Colors.gold, fontSize: 21, fontWeight: '700' },
  content: { padding: 12, paddingBottom: 24, gap: 8 },
  section: { backgroundColor: Colors.surface, borderRadius: 10, padding: 10, gap: 6 },
  heading: { color: Colors.gold, fontSize: 14, fontWeight: '700' },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  control: { alignSelf: 'flex-start', backgroundColor: Colors.surfaceLight, borderRadius: 7,
    minHeight: 36, justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 4 },
  buttonText: { color: Colors.text, fontSize: 13, fontWeight: '600' },
  label: { color: Colors.text, flexShrink: 1, fontSize: 13 },
  detail: { color: Colors.textSecondary, fontSize: 12 },
  error: { color: Colors.error, fontSize: 12 },
  dim: { opacity: 0.45 },
});

export default function AudioPilot() {
  if (!AUDIO_PILOT_ENABLED) return <Redirect href="/" />;
  return <Pilot />;
}
