// Common card back: the same charcoal/lavender foil and orbit as the sealed pack.
export function renderBack(c, logo) {
  const W = 1260,
    H = 1760;
  c.save();
  c.clearRect(0, 0, W, H);
  c.beginPath();
  c.roundRect(0, 0, W, H, 58);
  c.clip();
  const silver = c.createLinearGradient(0, 0, W, H);
  ['#e5e2ed', '#797583', '#d0cbdc', '#726b80', '#e5e2ed'].forEach((v, i) =>
    silver.addColorStop(i / 4, v),
  );
  c.fillStyle = silver;
  c.fillRect(0, 0, W, H);
  c.save();
  c.beginPath();
  c.roundRect(30, 30, W - 60, H - 60, 34);
  c.clip();
  const bg = c.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#20212d');
  bg.addColorStop(0.42, '#323044');
  bg.addColorStop(0.68, '#8572aa');
  bg.addColorStop(1, '#242733');
  c.fillStyle = bg;
  c.fillRect(30, 30, W - 60, H - 60);
  const glow = c.createRadialGradient(1020, 1050, 0, 1020, 1050, 850);
  glow.addColorStop(0, '#d6c5fa35');
  glow.addColorStop(1, '#d6c5fa00');
  c.fillStyle = glow;
  c.fillRect(30, 30, W - 60, H - 60);
  // Low-contrast diagonal foil grain, without competing with the central mark.
  c.strokeStyle = '#e4d5ff09';
  c.lineWidth = 1;
  for (let x = -H; x < W + H; x += 13) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x - 500, H);
    c.stroke();
  }
  const sheen = c.createLinearGradient(0, 0, W, 0);
  sheen.addColorStop(0, '#ffffff35');
  sheen.addColorStop(0.035, '#00000044');
  sheen.addColorStop(0.075, '#ffffff08');
  sheen.addColorStop(0.9, '#ffffff00');
  sheen.addColorStop(0.97, '#ffffff25');
  sheen.addColorStop(1, '#00000044');
  c.fillStyle = sheen;
  c.fillRect(30, 30, W - 60, H - 60);
  c.save();
  c.translate(W / 2, H / 2);
  c.rotate(-0.62);
  for (let i = 2; i >= 0; i--) {
    c.strokeStyle = i === 0 ? '#e7daff65' : '#c5b2e612';
    c.lineWidth = i === 0 ? 3 : 2;
    c.beginPath();
    c.ellipse(0, 0, 430 + i * 42, 265 + i * 32, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
  if (logo) {
    c.save();
    c.globalCompositeOperation = 'screen';
    c.drawImage(logo, 310, 560, 640, 640);
    c.restore();
  }
  function brand(rotation) {
    c.save();
    c.translate(W / 2, H / 2);
    c.rotate(rotation);
    c.translate(-W / 2, -H / 2);
    c.fillStyle = '#f6f5ff';
    c.font = '800 124px Arial, sans-serif';
    c.fillText('zeta', 120, 240);
    c.font = '600 27px Arial, sans-serif';
    c.fillStyle = '#e3deec';
    c.fillText('PHOTOCARD', 402, 234);
    c.font = '500 20px Arial, sans-serif';
    c.fillStyle = '#c9c2d6';
    c.fillText('CONVERSATION COLLECTION', 126, 303);
    c.strokeStyle = '#e3dcf338';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(126, 350);
    c.lineTo(W - 126, 350);
    c.stroke();
    c.restore();
  }
  brand(0);
  brand(Math.PI);
  c.save();
  c.translate(98, H / 2);
  c.rotate(-Math.PI / 2);
  c.textAlign = 'center';
  c.fillStyle = '#d8d1e88a';
  c.font = '500 18px Arial, sans-serif';
  c.fillText('A MOMENT WORTH KEEPING', 0, 0);
  c.restore();
  c.restore();
  c.strokeStyle = '#ffffff50';
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(30, 30, W - 60, H - 60, 34);
  c.stroke();
  c.restore();
  return { clipped: false };
}
