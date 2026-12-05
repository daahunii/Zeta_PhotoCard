import type { Rarity } from '../collection.mjs';

/**
 * Textures for the holo layers, generated on a canvas from the card seed:
 * no external images are bundled.
 */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvas(w: number, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** White glyph of the Zeta symbol (the logo image has a black square behind it). */
export function zetaGlyphFrom(logo: HTMLImageElement): HTMLCanvasElement {
  const c = canvas(64);
  const g = c.getContext('2d')!;
  g.drawImage(logo, 0, 0, 64, 64);
  const d = g.getImageData(0, 0, 64, 64);
  for (let i = 0; i < d.data.length; i += 4) {
    const light = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
    d.data[i + 3] = Math.max(0, Math.min(255, (light - 60) * 1.6));
  }
  g.putImageData(d, 0, 0);
  return c;
}

function tinted(glyph: HTMLCanvasElement, color: string) {
  const c = canvas(64);
  const g = c.getContext('2d')!;
  g.drawImage(glyph, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, 64, 64);
  return c;
}

/** Glitter tile for SAR: fine grain, diamond sparkles and a few Zeta symbols. Tiles seamlessly. */
export function glitterTile(seed: number, glyph?: HTMLCanvasElement): string {
  const size = 256;
  const c = canvas(size);
  const g = c.getContext('2d')!;
  const r = rng(seed);
  g.fillStyle = '#3a3a3a';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 1400; i++) {
    const v = 110 + Math.floor(r() * 145);
    g.fillStyle = `rgb(${v},${v},${v})`;
    const s = r() < 0.85 ? 1 : 2;
    g.fillRect(Math.floor(r() * size), Math.floor(r() * size), s, s);
  }
  if (glyph) {
    for (let i = 0; i < 7; i++) {
      const x = r() * size;
      const y = r() * size;
      const s = 22 + r() * 12;
      const stamp = tinted(glyph, `hsl(${Math.floor(r() * 360)} 90% 93%)`);
      g.save();
      g.translate(x, y);
      g.rotate((r() - 0.5) * 0.9);
      g.globalAlpha = 0.85 + r() * 0.15;
      // Also draw shifted by one tile so stamps on an edge wrap around.
      for (const [ox, oy] of [
        [0, 0],
        [size, 0],
        [-size, 0],
        [0, size],
        [0, -size],
      ]) {
        g.drawImage(stamp, -s / 2 + ox, -s / 2 + oy, s, s);
      }
      g.restore();
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = r() * size;
    const y = r() * size;
    const s = 2 + r() * 4;
    g.fillStyle = `hsl(${Math.floor(r() * 360)} 90% 85%)`;
    g.beginPath();
    g.moveTo(x, y - s);
    g.lineTo(x + s * 0.35, y - s * 0.35);
    g.lineTo(x + s, y);
    g.lineTo(x + s * 0.35, y + s * 0.35);
    g.lineTo(x, y + s);
    g.lineTo(x - s * 0.35, y + s * 0.35);
    g.lineTo(x - s, y);
    g.lineTo(x - s * 0.35, y - s * 0.35);
    g.fill();
  }
  return c.toDataURL();
}

/** Etched metal tile for SR: crossing fine lines plus grain. */
export function etchTile(seed: number): string {
  const size = 192;
  const c = canvas(size);
  const g = c.getContext('2d')!;
  const r = rng(seed);
  g.fillStyle = '#7f7f7f';
  g.fillRect(0, 0, size, size);
  g.lineWidth = 1.2;
  for (let i = -size; i < size * 2; i += 6) {
    g.strokeStyle = `rgba(255,255,255,${0.18 + r() * 0.2})`;
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + size, size);
    g.stroke();
  }
  for (let i = -size; i < size * 2; i += 11) {
    g.strokeStyle = `rgba(0,0,0,${0.12 + r() * 0.15})`;
    g.beginPath();
    g.moveTo(i, size);
    g.lineTo(i + size, 0);
    g.stroke();
  }
  const d = g.getImageData(0, 0, size, size);
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (r() - 0.5) * 40;
    d.data[i] += n;
    d.data[i + 1] += n;
    d.data[i + 2] += n;
  }
  g.putImageData(d, 0, 0);
  return c.toDataURL();
}

/**
 * Where the foil shows, matching the renderer's geometry: the border fully,
 * the art strongly, the text block at the bottom weakly so words stay readable.
 */
export function foilMask(rarity: Rarity): string {
  const w = 360;
  const h = 503;
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  const b = ((rarity === 'AR' ? 26 : 34) / 1260) * w;
  const art = rarity === 'SR' ? 0.55 : rarity === 'SAR' ? 0.95 : 0.8;
  const text = rarity === 'SAR' ? 0.45 : 0.3;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  g.save();
  g.beginPath();
  g.roundRect(b, b, w - 2 * b, h - 2 * b, 14);
  g.clip();
  g.clearRect(0, 0, w, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, `rgba(255,255,255,${art})`);
  grad.addColorStop(0.6, `rgba(255,255,255,${art})`);
  grad.addColorStop(0.74, `rgba(255,255,255,${text})`);
  grad.addColorStop(1, `rgba(255,255,255,${text})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.restore();
  return c.toDataURL();
}
