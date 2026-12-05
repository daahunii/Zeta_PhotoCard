import { renderBack } from './card-back.mjs';

export const CARD_WIDTH = 1260;
export const CARD_HEIGHT = 1760;
const RADIUS = 58;
const DEFAULT_TITLE = '우리의 한 장면';

/**
 * Card design v2: full-art front, differentiated by rarity.
 *   AR  — thin navy border, one glossy sheen
 *   SR  — thick etched silver border, vignette that lifts the character
 *   SAR — rainbow holo border with glitter, prism bands and sparkles (some are Zeta symbols)
 * Everything here is static and ends up in the PNG; the moving holo is a CSS layer on screen.
 */
const STYLE = {
  AR: { border: 26, label: 'AR', accent: '#8fb2ff', inner: '#6f93e8' },
  SR: { border: 34, label: 'SR', accent: '#e8edf5', inner: '#ffffff' },
  SAR: { border: 34, label: 'SAR', accent: '#ffe7a3', inner: '#fff3c4' },
};

/** Small deterministic PRNG so the same card always gets the same sparkles. */
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

/**
 * Splits text into rows that fit `width` with the current font. Korean has no
 * word spaces to rely on, so wrapping is per character. Overflow ends with "…"
 * and reports `clipped` so the UI can say so.
 */
export function wrapText(c, text, width, maxLines) {
  const rows = [];
  let line = '';
  for (const ch of Array.from(text)) {
    if (ch === '\n') {
      rows.push(line);
      line = '';
    } else if (c.measureText(line + ch).width > width) {
      rows.push(line);
      line = ch;
    } else {
      line += ch;
    }
  }
  if (line) rows.push(line);
  const clipped = rows.length > maxLines;
  const visible = rows.slice(0, maxLines);
  if (clipped) {
    let last = visible.at(-1) || '';
    while (last && c.measureText(last + '…').width > width) last = last.slice(0, -1);
    visible[visible.length - 1] = last + '…';
  }
  return { rows: visible, clipped };
}

function borderPaint(c, rarity) {
  if (rarity === 'AR') {
    const g = c.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
    g.addColorStop(0, '#1d3f8f');
    g.addColorStop(0.5, '#0d2560');
    g.addColorStop(1, '#1d3f8f');
    return g;
  }
  if (rarity === 'SR') {
    const g = c.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
    const stops = ['#f4f6fa', '#9aa3b2', '#e9edf3', '#7d8697', '#f7f9fc', '#a3acba', '#eef1f6'];
    stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
    return g;
  }
  const g = c.createConicGradient(Math.PI / 5, CARD_WIDTH / 2, CARD_HEIGHT / 2);
  const stops = ['#ff8fd8', '#ffd36e', '#9ff7a4', '#7fd8ff', '#b79bff', '#ff8fd8'];
  stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
  return g;
}

function drawBorder(c, rarity, random) {
  c.fillStyle = borderPaint(c, rarity);
  c.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  if (rarity === 'SR') {
    // Etched lines across the silver.
    c.save();
    c.globalAlpha = 0.18;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    for (let i = -CARD_HEIGHT; i < CARD_WIDTH; i += 9) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + CARD_HEIGHT, CARD_HEIGHT);
      c.stroke();
    }
    c.restore();
  }
  if (rarity === 'SAR') {
    c.save();
    for (let i = 0; i < 900; i++) {
      c.globalAlpha = 0.35 + random() * 0.5;
      c.fillStyle = random() > 0.5 ? '#ffffff' : '#fff6c8';
      c.fillRect(random() * CARD_WIDTH, random() * CARD_HEIGHT, 2 + random() * 2, 2 + random() * 2);
    }
    c.restore();
  }
}

function sparkle(c, x, y, size) {
  c.beginPath();
  c.moveTo(x, y - size);
  c.quadraticCurveTo(x, y, x + size, y);
  c.quadraticCurveTo(x, y, x, y + size);
  c.quadraticCurveTo(x, y, x - size, y);
  c.quadraticCurveTo(x, y, x, y - size);
  c.fill();
}

/** Rarity treatment over the art (AR sheen, SR vignette + etching, SAR prism + sparkles). */
function drawSurface(c, rarity, area, random, logo) {
  const { x: ax, y: ay, w: aw, h: ah } = area;
  if (rarity === 'AR') {
    const g = c.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT * 0.9);
    g.addColorStop(0.18, 'rgba(255,255,255,0)');
    g.addColorStop(0.28, 'rgba(255,255,255,.16)');
    g.addColorStop(0.36, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(ax, ay, aw, ah);
    return;
  }
  if (rarity === 'SR') {
    const v = c.createRadialGradient(
      CARD_WIDTH / 2,
      CARD_HEIGHT * 0.42,
      CARD_HEIGHT * 0.22,
      CARD_WIDTH / 2,
      CARD_HEIGHT * 0.42,
      CARD_HEIGHT * 0.75,
    );
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(10,14,24,.55)');
    c.fillStyle = v;
    c.fillRect(ax, ay, aw, ah);
    c.save();
    c.globalAlpha = 0.07;
    c.strokeStyle = '#fff';
    c.lineWidth = 1.5;
    for (let i = 0; i < CARD_WIDTH + CARD_HEIGHT; i += 7) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i - CARD_HEIGHT * 0.6, CARD_HEIGHT);
      c.stroke();
    }
    c.restore();
    return;
  }
  // SAR
  c.save();
  c.globalCompositeOperation = 'screen';
  const g = c.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  const bands = [
    'rgba(255,120,210,0)',
    'rgba(255,120,210,.20)',
    'rgba(120,220,255,0)',
    'rgba(160,255,170,.18)',
    'rgba(255,220,120,0)',
    'rgba(180,150,255,.20)',
    'rgba(255,120,210,0)',
  ];
  bands.forEach((col, i) => g.addColorStop(i / (bands.length - 1), col));
  c.fillStyle = g;
  c.fillRect(ax, ay, aw, ah);
  for (let i = 0; i < 90; i++) {
    const px = ax + random() * aw;
    const py = ay + random() * ah * 0.62;
    const size = 6 + random() * 18;
    // Keep the character's face (usually centre) clear.
    if (
      ((px - CARD_WIDTH * 0.55) / (CARD_WIDTH * 0.26)) ** 2 +
        ((py - CARD_HEIGHT * 0.42) / (CARD_HEIGHT * 0.17)) ** 2 <
      1
    )
      continue;
    c.globalAlpha = 0.5 + random() * 0.5;
    if (random() < 0.2 && logo) {
      // About one in five sparkles is the Zeta symbol. In screen mode the logo's
      // black square vanishes and only the white symbol shows.
      const s = 26 + size * 1.6;
      c.save();
      c.translate(px, py);
      c.rotate((random() - 0.5) * 0.8);
      c.drawImage(logo, -s / 2, -s / 2, s, s);
      c.restore();
      continue;
    }
    c.fillStyle = '#fff';
    sparkle(c, px, py, size);
  }
  for (let i = 0; i < 500; i++) {
    c.globalAlpha = 0.25 + random() * 0.5;
    c.fillStyle = '#fff';
    c.fillRect(ax + random() * aw, ay + random() * ah, 2, 2);
  }
  c.restore();
}

function drawBadge(c, rarity, area) {
  const style = STYLE[rarity];
  const hx = area.x + 40;
  const hy = area.y + 44;
  c.font = rarity === 'AR' ? '800 34px sans-serif' : '900 40px sans-serif';
  const w = c.measureText(style.label).width + (rarity === 'AR' ? 44 : 64);
  const h = rarity === 'AR' ? 56 : 66;
  const x = area.x + area.w - 40 - w;
  const y = hy + 26 - h / 2;
  c.save();
  if (rarity === 'AR') {
    c.fillStyle = 'rgba(13,37,96,.85)';
    roundRect(c, x, y, w, h, h / 2);
    c.fill();
    c.strokeStyle = style.accent;
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#ffffff';
  } else if (rarity === 'SR') {
    const g = c.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#aab3c2');
    g.addColorStop(1, '#eef1f6');
    c.fillStyle = g;
    roundRect(c, x, y, w, h, h / 2);
    c.fill();
    c.strokeStyle = '#5d6676';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#1d2433';
  } else {
    const g = c.createLinearGradient(x, y, x + w, y + h);
    ['#ff8fd8', '#ffd36e', '#7fd8ff', '#b79bff'].forEach((col, i, a) =>
      g.addColorStop(i / (a.length - 1), col),
    );
    c.shadowColor = 'rgba(255,230,150,.9)';
    c.shadowBlur = 24;
    c.fillStyle = g;
    roundRect(c, x, y, w, h, h / 2);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = '#fffbe8';
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = '#fff3c4';
    c.font = '40px sans-serif';
    c.fillText('✦', x - 48, y + h / 2 + 14);
    c.font = '900 40px sans-serif';
    c.fillStyle = '#ffffff';
    c.shadowColor = 'rgba(80,20,90,.6)';
    c.shadowBlur = 6;
  }
  c.textAlign = 'center';
  c.fillText(style.label, x + w / 2, y + h / 2 + (rarity === 'AR' ? 12 : 14));
  c.restore();
}

function drawHeader(c, rarity, area, logo) {
  const hx = area.x + 40;
  const hy = area.y + 44;
  if (logo) {
    c.save();
    c.beginPath();
    c.arc(hx + 32, hy + 32, 32, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = '#050508';
    c.fillRect(hx, hy, 64, 64);
    c.drawImage(logo, hx + 2, hy + 2, 60, 60);
    c.restore();
  }
  c.fillStyle = '#f4f1ea';
  c.font = '700 34px sans-serif';
  c.fillText('ZETA PHOTOCARD', hx + (logo ? 82 : 0), hy + 44);
  drawBadge(c, rarity, area);
}

function drawText(c, rarity, area, model) {
  const style = STYLE[rarity];
  const tx = area.x + 56;
  const tw = area.w - 112;
  const bottom = CARD_HEIGHT - style.border;
  const metaY = bottom - 56;
  const titleY = metaY - 64;
  const lineY = titleY - 84;
  let clipped = false;

  c.fillStyle = 'rgba(220,226,240,.82)';
  c.font = '500 32px sans-serif';
  const meta = [model.characterName, model.serial].filter(Boolean).join('  ·  ');
  c.fillText(
    wrapText(c, meta, tw - Math.max(270, c.measureText(model.date || '').width + 32), 1).rows[0] ||
      '',
    tx,
    metaY,
  );
  c.textAlign = 'right';
  c.fillText(model.date || '', tx + tw, metaY);
  c.textAlign = 'left';

  c.font = '800 58px sans-serif';
  c.fillStyle = '#ffffff';
  if (rarity === 'SAR') {
    const g = c.createLinearGradient(tx, titleY - 50, tx + 500, titleY);
    g.addColorStop(0, '#fff6d6');
    g.addColorStop(0.5, '#ffd77a');
    g.addColorStop(1, '#fff1c2');
    c.fillStyle = g;
  }
  const title = wrapText(c, model.title || DEFAULT_TITLE, tw, 1);
  c.fillText(title.rows[0] || '', tx, titleY);
  clipped ||= title.clipped;

  c.save();
  c.strokeStyle = style.accent;
  c.globalAlpha = 0.85;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(tx, lineY);
  c.lineTo(tx + 120, lineY);
  c.stroke();
  c.restore();

  const quote = (model.quote || '').trim();
  if (quote) {
    c.font = '500 40px sans-serif';
    const { rows, clipped: quoteClipped } = wrapText(
      c,
      `“${quote.replace(/^[“\"]|[”\"]$/g, '')}”`,
      tw,
      3,
    );
    clipped ||= quoteClipped;
    const lastRow = lineY - 36;
    const firstRow = lastRow - (rows.length - 1) * 56;
    c.save();
    c.fillStyle = '#fbf7ee';
    c.font = '500 40px sans-serif';
    c.shadowColor = 'rgba(0,0,0,.6)';
    c.shadowBlur = 8;
    rows.forEach((row, i) => c.fillText(row, tx, firstRow + i * 56));
    c.restore();
  }
  return clipped;
}

/**
 * Draws one face of the card. The same function feeds the on-screen card and the PNG.
 * model: { title, characterName, quote, date, serial?, rarity: 'AR'|'SR'|'SAR', seed }
 */
export function renderCard(ctx, image, model, side = 'front', logo) {
  if (side === 'back') return renderBack(ctx, logo);

  const c = ctx;
  const rarity = STYLE[model.rarity] ? model.rarity : 'AR';
  const style = STYLE[rarity];
  const random = rng(model.seed ?? 1);
  const b = style.border;
  const area = { x: b, y: b, w: CARD_WIDTH - 2 * b, h: CARD_HEIGHT - 2 * b, r: RADIUS - b + 6 };

  c.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  c.save();
  roundRect(c, 0, 0, CARD_WIDTH, CARD_HEIGHT, RADIUS);
  c.clip();
  drawBorder(c, rarity, random);

  // Full-bleed art (cover fit, nudged up so faces sit above the text block).
  c.save();
  roundRect(c, area.x, area.y, area.w, area.h, area.r);
  c.clip();
  const scale = Math.max(area.w / image.width, area.h / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  c.drawImage(image, area.x + (area.w - dw) / 2, area.y + (area.h - dh) / 2 - 40, dw, dh);
  drawSurface(c, rarity, area, random, logo);

  const top = c.createLinearGradient(0, area.y, 0, area.y + 190);
  top.addColorStop(0, 'rgba(6,10,22,.72)');
  top.addColorStop(1, 'rgba(6,10,22,0)');
  c.fillStyle = top;
  c.fillRect(area.x, area.y, area.w, 190);
  const fadeTop = CARD_HEIGHT * 0.6;
  const bottom = c.createLinearGradient(0, fadeTop, 0, CARD_HEIGHT - b);
  bottom.addColorStop(0, 'rgba(6,10,22,0)');
  bottom.addColorStop(0.35, 'rgba(6,10,22,.70)');
  bottom.addColorStop(1, 'rgba(6,10,22,.94)');
  c.fillStyle = bottom;
  c.fillRect(area.x, fadeTop, area.w, CARD_HEIGHT - b - fadeTop);
  c.restore();

  c.lineWidth = rarity === 'AR' ? 3 : 4;
  c.strokeStyle = style.inner;
  roundRect(c, area.x, area.y, area.w, area.h, area.r);
  c.stroke();
  if (rarity !== 'AR') {
    c.lineWidth = 2;
    c.strokeStyle = rarity === 'SAR' ? 'rgba(255,240,190,.6)' : 'rgba(255,255,255,.45)';
    roundRect(c, area.x + 12, area.y + 12, area.w - 24, area.h - 24, area.r - 10);
    c.stroke();
  }

  drawHeader(c, rarity, area, logo);
  const clipped = drawText(c, rarity, area, model);
  c.restore();
  return { clipped };
}
