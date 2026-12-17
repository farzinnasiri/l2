import type { ScenePhotoDetail } from '@shared/scene-description/model';

export function containedImage(width: number, height: number, ratio: number) {
  const w = Math.min(width, height * ratio);
  const h = w / ratio;
  return { width: w, height: h, left: (width - w) / 2, top: (height - h) / 2 };
}

export function detailNearTap(details: ScenePhotoDetail[], frame: ReturnType<typeof containedImage>, x: number, y: number) {
  let nearest: number | undefined;
  let distance = 28;
  if (x < frame.left || y < frame.top || x > frame.left + frame.width || y > frame.top + frame.height) return;
  details.forEach((detail, index) => {
    const d = Math.hypot(frame.left + frame.width * detail.x - x, frame.top + frame.height * detail.y - y);
    if (d < distance) {
      nearest = index;
      distance = d;
    }
  });
  return nearest;
}

export function detailCrop({ x, y }: ScenePhotoDetail, ratio: number, size: number) {
  const width = Math.max(1, ratio) * size * 4;
  const height = width / ratio;
  return {
    width, height,
    left: Math.min(0, Math.max(size - width, size / 2 - x * width)),
    top: Math.min(0, Math.max(size - height, size / 2 - y * height)),
  };
}
