import type { L2Expression } from '@l2/platform/sensory/model';
import { useMascotGaze } from '@l2/domains/coaching/ui/use-mascot-gaze';
import { CoachFace } from './coach-face.web';

export function HomeFace({ size = 120, expression, animated }: { size?: number; expression?: L2Expression; animated?: boolean }) {
  const { faceRef, gaze, watching } = useMascotGaze<HTMLDivElement>(animated === true);
  return <div ref={faceRef} aria-hidden="true" style={{ width: size, height: size }}>
    <CoachFace size={size} expression={animated && watching ? 'wideEyed' : expression}
      animated={animated} gaze={animated ? gaze : undefined} />
  </div>;
}

