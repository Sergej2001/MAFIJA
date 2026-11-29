import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioStatus } from 'expo-audio';
import type { AudioAdapter, Player } from './manager';

let modeUpdates: Promise<void> = Promise.resolve();

export const expoAudioAdapter: AudioAdapter = {
  async load(source, { loop, playsInSilentMode, signal, ended, failed, interrupted }) {
    const configured = modeUpdates.then(async () => {
      if (signal.aborted) return;
      await setAudioModeAsync({ shouldPlayInBackground: false, playsInSilentMode, interruptionMode: 'mixWithOthers' });
    });
    modeUpdates = configured.catch(() => {});
    await configured;
    if (signal.aborted) throw new Error('Audio load cancelled');

    return new Promise<Player>((resolve, reject) => {
      const native = createAudioPlayer(source, { updateInterval: 100, allowsExternalPlayback: false });
      let ready = false;
      let released = false;
      let started = false;
      let requested = false;
      let playTimeout: ReturnType<typeof setTimeout> | undefined;
      const timeout = setTimeout(fail, 5000);
      const subscription = native.addListener('playbackStatusUpdate', update);
      signal.addEventListener('abort', fail, { once: true });

      function release() {
        if (released) return;
        released = true;
        clearTimeout(timeout);
        clearTimeout(playTimeout);
        signal.removeEventListener('abort', fail);
        subscription.remove();
        try { native.pause(); } finally { native.release(); }
      }

      function fail() {
        if (released) return;
        release();
        if (ready) failed();
        else reject(new Error('Audio unavailable'));
      }

      function update(status: AudioStatus) {
        if (released) return;
        if (status.mediaServicesDidReset) {
          interrupted();
          return;
        }
        if (status.error) {
          fail();
          return;
        }
        if (!ready && status.isLoaded) {
          native.loop = loop;
          ready = true;
          clearTimeout(timeout);
          signal.removeEventListener('abort', fail);
          resolve({
            play() {
              requested = true;
              clearTimeout(playTimeout);
              playTimeout = setTimeout(fail, 5000);
              native.play();
            },
            pause() {
              requested = false;
              started = false;
              clearTimeout(playTimeout);
              native.pause();
            },
            volume(value) { native.volume = value; },
            status() {
              const status = native.currentStatus;
              if (status.playing) return 'Playing';
              if (status.isBuffering || (requested && !started)) return 'Starting';
              return 'Paused';
            },
            release,
          });
        }
        if (status.didJustFinish && !loop) ended();
        if (status.playing) {
          started = true;
          clearTimeout(playTimeout);
        } else if (started && requested && !status.isBuffering) interrupted();
      }

      update(native.currentStatus);
    });
  },
};
