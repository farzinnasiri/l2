import type { CSSProperties } from 'react';
import { DurationDial } from '@l2/domains/learning-plan/ui/duration-dial';
import { useColors } from '@/components/ui';
import type { ExposureDurationProps } from './exposure-duration';
import styles from './exposure-duration.module.css';

export function ExposureDuration(props: ExposureDurationProps) {
  const p = useColors();
  const colors = { '--foreground': p.text, '--muted-foreground': p.muted, '--background': p.background,
    '--primary': p.accent, '--muted': p.mutedSurface, '--border': p.border, '--ring': p.focus,
    '--duration-fast': '160ms', '--duration-press': '100ms', '--ease-out-quint': 'cubic-bezier(.22,1,.36,1)' } as CSSProperties;
  return <div className={styles.dial} style={colors}><DurationDial {...props} /></div>;
}
