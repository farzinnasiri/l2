import type { L2Expression } from "@shared/sensory/model";

type EyeState = {
  lower: { rotation: number; position: number };
  upper: { rotation: number; position: number };
};

type ExpressionState = {
  face: { rotationX: number; rotationY: number; rotationZ: number };
  left: EyeState;
  right: EyeState;
  colors: { outer: string; inner: string; surface: string };
};

export const L2_FACE_STATES: Record<L2Expression, ExpressionState> = {
  neutral: {
    face: { rotationX: 0, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 0 } },
    right: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 0 } },
    colors: { outer: "#61727a", inner: "#9aabb0", surface: "#d4dcdd" },
  },
  happy: {
    face: { rotationX: 0, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 20, position: 40 }, upper: { rotation: 0, position: 0 } },
    right: { lower: { rotation: -20, position: 40 }, upper: { rotation: 0, position: 0 } },
    colors: { outer: "#338a4a", inner: "#80c58b", surface: "#badbbf" },
  },
  sad: {
    face: { rotationX: 0, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 0 }, upper: { rotation: -20, position: 40 } },
    right: { lower: { rotation: 0, position: 0 }, upper: { rotation: 20, position: 40 } },
    colors: { outer: "#267fa8", inner: "#6bbbd3", surface: "#b7dce5" },
  },
  angry: {
    face: { rotationX: -10, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 0 }, upper: { rotation: 20, position: 40 } },
    right: { lower: { rotation: 0, position: 0 }, upper: { rotation: -20, position: 40 } },
    colors: { outer: "#bd4141", inner: "#e46c64", surface: "#eaa59e" },
  },
  confused: {
    face: { rotationX: 0, rotationY: -15, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 40 } },
    right: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 0 } },
    colors: { outer: "#82529b", inner: "#b482c4", surface: "#d8c5dd" },
  },
  suspicious: {
    face: { rotationX: 0, rotationY: 15, rotationZ: 0 },
    left: { lower: { rotation: -4, position: 20 }, upper: { rotation: 4, position: 20 } },
    right: { lower: { rotation: 4, position: 20 }, upper: { rotation: -4, position: 20 } },
    colors: { outer: "#c59a27", inner: "#e6ca68", surface: "#eadc9d" },
  },
  wideEyed: {
    face: { rotationX: -10, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 5 }, upper: { rotation: 0, position: 5 } },
    right: { lower: { rotation: 0, position: 5 }, upper: { rotation: 0, position: 5 } },
    colors: { outer: "#d86d42", inner: "#eaa15b", surface: "#efd0a8" },
  },
  pokerFace: {
    face: { rotationX: 10, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 45 }, upper: { rotation: 0, position: 45 } },
    right: { lower: { rotation: 0, position: 45 }, upper: { rotation: 0, position: 45 } },
    colors: { outer: "#6952a0", inner: "#9782c0", surface: "#c4b7dc" },
  },
  oneEyeClosed: {
    face: { rotationX: 0, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 0 } },
    right: { lower: { rotation: 0, position: 50 }, upper: { rotation: 0, position: 50 } },
    colors: { outer: "#c5537b", inner: "#e58aa7", surface: "#efbbcb" },
  },
  sideEye: {
    face: { rotationX: 10, rotationY: -20, rotationZ: 0 },
    left: { lower: { rotation: -15, position: 35 }, upper: { rotation: -15, position: 35 } },
    right: { lower: { rotation: -15, position: 35 }, upper: { rotation: -15, position: 35 } },
    colors: { outer: "#34887f", inner: "#79b9b1", surface: "#b7d9d5" },
  },
  playful: {
    face: { rotationX: -5, rotationY: 0, rotationZ: 8 },
    left: { lower: { rotation: 25, position: 10 }, upper: { rotation: -15, position: 10 } },
    right: { lower: { rotation: -25, position: 10 }, upper: { rotation: 15, position: 10 } },
    colors: { outer: "#c99125", inner: "#e9c761", surface: "#eddaa0" },
  },
  surprised: {
    face: { rotationX: -10, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 0 } },
    right: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 0 } },
    colors: { outer: "#ca6239", inner: "#e9a464", surface: "#efd0b5" },
  },
  sleepy: {
    face: { rotationX: 12, rotationY: -6, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 22 }, upper: { rotation: 0, position: 38 } },
    right: { lower: { rotation: 0, position: 22 }, upper: { rotation: 0, position: 38 } },
    colors: { outer: "#61529a", inner: "#9484c0", surface: "#c9bee0" },
  },
  winking: {
    face: { rotationX: 0, rotationY: 6, rotationZ: -6 },
    left: { lower: { rotation: 10, position: 12 }, upper: { rotation: -10, position: 8 } },
    right: { lower: { rotation: 0, position: 50 }, upper: { rotation: 0, position: 50 } },
    colors: { outer: "#bb4775", inner: "#dd7e9e", surface: "#efb9ca" },
  },
  thinking: {
    face: { rotationX: 8, rotationY: -18, rotationZ: 0 },
    left: { lower: { rotation: 8, position: 16 }, upper: { rotation: -20, position: 28 } },
    right: { lower: { rotation: 4, position: 8 }, upper: { rotation: -8, position: 12 } },
    colors: { outer: "#367f87", inner: "#74bbc4", surface: "#b9dfe3" },
  },
  excited: {
    face: { rotationX: -6, rotationY: 0, rotationZ: 10 },
    left: { lower: { rotation: 20, position: 20 }, upper: { rotation: -10, position: 4 } },
    right: { lower: { rotation: -20, position: 20 }, upper: { rotation: 10, position: 4 } },
    colors: { outer: "#73983c", inner: "#a9c878", surface: "#d6e3ac" },
  },
};
