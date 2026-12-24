import type { L2Expression } from '@shared/sensory/model';

export type L2FaceDoing = 'listening' | 'thinking' | 'speaking';
export type L2FaceColors = { outer: string; inner: string; surface: string };
export type L2FaceProps = {
  expression?: L2Expression;
  doing?: L2FaceDoing;
  size?: number;
  animated?: boolean;
  /** Fills the outer ring like a gauge, from 0 to 1. */
  battery?: number;
  colors?: L2FaceColors;
  /** Where to look, from -1 to 1 each way. Without it the face looks around by itself. */
  gaze?: { x: number; y: number };
  /** Web only. */
  className?: string;
};

export const L2_FACE_COLORS: L2FaceColors = { outer: '#1D7A45', inner: '#43B36B', surface: '#8FE0A6' };
export const L2_FACE_INK = '#0C2B19';
export const L2_FACE_TRACK = '#CDEBD5';
export const L2_FACE_RADIUS = 80;
export const EYE_EDGE = 2.2;
export const ARC_WIDTH = 9;

const INNER = 70;
const SURFACE = 60;
const EYE = 13.2;
const EYE_LONGITUDE = 0.38;
const EYE_LATITUDE = 0.14;
const TAU = Math.PI * 2;

const REST = {
  yaw: 0, pitch: 0, roll: 0, y: 0, stretch: 0, eye: 1.04, leftLid: -0.06, rightLid: -0.06, lower: 0, slope: 0, smile: 0, wink: 0,
  listen: 0, think: 0, talk: 0, joy: 0,
};
type Pose = typeof REST;
type Part = keyof Pose;
const PARTS = Object.keys(REST) as Part[];

const SMILE = { lower: 0.36, smile: 0.62 };
const MOODS: Record<L2Expression, { pose: Partial<Pose>; lasts: number }> = {
  neutral: { pose: {}, lasts: 1 },
  happy: { pose: SMILE, lasts: 0 },
  sad: { pose: { leftLid: 0.3, rightLid: 0.3, slope: 0.4, pitch: -0.18, y: 3 }, lasts: 0.8 },
  angry: { pose: { leftLid: 0.28, rightLid: 0.28, slope: -0.5 }, lasts: 0.5 },
  confused: { pose: { leftLid: 0.46, roll: -13, yaw: 0.22 }, lasts: 0.6 },
  suspicious: { pose: { leftLid: 0.3, rightLid: 0.3, lower: 0.2, yaw: 0.3 }, lasts: 0.6 },
  wideEyed: { pose: { eye: 1.26 }, lasts: 0.4 },
  pokerFace: { pose: { leftLid: 0.36, rightLid: 0.36, lower: 0.3 }, lasts: 0.8 },
  oneEyeClosed: { pose: { wink: 1 }, lasts: 0 },
  sideEye: { pose: { yaw: 0.6, leftLid: 0.28, rightLid: 0.28 }, lasts: 0.3 },
  playful: { pose: { ...SMILE, roll: 11, yaw: 0.16 }, lasts: 0 },
  surprised: { pose: { eye: 1.32, y: -4, stretch: 0.04 }, lasts: 0 },
  sleepy: { pose: { leftLid: 0.6, rightLid: 0.62, pitch: -0.2, roll: 7, y: 4 }, lasts: 1 },
  winking: { pose: { wink: 1, roll: -8, yaw: 0.1 }, lasts: 0 },
  thinking: { pose: { yaw: -0.42, pitch: 0.34, roll: -6, leftLid: 0.28, rightLid: 0.22 }, lasts: 0.7 },
  excited: { pose: { ...SMILE, joy: 1 }, lasts: 0 },
};

const MOOD_SECONDS = 2.6;
const MOOD_AGAIN_EVERY = 9;
const HOP_SECONDS = 0.75;
const BLINK_SECONDS = 0.2;

export type FaceMind = {
  now: number; pose: Pose; speed: Pose; mood: L2Expression; moodAt: number; hopAt: number; spins: boolean;
  lookX: number; lookY: number; lookAgainAt: number; blinkAt: number; blinkAgainAt: number; ringX: number; ringY: number; resting: boolean;
};

function moodStrength(mood: L2Expression, age: number) {
  'worklet';
  return age < MOOD_SECONDS || (age > MOOD_AGAIN_EVERY && age % MOOD_AGAIN_EVERY < 1.8) ? 1 : MOODS[mood].lasts;
}

function target(mood: L2Expression, doing: L2FaceDoing | undefined, strength: number, now: number, lookX: number, lookY: number) {
  'worklet';
  const pose: Pose = { ...REST };
  if (doing === 'listening') {
    return { ...pose, eye: 1.18, roll: 9, yaw: 0.2 + lookX * 0.08, pitch: -0.12, stretch: 0.02, y: Math.sin(now * 2.6) > 0.86 ? 4 : 0, listen: 1 };
  }
  if (doing === 'thinking') {
    return { ...pose, leftLid: 0.3, rightLid: 0.22, yaw: -0.42 + 0.16 * Math.sin(now * 0.9), pitch: 0.34, roll: -6, think: 1 };
  }
  const felt = MOODS[mood].pose;
  for (const part of PARTS) {
    const value = felt[part];
    if (value !== undefined) pose[part] = REST[part] + (value - REST[part]) * strength;
  }
  pose.yaw += lookX * 0.5;
  pose.pitch += lookY * 0.32;
  pose.roll += lookX * 4;
  if (doing === 'speaking') { pose.talk = 1; pose.joy = 0; pose.roll += Math.sin(now * 1.7) * 4; }
  return pose;
}

/** A face holding one pose, with nothing left to chance, so a server and a phone draw the same first frame. */
export function wakeFace(mood: L2Expression, doing?: L2FaceDoing): FaceMind {
  'worklet';
  return {
    now: 0, pose: target(mood, doing, 1, 0, 0, 0), speed: { ...REST, eye: 0, leftLid: 0, rightLid: 0 }, mood, moodAt: 0, hopAt: -9, spins: false,
    lookX: 0, lookY: 0, lookAgainAt: 0, blinkAt: -9, blinkAgainAt: 0, ringX: 0, ringY: 0, resting: false,
  };
}

function hop(mind: FaceMind) {
  'worklet';
  const age = mind.now - mind.hopAt;
  const rise = age < HOP_SECONDS ? Math.sin(age / HOP_SECONDS * Math.PI) : 0;
  const land = age >= HOP_SECONDS && age < HOP_SECONDS + 0.35 ? Math.sin((age - HOP_SECONDS) / 0.35 * Math.PI) : 0;
  const left = 1 - Math.min(1, age / HOP_SECONDS);
  return { rise, land, spin: mind.spins ? (1 - left * left) * TAU : 0, over: age > HOP_SECONDS + 0.35 };
}

/** Moves the face to `at` (seconds). A long gap since the last frame means it was resting, so it looks somewhere new. */
export function moveFace(before: FaceMind, at: number, mood: L2Expression, doing?: L2FaceDoing, gaze?: { x: number; y: number }): FaceMind {
  'worklet';
  const first = before.now === 0;
  const mind: FaceMind = { ...before, pose: { ...before.pose }, speed: { ...before.speed }, now: at, resting: false };
  const gap = first ? 0 : at - before.now;
  const step = Math.min(0.032, gap);
  if (first || mood !== mind.mood) {
    if (first) { mind.lookAgainAt = at + 0.7; mind.blinkAgainAt = at + 1 + Math.random() * 2; } else mind.blinkAt = at;
    mind.mood = mood;
    mind.moodAt = at;
    if (mood === 'excited') { mind.hopAt = at; mind.spins = true; }
  }
  const age = at - mind.moodAt;
  if (mood === 'excited' && !doing && age > MOOD_AGAIN_EVERY && at - mind.hopAt > MOOD_AGAIN_EVERY) { mind.hopAt = at; mind.spins = false; }
  if (gaze) { mind.lookX = gaze.x; mind.lookY = -gaze.y; }
  else if (at > mind.lookAgainAt) {
    const ahead = Math.random() < 0.35;
    mind.lookX = ahead ? 0 : Math.random() * 2 - 1;
    mind.lookY = ahead ? 0 : Math.random() * 1.5 - 0.6;
    mind.lookAgainAt = at + 1.1 + Math.random() * 2.2;
    if (Math.random() < 0.4) mind.blinkAgainAt = at;
  }
  if (at >= mind.blinkAgainAt) {
    mind.blinkAt = at;
    mind.blinkAgainAt = at + (Math.random() < 0.2 ? 0.32 : 2.2 + Math.random() * 3);
  }
  const aim = target(mood, doing, moodStrength(mood, age), at, mind.lookX, mind.lookY);
  let restless = 0;
  for (const part of PARTS) {
    const scale = part === 'roll' ? 0.02 : part === 'y' ? 0.05 : 1;
    const pull = part === 'y' ? 260 : 150;
    const drag = part === 'y' ? 20 : 17;
    mind.speed[part] += (pull * (aim[part] - mind.pose[part]) - drag * mind.speed[part]) * step;
    mind.pose[part] += mind.speed[part] * step;
    restless = Math.max(restless, Math.abs(mind.speed[part]) * scale, Math.abs(aim[part] - mind.pose[part]) * scale);
  }
  const jump = hop(mind);
  const follow = 1 - Math.exp(-step * 9);
  mind.ringX += (mind.pose.yaw * 3 - mind.ringX) * follow;
  mind.ringY += (mind.pose.y - jump.rise * 24 + jump.land * 6 - mind.ringY) * follow;
  mind.resting = !doing && !first && jump.over && restless < 0.006 && at - mind.blinkAt > BLINK_SECONDS;
  return mind;
}

const fixed = (value: number) => {
  'worklet';
  return value.toFixed(2);
};

function ring(cx: number, cy: number, radius: number, wave = 0, phase = 0, lobes = 4, sx = 1, sy = 1) {
  'worklet';
  const count = 14;
  const handle = 4 / 3 * Math.tan(TAU / count / 4);
  const reach = (angle: number) => radius + wave * (0.8 + 0.3 * Math.sin(angle * lobes + phase) + 0.22 * Math.sin(angle * (lobes - 2) - phase * 0.7));
  let path = '';
  let outX = 0;
  let outY = 0;
  for (let index = 0; index <= count; index += 1) {
    const angle = index % count / count * TAU;
    const r = reach(angle);
    const change = wave ? (reach(angle + 0.01) - reach(angle - 0.01)) / 0.02 : 0;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const x = cx + r * cos * sx;
    const y = cy + r * sin * sy;
    const tx = (change * cos - r * sin) * handle * sx;
    const ty = (change * sin + r * cos) * handle * sy;
    path += index === 0 ? `M${fixed(x)} ${fixed(y)}` : `C${fixed(outX)} ${fixed(outY)} ${fixed(x - tx)} ${fixed(y - ty)} ${fixed(x)} ${fixed(y)}`;
    outX = x + tx;
    outY = y + ty;
  }
  return `${path}Z`;
}

function arc(cx: number, cy: number, radius: number, from: number, sweep: number, filled: boolean) {
  'worklet';
  const steps = 28;
  let path = filled ? `M${fixed(cx)} ${fixed(cy)}` : '';
  for (let index = 0; index <= steps; index += 1) {
    const angle = from + sweep * index / steps;
    path += `${index || filled ? 'L' : 'M'}${fixed(cx + Math.cos(angle) * radius)} ${fixed(cy + Math.sin(angle) * radius)}`;
  }
  return filled ? `${path}Z` : path;
}

function eye(cx: number, cy: number, rx: number, ry: number, upper: number, lower: number, slope: number, smile: number, turn: number) {
  'worklet';
  const steps = 16;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const point = (x: number, y: number) => `${fixed(cx + x * rx * cos - y * ry * sin)} ${fixed(cy + x * rx * sin + y * ry * cos)}`;
  let top = '';
  let bottom = '';
  for (let index = 0; index <= steps; index += 1) {
    const x = -Math.cos(index / steps * Math.PI);
    const edge = Math.sqrt(Math.max(0, 1 - x * x));
    let a = Math.max(-edge, -1 + 2 * upper + slope * x);
    let b = Math.min(edge, 1 - 2 * lower - smile * (1 - x * x) * 1.05);
    if (b - a < 0.17) {
      const middle = (a + b) / 2;
      const half = 0.085 * Math.sqrt(edge + 0.02);
      a = middle - half;
      b = middle + half;
    }
    top += `${index ? 'L' : 'M'}${point(x, a)}`;
    bottom = `L${point(x, b)}${bottom}`;
  }
  return `${top}${bottom}Z`;
}

function voice(now: number) {
  'worklet';
  const syllable = 0.5 + 0.5 * Math.sin(now * 12.5);
  const phrase = Math.sin(now * 1.15) > -0.75 ? 0.55 + 0.45 * Math.sin(now * 3.1 + 1) : 0;
  return Math.max(0, syllable * phrase);
}

const unit = (value: number) => {
  'worklet';
  return Math.max(0, Math.min(1, value));
};

export type FaceDrawing = {
  ripples: { path: string; opacity: number }[];
  outer: string; outerOpacity: number; gauge: string; arc: string; arcOpacity: number;
  inner: string; innerOpacity: number; surface: string; eyes: string;
};

export function drawFace(mind: FaceMind, battery: number | undefined, small: boolean): FaceDrawing {
  'worklet';
  const { pose, now } = mind;
  const jump = hop(mind);
  const listen = unit(pose.listen);
  const think = unit(pose.think);
  const joy = unit(pose.joy);
  const loud = voice(now) * unit(pose.talk);
  const y = pose.y - jump.rise * 24 + jump.land * 6 - loud * 3.5;
  const sx = 1 + pose.stretch * 0.4 - jump.rise * 0.03 + jump.land * 0.1;
  const sy = 1 + pose.stretch + jump.rise * 0.05 - jump.land * 0.13 + loud * 0.04;
  const outerX = mind.ringX * 0.8;
  const outerY = mind.ringY * 0.8;
  const outerRadius = L2_FACE_RADIUS - listen * 5;

  const calling = Math.max(listen, joy);
  const ripples = calling < 0.05 ? [] : [0, 0.5].map(offset => {
    const along = (now * (listen > 0.05 ? 0.8 : 1.1) + offset) % 1;
    const radius = listen > 0.05 ? 99 - 19 * along : 80 + 22 * along;
    return { path: ring(outerX, outerY, radius), opacity: (listen > 0.05 ? along : 1 - along) * 0.55 * calling };
  });

  const turn = pose.roll * Math.PI / 180;
  const yaw = pose.yaw + jump.spin;
  const blinking = (now - mind.blinkAt) / BLINK_SECONDS;
  const blink = blinking >= 0 && blinking < 1 ? Math.sin(blinking * Math.PI) : 0;
  const size = EYE * pose.eye * (small ? 1.25 : 1);
  let eyes = '';
  for (const side of [-1, 1]) {
    const longitude = side * EYE_LONGITUDE + yaw;
    const latitude = EYE_LATITUDE + pose.pitch;
    const facing = Math.cos(longitude);
    if (facing < 0.12) continue;
    const x = SURFACE * Math.sin(longitude) * Math.cos(latitude) * sx;
    const up = -SURFACE * Math.sin(latitude) * sy;
    const shut = Math.max(blink, side > 0 ? unit(pose.wink) : 0);
    const lid = side < 0 ? pose.leftLid : pose.rightLid;
    eyes += eye(x * Math.cos(turn) - up * Math.sin(turn), y + x * Math.sin(turn) + up * Math.cos(turn), size * Math.max(0.25, facing), size * 1.06 * Math.cos(latitude),
      lid + (0.56 - lid) * shut, pose.lower + (0.46 - pose.lower) * shut, pose.slope * side, pose.smile, turn);
  }
  return {
    ripples,
    outer: ring(outerX, outerY, outerRadius, loud * 7, now * 7, 5),
    outerOpacity: 1 - think * 0.82,
    gauge: battery === undefined ? '' : arc(outerX, outerY, outerRadius + loud * 7 * 0.8, -TAU / 4, TAU * unit(battery), true),
    arc: think < 0.05 ? '' : arc(outerX, outerY, L2_FACE_RADIUS - ARC_WIDTH / 2, now * 3, 2.1, false),
    arcOpacity: think,
    inner: ring(mind.ringX * 0.9, mind.ringY * 0.9, INNER - listen * 3, loud * 6, -now * 6, 4),
    innerOpacity: 1 - think * 0.5,
    surface: ring(0, y, SURFACE, 0, 0, 4, sx, sy),
    eyes,
  };
}

export function restSeconds() {
  return 0.6 + Math.random() * 1.9;
}
