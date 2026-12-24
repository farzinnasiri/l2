import { useEffect, useRef, useState } from 'react';
import {
  ARC_WIDTH, EYE_EDGE, L2_FACE_COLORS, L2_FACE_INK, L2_FACE_RADIUS, L2_FACE_TRACK, drawFace, moveFace, restSeconds, wakeFace,
  type FaceDrawing, type L2FaceProps,
} from './face-motion';

const VIEW_BOX = `${-L2_FACE_RADIUS} ${-L2_FACE_RADIUS} ${L2_FACE_RADIUS * 2} ${L2_FACE_RADIUS * 2}`;
const PARTS = ['ripple0', 'ripple1', 'outer', 'gauge', 'arc', 'inner', 'surface', 'eyes'] as const;

function partOf(drawing: FaceDrawing, part: (typeof PARTS)[number]) {
  switch (part) {
    case 'ripple0': return drawing.ripples[0] ?? { path: '', opacity: 0 };
    case 'ripple1': return drawing.ripples[1] ?? { path: '', opacity: 0 };
    case 'outer': return { path: drawing.outer, opacity: drawing.outerOpacity };
    case 'gauge': return { path: drawing.gauge, opacity: drawing.outerOpacity };
    case 'arc': return { path: drawing.arc, opacity: drawing.arcOpacity };
    case 'inner': return { path: drawing.inner, opacity: drawing.innerOpacity };
    default: return { path: drawing[part], opacity: 1 };
  }
}

export function L2Face({ expression = 'happy', doing, size, animated = true, battery, colors = L2_FACE_COLORS, gaze, className }: L2FaceProps) {
  const small = size !== undefined && size < 44;
  const svg = useRef<SVGSVGElement>(null);
  const [first] = useState(() => wakeFace(expression, doing));
  const [firstDrawing] = useState(() => drawFace(first, battery, small));
  const mind = useRef(first);
  const lookX = gaze?.x;
  const lookY = gaze?.y;

  useEffect(() => {
    const paint = () => {
      const drawing = drawFace(mind.current, battery, small);
      PARTS.forEach((part, index) => {
        const { path, opacity } = partOf(drawing, part);
        const element = svg.current?.children[index];
        element?.setAttribute('d', path);
        element?.setAttribute('opacity', String(opacity));
      });
    };
    if (!animated || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      mind.current = wakeFace(expression, doing);
      paint();
      return;
    }
    const look = lookX === undefined || lookY === undefined ? undefined : { x: lookX, y: lookY };
    let frame = 0;
    let nap: number | undefined;
    const move = (at: number) => {
      mind.current = moveFace(mind.current, at / 1000, expression, doing, look);
      paint();
      if (mind.current.resting) nap = window.setTimeout(() => { frame = requestAnimationFrame(move); }, restSeconds() * 1000);
      else frame = requestAnimationFrame(move);
    };
    frame = requestAnimationFrame(move);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(nap);
    };
  }, [animated, battery, doing, expression, lookX, lookY, small]);

  const paints = {
    ripple0: { fill: 'none', stroke: colors.outer, strokeWidth: 2.6 },
    ripple1: { fill: 'none', stroke: colors.outer, strokeWidth: 2.6 },
    outer: { fill: battery === undefined ? colors.outer : L2_FACE_TRACK },
    gauge: { fill: colors.outer },
    arc: { fill: 'none', stroke: colors.outer, strokeWidth: ARC_WIDTH },
    inner: { fill: colors.inner },
    surface: { fill: colors.surface },
    eyes: { fill: L2_FACE_INK, stroke: L2_FACE_INK, strokeWidth: EYE_EDGE },
  };
  return <div className={className} aria-hidden="true" style={{ aspectRatio: 1, flex: 'none', pointerEvents: 'none', ...(size === undefined ? {} : { width: size, height: size }) }}>
    <svg ref={svg} viewBox={VIEW_BOX} width="100%" height="100%" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', overflow: 'visible' }}>
      {PARTS.map(part => {
        const { path, opacity } = partOf(firstDrawing, part);
        return <path key={part} d={path} opacity={opacity} {...paints[part]} />;
      })}
    </svg>
  </div>;
}
