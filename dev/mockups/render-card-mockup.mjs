// Design mockup for rarity-specific full-art fronts (card design v2). Not product code.
// Run from the project root: node dev/mockups/render-card-mockup.mjs
import { createCanvas, loadImage } from '@napi-rs/canvas';
import fs from 'fs';
const W = 1260,
  H = 1760,
  R = 58;
const src = fs.readFileSync('src/zeta-logo.ts', 'utf8');
const logoB64 = src.match(/base64,([A-Za-z0-9+/=]+)/)[1];
const art = await loadImage('artifacts/gemini-smoke-test/generated.jpg');
const logo = await loadImage(Buffer.from(logoB64, 'base64'));

// White glyph of the Zeta symbol on a transparent background (the logo has a black square behind it).
const zetaGlyph = createCanvas(128, 128);
{
  const g = zetaGlyph.getContext('2d');
  g.drawImage(logo, 0, 0, 128, 128);
  const d = g.getImageData(0, 0, 128, 128);
  for (let i = 0; i < d.data.length; i += 4) {
    const l = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
    d.data[i + 3] = Math.max(0, Math.min(255, (l - 60) * 1.6));
  }
  g.putImageData(d, 0, 0);
}

function rng(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
function wrap(c, text, width, max) {
  const rows = [];
  let line = '';
  for (const ch of Array.from(text)) {
    if (c.measureText(line + ch).width > width) {
      rows.push(line);
      line = ch;
    } else line += ch;
  }
  if (line) rows.push(line);
  return rows.slice(0, max);
}
function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

const STYLE = {
  AR: { border: 26, label: 'AR', name: 'ART RARE' },
  SR: { border: 34, label: 'SR', name: 'SUPER RARE' },
  SAR: { border: 34, label: 'SAR', name: 'SPECIAL ART RARE' },
};
function borderPaint(c, rarity) {
  if (rarity === 'AR') {
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#1d3f8f');
    g.addColorStop(0.5, '#0d2560');
    g.addColorStop(1, '#1d3f8f');
    return g;
  }
  if (rarity === 'SR') {
    const g = c.createLinearGradient(0, 0, W, H);
    ['#f4f6fa', '#9aa3b2', '#e9edf3', '#7d8697', '#f7f9fc', '#a3acba', '#eef1f6'].forEach(
      (col, i, a) => g.addColorStop(i / (a.length - 1), col),
    );
    return g;
  }
  const g = c.createConicGradient(Math.PI / 5, W / 2, H / 2);
  ['#ff8fd8', '#ffd36e', '#9ff7a4', '#7fd8ff', '#b79bff', '#ff8fd8'].forEach((col, i, a) =>
    g.addColorStop(i / (a.length - 1), col),
  );
  return g;
}
function accent(rarity) {
  return rarity === 'AR' ? '#8fb2ff' : rarity === 'SR' ? '#e8edf5' : '#ffe7a3';
}

function render(rarity, { title, name, quote, serial, date }) {
  const s = STYLE[rarity],
    b = s.border,
    c = createCanvas(W, H),
    x = c.getContext('2d');
  x.save();
  rr(x, 0, 0, W, H, R);
  x.clip();
  // 1. border base
  x.fillStyle = borderPaint(x, rarity);
  x.fillRect(0, 0, W, H);
  if (rarity === 'SR') {
    // brushed/etched texture on the silver border
    x.save();
    x.globalAlpha = 0.18;
    x.strokeStyle = '#ffffff';
    x.lineWidth = 2;
    for (let i = -H; i < W; i += 9) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i + H, H);
      x.stroke();
    }
    x.restore();
  }
  if (rarity === 'SAR') {
    // glitter in the rainbow border
    const r = rng(7);
    x.save();
    for (let i = 0; i < 900; i++) {
      x.globalAlpha = 0.35 + r() * 0.5;
      x.fillStyle = r() > 0.5 ? '#ffffff' : '#fff6c8';
      const px = r() * W,
        py = r() * H;
      x.fillRect(px, py, 2 + r() * 2, 2 + r() * 2);
    }
    x.restore();
  }
  // 2. full-bleed art window (cover)
  const ax = b,
    ay = b,
    aw = W - 2 * b,
    ah = H - 2 * b,
    ar = R - b + 6;
  x.save();
  rr(x, ax, ay, aw, ah, ar);
  x.clip();
  const sc = Math.max(aw / art.width, ah / art.height),
    dw = art.width * sc,
    dh = art.height * sc;
  x.drawImage(art, ax + (aw - dw) / 2, ay + (ah - dh) / 2 - 40, dw, dh);
  // rarity-specific surface treatment on the art
  if (rarity === 'AR') {
    // one soft glossy diagonal sheen
    const g = x.createLinearGradient(0, 0, W, H * 0.9);
    g.addColorStop(0.18, 'rgba(255,255,255,0)');
    g.addColorStop(0.28, 'rgba(255,255,255,.16)');
    g.addColorStop(0.36, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(ax, ay, aw, ah);
  }
  if (rarity === 'SR') {
    // character emphasis: edge vignette + fine etched lines
    const v = x.createRadialGradient(W / 2, H * 0.42, H * 0.22, W / 2, H * 0.42, H * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(10,14,24,.55)');
    x.fillStyle = v;
    x.fillRect(ax, ay, aw, ah);
    x.save();
    x.globalAlpha = 0.07;
    x.strokeStyle = '#fff';
    x.lineWidth = 1.5;
    for (let i = 0; i < W + H; i += 7) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i - H * 0.6, H);
      x.stroke();
    }
    x.restore();
  }
  if (rarity === 'SAR') {
    // prismatic bands + scattered sparkles over the whole art
    x.save();
    x.globalCompositeOperation = 'screen';
    const g = x.createLinearGradient(0, 0, W, H);
    [
      'rgba(255,120,210,.0)',
      'rgba(255,120,210,.20)',
      'rgba(120,220,255,.0)',
      'rgba(160,255,170,.18)',
      'rgba(255,220,120,.0)',
      'rgba(180,150,255,.20)',
      'rgba(255,120,210,.0)',
    ].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
    x.fillStyle = g;
    x.fillRect(ax, ay, aw, ah);
    x.restore();
    const r = rng(42);
    x.save();
    x.globalCompositeOperation = 'screen';
    for (let i = 0; i < 90; i++) {
      const px = ax + r() * aw,
        py = ay + r() * ah * 0.62,
        sz = 6 + r() * 18;
      if (((px - W * 0.55) / (W * 0.26)) ** 2 + ((py - H * 0.42) / (H * 0.17)) ** 2 < 1) continue;
      x.globalAlpha = 0.5 + r() * 0.5;
      // About one in five sparkles is a small Zeta symbol instead of a diamond.
      if (r() < 0.2) {
        const gs = 26 + sz * 1.6;
        x.save();
        x.translate(px, py);
        x.rotate((r() - 0.5) * 0.8);
        x.shadowColor = 'rgba(255,255,255,.9)';
        x.shadowBlur = 10;
        x.drawImage(zetaGlyph, -gs / 2, -gs / 2, gs, gs);
        x.restore();
        continue;
      }
      x.fillStyle = '#fff';
      x.beginPath();
      x.moveTo(px, py - sz);
      x.quadraticCurveTo(px, py, px + sz, py);
      x.quadraticCurveTo(px, py, px, py + sz);
      x.quadraticCurveTo(px, py, px - sz, py);
      x.quadraticCurveTo(px, py, px, py - sz);
      x.fill();
    }
    for (let i = 0; i < 500; i++) {
      x.globalAlpha = 0.25 + r() * 0.5;
      x.fillStyle = '#fff';
      x.fillRect(ax + r() * aw, ay + r() * ah, 2, 2);
    }
    x.restore();
  }
  // top scrim
  const t = x.createLinearGradient(0, ay, 0, ay + 190);
  t.addColorStop(0, 'rgba(6,10,22,.72)');
  t.addColorStop(1, 'rgba(6,10,22,0)');
  x.fillStyle = t;
  x.fillRect(ax, ay, aw, 190);
  // bottom scrim for text
  const bt = H * 0.6,
    bs = x.createLinearGradient(0, bt, 0, H - b);
  bs.addColorStop(0, 'rgba(6,10,22,0)');
  bs.addColorStop(0.35, 'rgba(6,10,22,.70)');
  bs.addColorStop(1, 'rgba(6,10,22,.94)');
  x.fillStyle = bs;
  x.fillRect(ax, bt, aw, H - b - bt);
  x.restore();
  // inner line around art
  x.lineWidth = rarity === 'AR' ? 3 : 4;
  x.strokeStyle = rarity === 'SAR' ? '#fff3c4' : rarity === 'SR' ? '#ffffff' : '#6f93e8';
  rr(x, ax, ay, aw, ah, ar);
  x.stroke();
  if (rarity !== 'AR') {
    x.lineWidth = 2;
    x.strokeStyle = rarity === 'SAR' ? 'rgba(255,240,190,.6)' : 'rgba(255,255,255,.45)';
    rr(x, ax + 12, ay + 12, aw - 24, ah - 24, ar - 10);
    x.stroke();
  }

  // 3. header: logo + wordmark (left), rarity badge (right)
  const hx = ax + 40,
    hy = ay + 44;
  x.save();
  x.beginPath();
  x.arc(hx + 26, hy + 26, 26, 0, 7);
  x.clip();
  x.fillStyle = '#050508';
  x.fillRect(hx, hy, 52, 52);
  x.drawImage(logo, hx + 2, hy + 2, 48, 48);
  x.restore();
  x.fillStyle = '#f4f1ea';
  x.font = '700 26px sans-serif';
  x.fillText('ZETA PHOTOCARD', hx + 70, hy + 36);
  // badge
  x.font = rarity === 'AR' ? '800 34px sans-serif' : '900 40px sans-serif';
  const label = s.label,
    lw = x.measureText(label).width,
    bw = lw + (rarity === 'AR' ? 44 : 64),
    bh = rarity === 'AR' ? 56 : 66,
    bx = ax + aw - 40 - bw,
    by = hy + 26 - bh / 2;
  if (rarity === 'AR') {
    x.fillStyle = 'rgba(13,37,96,.85)';
    rr(x, bx, by, bw, bh, bh / 2);
    x.fill();
    x.strokeStyle = '#8fb2ff';
    x.lineWidth = 2;
    x.stroke();
    x.fillStyle = '#ffffff';
  } else if (rarity === 'SR') {
    const g = x.createLinearGradient(bx, by, bx, by + bh);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#aab3c2');
    g.addColorStop(1, '#eef1f6');
    x.fillStyle = g;
    rr(x, bx, by, bw, bh, bh / 2);
    x.fill();
    x.strokeStyle = '#5d6676';
    x.lineWidth = 2;
    x.stroke();
    x.fillStyle = '#1d2433';
  } else {
    const g = x.createLinearGradient(bx, by, bx + bw, by + bh);
    ['#ff8fd8', '#ffd36e', '#7fd8ff', '#b79bff'].forEach((col, i, a) =>
      g.addColorStop(i / (a.length - 1), col),
    );
    x.shadowColor = 'rgba(255,230,150,.9)';
    x.shadowBlur = 24;
    x.fillStyle = g;
    rr(x, bx, by, bw, bh, bh / 2);
    x.fill();
    x.shadowBlur = 0;
    x.strokeStyle = '#fffbe8';
    x.lineWidth = 3;
    x.stroke();
    x.fillStyle = '#ffffff';
    x.shadowColor = 'rgba(80,20,90,.6)';
    x.shadowBlur = 6;
  }
  x.textAlign = 'center';
  x.fillText(label, bx + bw / 2, by + bh / 2 + (rarity === 'AR' ? 12 : 14));
  x.textAlign = 'left';
  x.shadowBlur = 0;
  if (rarity === 'SAR') {
    // star beside badge
    x.fillStyle = '#fff3c4';
    x.font = '40px sans-serif';
    x.fillText('✦', bx - 48, by + bh / 2 + 14);
  }

  // 4. bottom text block
  const tx = ax + 56,
    tw = aw - 112;
  const metaY = H - b - 56,
    titleY = metaY - 64,
    lineY = titleY - 84;
  x.fillStyle = 'rgba(220,226,240,.82)';
  x.font = '500 24px sans-serif';
  x.fillText(`${name}  ·  ${serial}`, tx, metaY);
  x.textAlign = 'right';
  x.fillText(date, tx + tw, metaY);
  x.textAlign = 'left';
  x.font = '800 58px sans-serif';
  x.fillStyle = '#ffffff';
  if (rarity === 'SAR') {
    const g = x.createLinearGradient(tx, titleY - 50, tx + 500, titleY);
    g.addColorStop(0, '#fff6d6');
    g.addColorStop(0.5, '#ffd77a');
    g.addColorStop(1, '#fff1c2');
    x.fillStyle = g;
  }
  x.fillText(title, tx, titleY);
  x.strokeStyle = accent(rarity);
  x.globalAlpha = 0.85;
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(tx, lineY);
  x.lineTo(tx + 120, lineY);
  x.stroke();
  x.globalAlpha = 1;
  x.font = '500 40px sans-serif';
  const rows = wrap(x, quote, tw, 3);
  const lastRow = lineY - 36,
    firstRow = lastRow - (rows.length - 1) * 56;
  x.fillStyle = accent(rarity);
  x.font = '88px serif';
  x.fillText('“', tx - 6, firstRow - 46);
  x.fillStyle = '#fbf7ee';
  x.font = '500 40px sans-serif';
  x.shadowColor = 'rgba(0,0,0,.6)';
  x.shadowBlur = 8;
  rows.forEach((row, i) => x.fillText(row, tx, firstRow + i * 56));
  x.shadowBlur = 0;
  x.restore();
  return c;
}
const data = {
  title: '비 오는 서점 앞',
  name: '모리',
  quote: '우산 같이 쓸래? 비가 그칠 때까지 여기 있을게.',
  serial: 'No.003',
  date: '2026.12.05',
};
for (const r of ['AR', 'SR', 'SAR'])
  fs.writeFileSync(
    `docs/images/card-design/v2-front-${r.toLowerCase()}.png`,
    render(r, data).toBuffer('image/png'),
  );
console.log('ok');
