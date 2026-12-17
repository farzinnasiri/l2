import { expect, it } from 'vitest';
import { containedImage, detailCrop, detailNearTap } from './scene-photo-geometry';

it('keeps the same object selectable across letterboxing and keeps edge thumbnails filled', () => {
  const corner = { x: 0.02, y: 0.98, text: 'il libro', meaning: 'the book', phrase: 'il libro aperto', translation: 'the open book' };
  const tall = containedImage(400, 400, 2);
  const wide = containedImage(800, 200, 2);
  expect(detailNearTap([corner], tall, 8, 296)).toBe(0);
  expect(detailNearTap([corner], wide, 208, 196)).toBe(0);
  expect(detailNearTap([corner], wide, 195, 196)).toBeUndefined();
  expect(detailNearTap([corner], wide, 320, 100)).toBeUndefined();
  const crop = detailCrop(corner, 2, 44);
  expect(crop.left).toBe(0);
  expect(crop.top + crop.height).toBe(44);
});
