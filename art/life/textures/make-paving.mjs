// Seamless Roman travertine paving (opus romano: running courses of mixed slab lengths).
// node art/life/textures/make-paving.mjs → public/life/textures/travertine-paving.png
// One texture repeat covers 4×4 world units in the scene (a player is 1.15 units tall).
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

// Minimal PNG writer (RGB, 8-bit) so the script needs no dependencies.
function png(width, height, rgb) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
  const header = Buffer.alloc(13); header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 2;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

const S = 512, img = new Float32Array(S * S * 3);
let seed = 7;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// Periodic value noise so the texture tiles seamlessly.
function makeNoise(period) {
  const g = Array.from({ length: period * period }, rand);
  return (x, y) => {
    const fx = (x / S) * period, fy = (y / S) * period;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const at = (i, j) => g[((j % period + period) % period) * period + ((i % period + period) % period)];
    const s = t => t * t * (3 - 2 * t);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * s(tx);
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * s(tx);
    return a + (b - a) * s(ty);
  };
}
const n8 = makeNoise(8), n32 = makeNoise(32), n128 = makeNoise(128), band = makeNoise(16);

// Courses (rows) of varied height; each course has slabs of varied length. Both wrap.
const courses = [];
for (let y = 0; y < S;) {
  const h = [48, 64, 64, 80][Math.floor(rand() * 4)];
  const height = Math.min(h, S - y < 48 + 16 ? S - y : h);
  const slabs = [];
  const offset = Math.floor(rand() * S);
  for (let x = 0; x < S;) {
    let w = [64, 80, 96, 112, 128][Math.floor(rand() * 5)];
    if (S - x - w < 48) w = S - x;
    slabs.push({ x: (x + offset) % S, w, tone: rand(), warm: rand() });
    x += w;
  }
  courses.push({ y, h: height, slabs });
  y += height;
}

const base = [0.86, 0.78, 0.66], warmA = [0.90, 0.80, 0.66], coolB = [0.84, 0.80, 0.73];
for (const course of courses) {
  for (const slab of course.slabs) {
    const tint = base.map((c, i) => c * 0.55 + (slab.warm > 0.5 ? warmA[i] : coolB[i]) * 0.45);
    const shade = 0.92 + slab.tone * 0.14;
    for (let dy = 0; dy < course.h; dy++) for (let dx = 0; dx < slab.w; dx++) {
      const x = (slab.x + dx) % S, y = course.y + dy, k = (y * S + x) * 3;
      // Travertine: soft blotches, horizontal banding, fine grain, scattered pores.
      const blotch = (n8(x + slab.x * 7, y) - 0.5) * 0.10 + (n32(x, y) - 0.5) * 0.06;
      const veins = Math.pow(Math.abs(Math.sin((y + band(x, y) * 10) * 0.42)), 60) * -0.035;
      const grain = (n128(x, y) - 0.5) * 0.05;
      const pore = rand() < 0.006 ? -0.14 : 0;
      // Slab edge: grout line plus a slight darkening bevel.
      const edge = Math.min(dx, slab.w - 1 - dx, dy, course.h - 1 - dy);
      const grout = edge < 1 ? -0.30 : edge < 3 ? -0.05 * (3 - edge) : 0;
      const v = shade + blotch + veins + grain + pore + grout;
      for (let c = 0; c < 3; c++) img[k + c] = tint[c] * v;
    }
  }
}
const out = Buffer.alloc(S * S * 3);
for (let i = 0; i < img.length; i++) out[i] = Math.max(0, Math.min(255, Math.round(Math.pow(Math.max(0, img[i]), 1 / 1.0) * 255)));
writeFileSync(new URL("../../../public/life/textures/travertine-paving.png", import.meta.url).pathname, png(S, S, out));
console.log("wrote travertine-paving.png");
