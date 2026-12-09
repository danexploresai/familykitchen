// Shrinking photos before they are saved. A phone photo can be 5 MB; saved as a JPEG at most
// 1200 px wide it is a few hundred KB. No packages: the browser's canvas does the work.

export const MAX_WIDTH = 1200;
export const MAX_SIDE = 2400; // the longest side, so a very tall photo can't beat the canvas size limit
export const JPEG_QUALITY = 0.82;

// Pure maths (easy to test): the size a photo should be saved at.
// Width never above maxWidth and the longest side never above maxSide. Keeps the shape,
// never makes a small photo bigger.
export function shrunkSize(
  width: number,
  height: number,
  maxWidth = MAX_WIDTH,
  maxSide = MAX_SIDE,
): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) throw new Error("Photo has no size");
  // The smallest scale that satisfies both limits (1 means leave it alone).
  const scale = Math.min(1, maxWidth / width, maxSide / Math.max(width, height));
  if (scale === 1) return { width: Math.round(width), height: Math.round(height) };
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

// Rough size in bytes of the photo inside a data URL (base64 is 4 characters per 3 bytes).
export function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  const base64 = comma === -1 ? "" : dataUrl.slice(comma + 1);
  return Math.floor((base64.length * 3) / 4);
}

// Browser only: read a chosen file, draw it smaller on a canvas, return a JPEG data URL.
// Throws an Error with a plain message if the file is not an image or can't be read.
export async function shrinkPhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("That file is not a picture.");
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("The browser could not read that picture.");
  }
  try {
    const size = shrunkSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("The browser could not shrink that picture.");
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);
    const url = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    // A canvas that is too big gives back "data:," instead of a picture. Refuse it here.
    if (!url.startsWith("data:image/jpeg;base64,")) {
      throw new Error("The browser could not shrink that picture. Try a smaller one.");
    }
    return url;
  } finally {
    bitmap.close(); // free the memory the full-size picture used
  }
}
