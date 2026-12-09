import { createAudioPlayer } from 'expo-audio';
import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';
import { Platform } from 'react-native';

export const soundEffects = {
  success: require('../../assets/sounds/success.wav'), error: require('../../assets/sounds/error.wav'),
  hard: require('../../assets/sounds/hard.wav'), mastery: require('../../assets/sounds/mastery.wav'),
  record: require('../../assets/sounds/record.wav'), milestone: require('../../assets/sounds/milestone.wav'),
};
export type Effect = keyof typeof soundEffects;
let player: ReturnType<typeof createAudioPlayer> | undefined;
let release: ReturnType<typeof setTimeout> | undefined;

export async function playFeedback(effect: Effect, options: { vibration: boolean; sound: boolean }, fallback = false) {
  if (Platform.OS !== 'android') return;
  const operations: Promise<unknown>[] = [];
  if (options.vibration) {
    const haptic = effect === 'error' ? AndroidHaptics.Reject : effect === 'hard' ? AndroidHaptics.Segment_Tick : AndroidHaptics.Confirm;
    operations.push(performAndroidHapticsAsync(haptic).catch((error: unknown) => {
      if (!fallback) throw error;
      return performAndroidHapticsAsync(AndroidHaptics.Virtual_Key);
    }));
  }
  if (options.sound) operations.push(Promise.resolve().then(() => {
    clearTimeout(release);
    player?.remove();
    const next = createAudioPlayer(soundEffects[effect]);
    player = next;
    next.play();
    release = setTimeout(() => { if (player === next) { next.remove(); player = undefined; } }, 900);
  }));
  await Promise.all(operations);
}
