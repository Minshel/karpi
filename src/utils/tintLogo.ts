import logoSrc from '../assets/logo.png';

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

export interface TintedLogoResult {
  dataUrl: string;
  rgba: Uint8Array;
  size: number;
}

export async function generateTintedLogo(hexColor: string): Promise<TintedLogoResult> {
  const size = 64;
  const img = new Image();
  img.src = logoSrc;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load logo.png'));
  });

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: logoSrc, rgba: new Uint8Array(), size };
  }

  // Fit contain inside 64x64
  const scale = Math.min(size / img.width, size / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const dx = (size - drawW) / 2;
  const dy = (size - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);

  const isOriginal = hexColor.toLowerCase() === '#653d65';
  const imageData = ctx.getImageData(0, 0, size, size);

  if (!isOriginal && /^#[0-9a-fA-F]{6}$/.test(hexColor)) {
    const tr = parseInt(hexColor.slice(1, 3), 16);
    const tg = parseInt(hexColor.slice(3, 5), 16);
    const tb = parseInt(hexColor.slice(5, 7), 16);
    const [th, ts, tl] = rgbToHsl(tr, tg, tb);

    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const [, , srcL] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      const delta = srcL - 0.3;
      const nextL = Math.max(0.08, Math.min(0.92, tl + delta * 0.85));
      const [nr, ng, nb] = hslToRgb(th, ts, nextL);
      data[i] = nr;
      data[i + 1] = ng;
      data[i + 2] = nb;
    }
    ctx.putImageData(imageData, 0, 0);
  }

  return {
    dataUrl: isOriginal ? logoSrc : canvas.toDataURL('image/png'),
    rgba: new Uint8Array(imageData.data),
    size,
  };
}
