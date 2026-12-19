import { Image } from 'expo-image';
import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export type DaySlot = 'morning' | 'daytime' | 'evening' | 'night';

const LANDSCAPES: Record<DaySlot, number> = {
  morning: require('../../assets/images/today-morning.png'),
  daytime: require('../../assets/images/today-daytime.png'),
  evening: require('../../assets/images/today-evening.png'),
  night: require('../../assets/images/today-night.png'),
};

const SKIES: Record<DaySlot, { light: string[]; dark: string[]; ink: 'dark' | 'light' }> = {
  morning: { light: ['#8fc3ec', '#b9dbf3', '#e4eef4', '#f6eedf'], dark: ['#0e2140', '#1a3560', '#34497a', '#5b5f86'], ink: 'dark' },
  daytime: { light: ['#6fb0e6', '#a9d3f3', '#d8ebf7', '#eef4f3'], dark: ['#0b1d38', '#14325a', '#244b74', '#3f5f80'], ink: 'dark' },
  evening: { light: ['#5d4a8c', '#a8679a', '#e59c7c', '#f6d3a8'], dark: ['#1d1838', '#3b2a55', '#6b3f5e', '#8a5a5e'], ink: 'light' },
  night: { light: ['#050b1c', '#0c1a3d', '#1d2f63', '#2f3f78'], dark: ['#050b1c', '#0c1a3d', '#1d2f63', '#2f3f78'], ink: 'light' },
};

export function daySlot(hour: number): DaySlot {
  return hour >= 5 && hour < 11 ? 'morning' : hour >= 11 && hour < 17 ? 'daytime' : hour >= 17 && hour < 21 ? 'evening' : 'night';
}

export function daySky(slot: DaySlot, dark: boolean) {
  const sky = SKIES[slot];
  const light = sky.ink === 'dark' && !dark;
  return { colors: dark ? sky.dark : sky.light, ink: light ? '#10304e' : '#f4f6ff', bar: light ? 'dark' as const : 'light' as const };
}

export function DaySky({ slot, dark, width, sink = 0 }: { slot: DaySlot; dark: boolean; width: number; sink?: number }) {
  const id = `sky${useId().replace(/[^a-z0-9]/gi, '')}`;
  const colors = daySky(slot, dark).colors;
  const landscapeWidth = Math.max(width * 1.9, 720);
  return <>
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {colors.map((color, index, all) => <Stop key={color + index} offset={index / (all.length - 1)} stopColor={color} />)}
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
    <Image source={LANDSCAPES[slot]} accessible={false} alt="" contentFit="contain"
      style={{ position: 'absolute', width: landscapeWidth, height: landscapeWidth / 3, left: -(landscapeWidth - width) * 0.93,
        bottom: -6 - sink, opacity: dark && slot !== 'night' ? 0.82 : 1 }} />
  </>;
}
