const MAX_INPUT_BYTES = 20_000_000;
const MAX_OUTPUT_BYTES = 3_500_000;
const MAX_IMAGE_EDGE = 2048;

const SUPPORTED_INPUT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export type CompressedConversationImage = {
  file: File;
  width: number;
  height: number;
};

function canvasBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("This browser could not prepare the image"));
    }, "image/webp", quality);
  });
}

function outputName(name: string) {
  const base = name.replace(/\.[^.]+$/, "").trim() || "image";
  return `${base}-optimized.webp`;
}

export async function compressConversationImage(file: File): Promise<CompressedConversationImage> {
  if (!SUPPORTED_INPUT_TYPES.has(file.type)) {
    throw new Error("Use a JPEG, PNG, or WebP image");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("Choose an image smaller than 20 MB");
  }

  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not prepare the image");
    context.drawImage(bitmap, 0, 0, width, height);

    let blob = await canvasBlob(canvas, 0.84);
    if (blob.size > MAX_OUTPUT_BYTES) blob = await canvasBlob(canvas, 0.72);
    if (blob.size > MAX_OUTPUT_BYTES) blob = await canvasBlob(canvas, 0.58);
    if (blob.size > MAX_OUTPUT_BYTES) {
      throw new Error("This image is still too large after compression");
    }

    return {
      file: new File([blob], outputName(file.name), { type: "image/webp", lastModified: Date.now() }),
      width,
      height,
    };
  } finally {
    bitmap.close();
  }
}
