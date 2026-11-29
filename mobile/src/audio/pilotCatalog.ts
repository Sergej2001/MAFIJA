import type { AudioSource } from './manager';

export const pilotCatalog: Record<string, AudioSource> = {
  musicA: require('../../assets/audio/pilot/music-a.wav'),
  musicB: require('../../assets/audio/pilot/music-b.wav'),
  ambience: require('../../assets/audio/pilot/ambience.wav'),
  effect: require('../../assets/audio/pilot/effect.wav'),
  voiceA: require('../../assets/audio/pilot/sequence-a.wav'),
  voiceB: require('../../assets/audio/pilot/sequence-b.wav'),
};
