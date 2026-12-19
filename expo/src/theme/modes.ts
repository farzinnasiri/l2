import { BatteryCharging, BookOpen, Brain, BrainCircuit, Footprints, Images, MessageSquareText, Mic, ScanText, GraduationCap, type LucideIcon } from 'lucide-react-native';

export type ModeIdentity = { label: string; Icon: LucideIcon; ink: string; tint: string };

export const MODE_IDENTITY = {
  guided_learning: { label: 'Learn with L2', Icon: BrainCircuit, ink: '#7645cf', tint: '#f5f0ff' },
  roleplay: { label: 'Roleplay', Icon: MessageSquareText, ink: '#14945b', tint: '#ecfdf5' },
  reading_lab: { label: 'Reading Lab', Icon: BookOpen, ink: '#1976c6', tint: '#eff6ff' },
  scene_description: { label: 'Describe a scene', Icon: Images, ink: '#dd7227', tint: '#fff4ea' },
  zone: { label: 'In the Zone', Icon: BatteryCharging, ink: '#9a6700', tint: '#fff5d9' },
  life: { label: 'Borgo', Icon: Footprints, ink: '#826444', tint: '#f3ebdd' },
} as const satisfies Record<string, ModeIdentity>;

export const ZONE_GOLD = { fill: '#f5c451', pressed: '#eab63c', ink: '#2b1d00' } as const;

export type IdentityMode = keyof typeof MODE_IDENTITY;

export function activityIdentity(launchKind: string): ModeIdentity | undefined {
  switch (launchKind) {
    case 'guided_learning': return MODE_IDENTITY.guided_learning;
    case 'roleplay': return MODE_IDENTITY.roleplay;
    case 'reading': case 'reading_lab': return MODE_IDENTITY.reading_lab;
    case 'scene_description': return MODE_IDENTITY.scene_description;
    case 'zone': return MODE_IDENTITY.zone;
    case 'speaking': return { ...MODE_IDENTITY.roleplay, label: 'Speaking', Icon: Mic };
    default: return undefined;
  }
}

export const ACTIVITY_ICONS: Record<string, LucideIcon> = {
  practice: Brain, reading: BookOpen, reading_lab: BookOpen, roleplay: MessageSquareText, guided_learning: BrainCircuit,
  scene_description: Images, capture: ScanText, zone: BatteryCharging, speaking: Mic, challenge_exam: GraduationCap,
};

export function modeColors(identity: ModeIdentity, dark: boolean) {
  return dark
    ? { ink: lighten(identity.ink), surface: identity.ink + '26', border: identity.ink + '47', onInk: '#0b0e11' }
    : { ink: identity.ink, surface: identity.tint, border: identity.ink + '1f', onInk: '#ffffff' };
}

function lighten(hex: string) {
  const value = parseInt(hex.slice(1), 16);
  const mix = (channel: number) => Math.round(channel + (255 - channel) * 0.42);
  const r = mix(value >> 16), g = mix((value >> 8) & 255), b = mix(value & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
