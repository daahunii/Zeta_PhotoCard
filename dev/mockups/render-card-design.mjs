// Renders the README card-design images with the real card renderer.
// Run from the project root: node dev/mockups/render-card-design.mjs
// Writes the four faces to docs/images/card-design/; the overview sheet is
// dev/mockups/card-design-sheet.html (screenshot it at 1390px wide, 2x).
import { createCanvas, loadImage } from '@napi-rs/canvas';
import fs from 'node:fs';
import { renderCard } from '../../src/card-renderer.mjs';

const out = 'docs/images/card-design';
const src = fs.readFileSync('src/zeta-logo.ts', 'utf8');
const logo = await loadImage(Buffer.from(src.match(/base64,([A-Za-z0-9+/=]+)/)[1], 'base64'));
const art = await loadImage('artifacts/gemini-smoke-test/generated.jpg');
const model = {
  title: '비 오는 서점 앞',
  characterName: '모리',
  quote: '우산 같이 쓸래? 비가 그칠 때까지 여기 있을게.',
  serial: 'No.003',
  date: '2026.12.05',
  seed: 7,
};

function draw(file, rarity, side) {
  const canvas = createCanvas(1260, 1760);
  renderCard(canvas.getContext('2d'), art, { ...model, rarity }, side, logo);
  fs.writeFileSync(`${out}/${file}`, canvas.toBuffer('image/webp', 88));
}
for (const r of ['AR', 'SR', 'SAR']) draw(`v2-front-${r.toLowerCase()}.webp`, r, 'front');
draw('v2-back.webp', 'AR', 'back');
