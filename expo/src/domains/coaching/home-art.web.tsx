import type { L2Expression } from '@shared/sensory/model';
import { useMascotGaze } from '@/domains/coaching/use-mascot-gaze';
import { L2Face } from '@/platform/sensory/l2-face/l2-face';

export function HomeFace({ size = 120, expression, animated }: { size?: number; expression?: L2Expression; animated?: boolean }) {
  const { faceRef, gaze, watching } = useMascotGaze<HTMLDivElement>(animated === true);
  return <div ref={faceRef} aria-hidden="true" style={{ width: size, height: size }}>
    <L2Face size={size} expression={animated && watching ? 'wideEyed' : expression}
      animated={animated} gaze={animated ? gaze : undefined} />
  </div>;
}

