import type { LifePoint, LifeRect, LifeWorldPack } from '@backend/domains/life_episode/world_pack';
import { atlasCrop } from './life-world-model';

export type Facing = 'north' | 'east' | 'south' | 'west';
const facings: readonly Facing[] = ['north', 'east', 'south', 'west'];
const personHeight = 116;
const anchoredWidth = 136;

function canvas(width: number, height: number) {
  const result = document.createElement('canvas');
  result.width = width;
  result.height = height;
  return result;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Couldn’t load ${src}`));
    image.src = src;
  });
}

// The venue atlas uses white behind the mosaic. Clear only light pixels connected
// to the tile edge so windows, stone, and highlights inside the artwork survive.
function clearTileBackground(image: HTMLImageElement, tile: LifeRect) {
  const { x, y, width, height } = tile;
  const source = canvas(width, height);
  const c = source.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(image, x, y, width, height, 0, 0, width, height);
  const pixels = c.getImageData(0, 0, width, height);
  const { data } = pixels;
  const pending = new Int32Array(width * height);
  let count = 0;

  function visit(index: number) {
    const offset = index * 4;
    if (!data[offset + 3]) return;
    const r = data[offset], g = data[offset + 1], b = data[offset + 2];
    if (Math.min(r, g, b) < 228 || Math.max(r, g, b) - Math.min(r, g, b) > 24) return;
    data[offset + 3] = 0;
    pending[count++] = index;
  }

  for (let col = 0; col < width; col++) {
    visit(col);
    visit((height - 1) * width + col);
  }
  for (let row = 1; row < height - 1; row++) {
    visit(row * width);
    visit(row * width + width - 1);
  }
  for (let i = 0; i < count; i++) {
    const index = pending[i];
    const col = index % width;
    if (col > 0) visit(index - 1);
    if (col < width - 1) visit(index + 1);
    if (index >= width) visit(index - width);
    if (index + width < pending.length) visit(index + width);
  }
  c.putImageData(pixels, 0, 0);
  return source;
}

function personFrame(atlas: HTMLImageElement, column: number, row: number, flip = false) {
  const width = Math.floor(atlas.naturalWidth / 4);
  const height = Math.floor(atlas.naturalHeight / 3);
  const sample = canvas(width, height);
  const ctx = sample.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(atlas, column * width, row * height, width, height, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] <= 32) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left || bottom < top) throw new Error('Missing mosaic sprite frame');
  const w = right - left + 1, h = bottom - top + 1;
  const art = canvas(anchoredWidth, personHeight);
  const out = art.getContext('2d', { willReadFrequently: true })!;
  if (flip) {
    out.translate(anchoredWidth, 0);
    out.scale(-1, 1);
  }
  const spriteWidth = Math.min(anchoredWidth - 4, w * personHeight / h);
  out.drawImage(sample, left, top, w, h, (anchoredWidth - spriteWidth) / 2, 0, spriteWidth, personHeight);
  return art;
}

function recolor(frame: HTMLCanvasElement, wardrobeColor: string) {
  const ctx = frame.getContext('2d', { willReadFrequently: true })!;
  const pixels = ctx.getImageData(0, 0, frame.width, frame.height);
  const tint = [1, 3, 5].map(offset => parseInt(wardrobeColor.slice(offset, offset + 2), 16));
  for (let y = 28; y < 73; y++) {
    for (let x = 32; x < 104; x++) {
      const at = (y * frame.width + x) * 4;
      const [r, g, b, alpha] = pixels.data.subarray(at, at + 4);
      if (alpha < 200 || Math.max(r, g, b) < 65 || (r > g * 1.18 && g > b * 1.12 && y < 49)) continue;
      const light = (r * .2126 + g * .7152 + b * .0722) / 180;
      for (let channel = 0; channel < 3; channel++) pixels.data[at + channel] = tint[channel] * light;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return frame;
}

function clothesline(c: CanvasRenderingContext2D, from: LifePoint, to: LifePoint) {
  c.strokeStyle = '#67593c';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(from.x, from.y);
  c.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 + 52, to.x, to.y);
  c.stroke();
  const colors = ['#e8dfbf', '#6b8791', '#d9b459', '#ac5a43', '#ded7b7', '#697e72'];
  colors.forEach((color, index) => {
    const t = (index + 1) / 7;
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t + 104 * t * (1 - t);
    c.fillStyle = color;
    c.fillRect(x - 16, y, 30, 44);
    c.fillStyle = '#f9efd261';
    for (let tile = 0; tile < 5; tile++) c.fillRect(x - 16, y + tile * 9, 30, 1);
  });
}

export async function loadStoneArt(pack: LifeWorldPack) {
  const atlasEntries = Object.entries(pack.atlases.scenery);
  const [floor, cast, male, female, ...atlasImages] = await Promise.all([
    loadImage(pack.atlases.paving), loadImage(pack.atlases.cast), loadImage(pack.atlases.players.male),
    loadImage(pack.atlases.players.female), ...atlasEntries.map(([, config]) => loadImage(config.src)),
  ]);
  const atlases = new Map(atlasEntries.map(([id, config], index) => [id, { ...config, image: atlasImages[index] }]));
  const venueTiles = new Map<string, HTMLCanvasElement>();
  const scenery = [...pack.buildings, ...pack.props].map(item => {
    if ('kind' in item) return { ...item, sprite: 'laundry', paint: (c: CanvasRenderingContext2D) => clothesline(c, item.from, item.to) };
    const atlas = atlases.get(item.atlasId);
    if (!atlas || !atlas.sprites[item.sprite]) throw new Error(`Missing scenery sprite ${item.sprite}`);
    const tile = atlasCrop(atlas.sprites[item.sprite], atlas.image.naturalWidth, atlas.image.naturalHeight, atlas.grid);
    const bounds = item.bounds;
    if (atlas.grid) {
      const key = `${item.atlasId}:${item.sprite}`;
      const art = venueTiles.get(key) ?? clearTileBackground(atlas.image, tile);
      venueTiles.set(key, art);
      return { ...item, paint: (c: CanvasRenderingContext2D) => c.drawImage(art, bounds.x, bounds.y, bounds.width, bounds.height) };
    }
    return { ...item, paint: (c: CanvasRenderingContext2D) =>
      c.drawImage(atlas.image, tile.x, tile.y, tile.width, tile.height, bounds.x, bounds.y, bounds.width, bounds.height),
    };
  });
  const wardrobeRows = { yellow: 0, woman: 1, white: 2 };
  const residents = Object.fromEntries(pack.characters.map(actor => [actor.id, Object.fromEntries(facings.map((direction, col) =>
    [direction, recolor(personFrame(cast, col, wardrobeRows[actor.spriteKind]), actor.wardrobeColor)]))])) as Record<string, Record<Facing, HTMLCanvasElement>>;
  function playerFrames(image: HTMLImageElement) {
    const rows = { north: 0, east: 1, south: 2, west: 1 };
    return Object.fromEntries(facings.map(direction => [direction, [0, 1, 2, 3].map(col =>
      personFrame(image, col, rows[direction], direction === 'west'))])) as Record<Facing, HTMLCanvasElement[]>;
  }
  let pattern: CanvasPattern | null = null;
  return {
    scenery, residents, players: { male: playerFrames(male), female: playerFrames(female) },
    ground(c: CanvasRenderingContext2D, viewport: LifeRect) {
      if (!pattern) {
        pattern = c.createPattern(floor, 'repeat');
        pattern?.setTransform(new DOMMatrix().scale(570 / floor.naturalWidth));
      }
      c.fillStyle = pattern ?? '#d9c6a5';
      c.fillRect(viewport.x, viewport.y, viewport.width, viewport.height);
      c.fillStyle = '#e9d6ae35';
      c.fillRect(viewport.x, viewport.y, viewport.width, viewport.height);
    },
  };
}

export function paintPerson(c: CanvasRenderingContext2D, sprite: HTMLCanvasElement | undefined, at: LifePoint, bob = 0) {
  if (!sprite) return;
  c.fillStyle = '#2d2b233d';
  c.beginPath();
  c.ellipse(at.x + 9, at.y + 5, 30, 10, -.14, 0, Math.PI * 2);
  c.fill();
  c.drawImage(sprite, at.x - anchoredWidth / 2, at.y - personHeight - bob);
}
