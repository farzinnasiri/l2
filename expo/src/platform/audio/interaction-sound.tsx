import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { L2_SOUND_CATEGORIES, L2_SOUND_NAMES, L2_SOUND_VOLUME } from '@l2/platform/sensory/sensory-ui/config/l2-pack';
import { parseRole, type SoundRole } from '@l2/platform/sensory/sensory-ui/config/sound-roles';
import { decodeAudioData, playSound, type SoundPlayback } from '@l2/platform/sensory/sensory-ui/config/engine';

// Metro resolves packaged media from literal imports.
const assets: Record<(typeof L2_SOUND_NAMES)[SoundRole], string | number> = {
  tap_01: require('../../../../public/sounds/snd01/tap_01.mp3') as string | number,
  tap_02: require('../../../../public/sounds/snd01/tap_02.mp3') as string | number,
  toggle_on: require('../../../../public/sounds/snd01/toggle_on.mp3') as string | number,
  select: require('../../../../public/sounds/snd01/select.mp3') as string | number,
  transition_up: require('../../../../public/sounds/snd01/transition_up.mp3') as string | number,
  transition_down: require('../../../../public/sounds/snd01/transition_down.mp3') as string | number,
  swipe_01: require('../../../../public/sounds/snd01/swipe_01.mp3') as string | number,
  swipe_02: require('../../../../public/sounds/snd01/swipe_02.mp3') as string | number,
  tap_03: require('../../../../public/sounds/snd01/tap_03.mp3') as string | number,
  notification: require('../../../../public/sounds/snd01/notification.mp3') as string | number,
  caution: require('../../../../public/sounds/snd01/caution.mp3') as string | number,
  disabled: require('../../../../public/sounds/snd01/disabled.mp3') as string | number,
  celebration: require('../../../../public/sounds/snd01/celebration.mp3') as string | number,
};

/**
 * Sound and touch are one feedback language. On iOS and Android each sound
 * role that marks a commit also gets the matching system haptic, whether or
 * not sound effects are on. Taps, navigation and overlays stay silent to the
 * hand: the system already gives sheets and tabs their own feel, and a haptic
 * on every tap would teach people to turn haptics off.
 */
function haptic(role: SoundRole) {
  if (Platform.OS === 'web') return;
  const run = (): Promise<void> | undefined => {
    switch (role) {
      case 'interaction.toggle': return Haptics.selectionAsync();
      case 'interaction.confirm': return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      case 'notification.success':
      case 'hero.complete':
      case 'hero.milestone': return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      case 'notification.warning': return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      case 'notification.error': return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      default: return undefined;
    }
  };
  void run()?.catch(() => undefined);
}

const InteractionSound = createContext<(role?: SoundRole, volume?: number) => void>(() => {});

export function useInteractionSound() { return useContext(InteractionSound); }

export function InteractionSoundProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const players = useRef(new Map<number, AudioPlayer>());
  const playback = useRef<AudioPlayer | null>(null);
  const webPlayback = useRef<SoundPlayback | null>(null);
  const playbackState = useRef({ generation: 0 });
  useEffect(() => {
    if (!enabled || Platform.OS !== 'web') return;
    const preload = () => {
      for (const asset of Object.values(assets)) {
        if (typeof asset === 'string') void decodeAudioData(asset).catch(() => undefined);
      }
    };
    window.addEventListener('pointerdown', preload, { once: true });
    return () => window.removeEventListener('pointerdown', preload);
  }, [enabled]);
  useEffect(() => {
    const cache = players.current;
    const state = playbackState.current;
    return () => {
      state.generation++;
      webPlayback.current?.stop();
      webPlayback.current = null;
      for (const player of cache.values()) player.remove();
      cache.clear();
      playback.current = null;
    };
  }, [enabled]);

  const play = useCallback((role: SoundRole = 'interaction.tap', volume = 1) => {
    haptic(role);
    if (!enabled || !L2_SOUND_CATEGORIES[parseRole(role).category]) return;
    const state = playbackState.current;
    const request = ++state.generation;
    const source = assets[L2_SOUND_NAMES[role]];
    const gain = Math.max(0, Math.min(1, L2_SOUND_VOLUME * volume));
    if (Platform.OS === 'web' && typeof source === 'string') {
      void playSound(source, { volume: gain }).then(result => {
        if (state.generation === request) webPlayback.current = result;
        else result.stop();
      }).catch(() => undefined);
      return;
    }
    if (typeof source !== 'number') return;
    try {
      playback.current?.pause();
      const cached = players.current.get(source);
      const player = cached ?? createAudioPlayer(source);
      players.current.set(source, player);
      player.volume = gain;
      const start = () => {
        if (state.generation !== request) return;
        playback.current = player;
        player.play();
      };
      if (cached) void player.seekTo(0).then(start).catch(() => undefined);
      else start();
    } catch { /* Browser settings may prevent playback. */ }
  }, [enabled]);

  return <InteractionSound.Provider value={play}>{children}</InteractionSound.Provider>;
}
