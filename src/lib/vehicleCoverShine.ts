import { getAlphaBounds } from "./homeHeroImageFraming";

// Coordinates in the visible car, independent of the transparent PNG margins.
const highlights = [
  [95, 205],
  [315, 176],
  [655, 46],
  [831, 205],
] as const;

export function measureCoverShine(pixels: Uint8ClampedArray | null, width: number, height: number) {
  const bounds = pixels && getAlphaBounds(pixels, width, height);
  // Opaque or cross-origin photos use the usual framing of a Netcar cover.
  const crop = bounds && bounds.height < 0.95
    ? bounds
    : { x: 0.075, y: 0.28, width: 0.85, height: 0.62 };

  // Anchor each glint to a nearby bright reflection, never to transparent padding.
  const stars = highlights.flatMap(([cx, cy]) => {
    if (!pixels) return [{ x: cx, y: cy }];
    let best = -Infinity;
    let point;
    for (let row = 0; row < height; row++) {
      const y = ((row + 0.5) / height - crop.y) * 600 / crop.height;
      if (Math.abs(y - cy) > 68) continue;
      for (let col = 0; col < width; col++) {
        const x = ((col + 0.5) / width - crop.x) * 1000 / crop.width;
        const distance = (x - cx) ** 2 + (y - cy) ** 2;
        const i = (row * width + col) * 4;
        if (distance > 68 ** 2 || pixels[i + 3] < 220) continue;
        const score = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3 - distance / 32;
        if (score > best) {
          best = score;
          point = { x, y };
        }
      }
    }
    return point ? [point] : [];
  });
  return { crop, stars };
}

export function sampleCoverShine(image: HTMLImageElement) {
  const width = 160;
  const height = Math.max(1, Math.min(160, Math.round(width * image.naturalHeight / image.naturalWidth)));
  let pixels = null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(image, 0, 0, width, height);
      pixels = ctx.getImageData(0, 0, width, height).data;
    }
  } catch {
    // A cover hosted on another origin may not allow reading pixels.
  }
  return {
    ...measureCoverShine(pixels, width, height),
    width: image.naturalWidth,
    height: image.naturalHeight,
  };
}
