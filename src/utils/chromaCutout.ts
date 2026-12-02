export interface CutoutResult {
  url: string;
  width: number;
  height: number;
  aspect: number;
  isFallback?: boolean;
}

export interface PixelBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Blue-channel dominance over warm channels.
 * Pure royal blue (#0044FF) has r~0, g~68, b~255 -> excess ~187.
 * Cool-lit white snow pedestal has r~210, g~222, b~248 -> min(r,g)=210 (protected).
 */
export function computeBlueChromaExcess(r: number, g: number, b: number): number {
  return b - Math.max(r, g);
}

export function isWhiteOrNeutralHighlight(r: number, g: number, b: number): boolean {
  // Bright snow, cream fur, and white pedestal highlights must never be keyed out
  return Math.min(r, g) > 135 && b - Math.min(r, g) < 75;
}

export function isSeedBackgroundBlue(r: number, g: number, b: number): boolean {
  if (isWhiteOrNeutralHighlight(r, g, b)) return false;
  const excess = computeBlueChromaExcess(r, g, b);
  return b > 125 && r < 105 && g < 145 && excess > 48;
}

export function isInteriorChromaBlue(r: number, g: number, b: number): boolean {
  if (isWhiteOrNeutralHighlight(r, g, b)) return false;
  const excess = computeBlueChromaExcess(r, g, b);
  return b > 130 && r < 95 && g < 135 && excess > 56;
}

/**
 * Pure pixel-buffer processor:
 * 1. Flood-fills exterior chroma-blue pixels from the 4 edges + clears enclosed interior
 *    chroma-blue holes (e.g. inside ribbon bow loops and between Santa's legs).
 * 2. Preserves bright white snow/pedestal highlights so round bases stay crisp.
 * 3. Feathers & despills 2px boundary halo so curves look smooth and studio-lit.
 * 4. Optional crimson-to-emerald tinting for the 3rd variant gift box sidekick.
 * 5. Returns tight opaque bounding box for exact baseline alignment.
 */
export function processChromaPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  tint: 'none' | 'emerald' = 'none'
): PixelBounds {
  const total = width * height;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const enqueueSeed = (idx: number) => {
    if (visited[idx]) return;
    visited[idx] = 1;
    isBg[idx] = 1;
    queue[tail++] = idx;
  };

  // Seed 1: Exterior border blue pixels
  for (let x = 0; x < width; x++) {
    const topIdx = x;
    const botIdx = (height - 1) * width + x;
    const tp = topIdx * 4;
    if (isSeedBackgroundBlue(data[tp], data[tp + 1], data[tp + 2])) enqueueSeed(topIdx);
    const bp = botIdx * 4;
    if (isSeedBackgroundBlue(data[bp], data[bp + 1], data[bp + 2])) enqueueSeed(botIdx);
  }
  for (let y = 0; y < height; y++) {
    const leftIdx = y * width;
    const rightIdx = y * width + (width - 1);
    const lp = leftIdx * 4;
    if (isSeedBackgroundBlue(data[lp], data[lp + 1], data[lp + 2])) enqueueSeed(leftIdx);
    const rp = rightIdx * 4;
    if (isSeedBackgroundBlue(data[rp], data[rp + 1], data[rp + 2])) enqueueSeed(rightIdx);
  }

  // Seed 2: Enclosed interior pure chroma-blue pockets (ribbon bow loops, gap between boots)
  for (let idx = 0; idx < total; idx++) {
    if (visited[idx]) continue;
    const p = idx * 4;
    if (isInteriorChromaBlue(data[p], data[p + 1], data[p + 2])) {
      enqueueSeed(idx);
    }
  }

  // BFS expansion into anti-aliased royal-blue halo without touching white snow/pedestal
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;

    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x < width - 1 ? idx + 1 : -1,
      y > 0 ? idx - width : -1,
      y < height - 1 ? idx + width : -1,
    ];

    for (let i = 0; i < 4; i++) {
      const nIdx = neighbors[i];
      if (nIdx < 0 || visited[nIdx]) continue;
      const p = nIdx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      if (isWhiteOrNeutralHighlight(r, g, b)) continue;
      const excess = computeBlueChromaExcess(r, g, b);
      if (b > 102 && r < 115 && g < 148 && excess > 30) {
        visited[nIdx] = 1;
        isBg[nIdx] = 1;
        queue[tail++] = nIdx;
      }
    }
  }

  // Clear background pixels to full transparency
  for (let i = 0; i < total; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  // Soft edge anti-aliasing & blue despill on pixels touching transparent background (2 passes)
  const edgeMask = new Uint8Array(total);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        if (isBg[idx]) continue;
        if (
          isBg[idx - 1] ||
          isBg[idx + 1] ||
          isBg[idx - width] ||
          isBg[idx + width]
        ) {
          edgeMask[idx] = 1;
        }
      }
    }

    for (let i = 0; i < total; i++) {
      if (!edgeMask[i]) continue;
      const p = i * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const maxRG = Math.max(r, g);
      const excess = b - maxRG;

      if (excess > 6) {
        // Despill blue halo cleanly
        data[p + 2] = Math.round(maxRG * 0.96);
        if (!isWhiteOrNeutralHighlight(r, g, b)) {
          const fade = Math.max(0, Math.min(1, 1 - (excess - 8) / 38));
          const nextAlpha = Math.round(data[p + 3] * fade);
          data[p + 3] = nextAlpha;
          if (nextAlpha < 20) {
            isBg[i] = 1;
            data[p + 3] = 0;
          }
        }
      }
      edgeMask[i] = 0;
    }
  }

  // Optional selective crimson -> festive evergreen emerald tint (leaves champagne gold & eyes untouched)
  if (tint === 'emerald') {
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      if (data[p + 3] === 0) continue;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const redDominance = r - g;
      if (r > 70 && redDominance > 34 && g < 135) {
        const mix = Math.min(1, (redDominance - 34) / 55);
        const targetR = Math.round(g * 0.48 + r * 0.14);
        const targetG = Math.round(r * 0.66 + g * 0.25);
        const targetB = Math.round(r * 0.39 + b * 0.35);
        data[p] = Math.round(r * (1 - mix) + targetR * mix);
        data[p + 1] = Math.round(g * (1 - mix) + targetG * mix);
        data[p + 2] = Math.round(b * (1 - mix) + targetB * mix);
      }
    }
  }

  // Compute tight opaque bounding box
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (minX > maxX || minY > maxY) {
    return { minX: 0, minY: 0, maxX: width - 1, maxY: height - 1 };
  }

  return { minX, minY, maxX, maxY };
}

function createFallbackSvgDataUrl(label: string): CutoutResult {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 380">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f5c352"/>
        <stop offset="100%" stop-color="#d4932a"/>
      </linearGradient>
    </defs>
    <rect x="40" y="90" width="220" height="220" rx="32" fill="#d1303f" stroke="#fff2d6" stroke-width="6"/>
    <rect x="132" y="90" width="36" height="220" fill="url(#g)"/>
    <rect x="40" y="182" width="220" height="36" fill="url(#g)"/>
    <ellipse cx="150" cy="336" rx="115" ry="22" fill="#fff6eb"/>
    <text x="150" y="341" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#4a1520" font-weight="700">${label}</text>
  </svg>`;
  return {
    url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    width: 300,
    height: 380,
    aspect: 300 / 380,
    isFallback: true,
  };
}

const cutoutCache = new Map<string, Promise<CutoutResult>>();

export function loadCutoutAsset(
  src: string,
  label: string,
  tint: 'none' | 'emerald' = 'none'
): Promise<CutoutResult> {
  const cacheKey = `${src}::${tint}`;
  const existing = cutoutCache.get(cacheKey);
  if (existing) return existing;

  const task = new Promise<CutoutResult>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      try {
        // 740px max dimension gives crisp detail while keeping software compositing lightweight
        const maxDim = 740;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(createFallbackSvgDataUrl(label));
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const bounds = processChromaPixels(imageData.data, w, h, tint);
        ctx.putImageData(imageData, 0, 0);

        const pad = 4;
        const cropX = Math.max(0, bounds.minX - pad);
        const cropY = Math.max(0, bounds.minY - pad);
        const cropW = Math.min(w - cropX, bounds.maxX - bounds.minX + 1 + pad * 2);
        const cropH = Math.min(h - cropY, bounds.maxY - bounds.minY + 1 + pad * 2);

        const outCanvas = document.createElement('canvas');
        outCanvas.width = cropW;
        outCanvas.height = cropH;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          resolve(createFallbackSvgDataUrl(label));
          return;
        }

        outCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
        const url = outCanvas.toDataURL('image/png');
        resolve({
          url,
          width: cropW,
          height: cropH,
          aspect: cropW / cropH,
        });
      } catch {
        resolve(createFallbackSvgDataUrl(label));
      }
    };

    img.onerror = () => {
      resolve(createFallbackSvgDataUrl(label));
    };

    img.src = src;
  });

  cutoutCache.set(cacheKey, task);
  return task;
}
