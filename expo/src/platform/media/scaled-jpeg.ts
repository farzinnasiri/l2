import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export async function scaledJpeg(uri: string, width: number, height: number, maximumEdge: number, quality: number) {
  const editor = ImageManipulator.manipulate(uri);
  try {
    if (Math.max(width, height) > maximumEdge) {
      editor.resize(width >= height ? { width: maximumEdge } : { height: maximumEdge });
    }
    const rendered = await editor.renderAsync();
    try { return await rendered.saveAsync({ format: SaveFormat.JPEG, compress: quality }); }
    finally { rendered.release(); }
  } finally { editor.release(); }
}
