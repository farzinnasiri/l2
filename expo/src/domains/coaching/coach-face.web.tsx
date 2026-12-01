import { L2Face, type L2Expression } from '@l2/platform/sensory/l2-face/l2-face';
import styles from './home-art.module.css';

export function CoachFace({ expression = 'happy', size = 104, animated = true, gaze }: {
  expression?: L2Expression; size?: number; animated?: boolean; gaze?: { x: number; y: number };
}) {
  return <div aria-hidden="true" className={styles.face} data-l2-face-still={animated ? undefined : ''}
    style={{ width: size, height: size, pointerEvents: 'none' }}>
    {!animated && <style href="l2-expo-face-still" precedence="default">
      {'[data-l2-face-still] [role="img"] * { animation: none !important; }'}
    </style>}
    <L2Face size={size <= 44 ? 'dock' : 'companion'} expression={expression} gaze={gaze} />
  </div>;
}
