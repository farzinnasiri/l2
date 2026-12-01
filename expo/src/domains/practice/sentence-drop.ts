export type Point = { x: number; y: number };
export type Bounds = Point & { width: number; height: number };

export function contains(bounds: Bounds, point: Point) {
  return point.x >= bounds.x && point.x <= bounds.x + bounds.width &&
    point.y >= bounds.y && point.y <= bounds.y + bounds.height;
}

export function sentenceInsertionIndex(tiles: Bounds[], point: Point) {
  if (!tiles.length) return 0;
  // Wrapped rows can contain differently sized tiles. Choose the closest
  // vertical band, then use each tile's center to resolve the insertion slot.
  const distance = (tile: Bounds) => Math.max(tile.y - point.y, point.y - tile.y - tile.height, 0);
  const rowTile = tiles.reduce((closest, tile) => distance(tile) < distance(closest) ? tile : closest);
  const rowCenter = rowTile.y + rowTile.height / 2;
  let after = tiles.length;
  for (const [index, tile] of tiles.entries()) {
    if (rowCenter < tile.y || rowCenter > tile.y + tile.height) continue;
    if (point.x < tile.x + tile.width / 2) return index;
    after = index + 1;
  }
  return after;
}
