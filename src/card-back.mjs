// Original Canvas card-back composition. Zeta symbol is supplied as a local image.
export function renderBack(c, logo) {
  c.save();
  c.clearRect(0, 0, 1260, 1760);
  c.beginPath();
  c.roundRect(0, 0, 1260, 1760, 58);
  c.clip();
  c.fillStyle = '#102b6b';
  c.fillRect(0, 0, 1260, 1760);
  const rim = c.createLinearGradient(0, 0, 1260, 1760);
  rim.addColorStop(0, '#456eda');
  rim.addColorStop(0.5, '#081b50');
  rim.addColorStop(1, '#456eda');
  c.strokeStyle = rim;
  c.lineWidth = 20;
  c.beginPath();
  c.roundRect(17, 17, 1226, 1726, 44);
  c.stroke();
  c.save();
  c.beginPath();
  c.roundRect(52, 52, 1156, 1656, 28);
  c.clip();
  const bg = c.createRadialGradient(630, 880, 30, 630, 880, 950);
  bg.addColorStop(0, '#e8edff');
  bg.addColorStop(0.22, '#8b9df4');
  bg.addColorStop(0.5, '#4a51b1');
  bg.addColorStop(0.76, '#172d79');
  bg.addColorStop(1, '#0b163e');
  c.fillStyle = bg;
  c.fillRect(52, 52, 1156, 1656);
  // Long tapered ribbons wrap around the central emblem, with paired highlights.
  c.translate(630, 880);
  for (let i = 0; i < 22; i++) {
    c.save();
    c.rotate((i * Math.PI * 2) / 22);
    const ribbon = c.createLinearGradient(0, -800, 0, 400);
    const colors = ['#7acbff', '#bacaff', '#a68cff', '#e1e8ff', '#5786e5'];
    ribbon.addColorStop(0, colors[i % 5] + '05');
    ribbon.addColorStop(0.48, colors[i % 5] + '99');
    ribbon.addColorStop(1, colors[i % 5] + '00');
    c.fillStyle = ribbon;
    c.beginPath();
    c.moveTo(-100, -1000);
    c.bezierCurveTo(790, -780, 600, -80, 140, 210);
    c.bezierCurveTo(570, -260, 360, -700, -100, -1000);
    c.fill();
    c.strokeStyle = colors[i % 5] + '65';
    c.lineWidth = i % 3 === 0 ? 5 : 2;
    c.beginPath();
    c.moveTo(-100, -1000);
    c.bezierCurveTo(790, -780, 600, -80, 140, 210);
    c.stroke();
    c.restore();
  }
  for (let i = 0; i < 72; i++) {
    const a = i * 2.399963,
      r = 310 + ((i * 137) % 590),
      x = Math.cos(a) * r,
      y = Math.sin(a) * r;
    c.fillStyle = i % 4 ? '#d5e7ff88' : '#ffffff';
    c.beginPath();
    c.arc(x, y, i % 4 ? 1.7 : 3, 0, Math.PI * 2);
    c.fill();
  }
  // A luminous orbital halo frames the actual Zeta mark instead of a ball.
  c.save();
  c.rotate(-0.48);
  c.scale(1, 0.72);
  c.strokeStyle = '#d2e9ff99';
  c.lineWidth = 8;
  c.beginPath();
  c.ellipse(0, 0, 388, 278, 0, 0, Math.PI * 2);
  c.stroke();
  c.restore();
  const glow = c.createRadialGradient(0, 0, 170, 0, 0, 355);
  glow.addColorStop(0, '#dfcaff88');
  glow.addColorStop(1, '#b5caff00');
  c.fillStyle = glow;
  c.fillRect(-360, -360, 720, 720);
  const ring = c.createLinearGradient(-250, -250, 250, 250);
  ring.addColorStop(0, '#ffffff');
  ring.addColorStop(0.3, '#b2d9ff');
  ring.addColorStop(0.6, '#8272d9');
  ring.addColorStop(1, '#e2f4ff');
  c.shadowColor = '#bacaff';
  c.shadowBlur = 35;
  c.fillStyle = ring;
  c.beginPath();
  c.arc(0, 0, 267, 0, Math.PI * 2);
  c.fill();
  c.shadowBlur = 0;
  c.fillStyle = '#050508';
  c.beginPath();
  c.arc(0, 0, 244, 0, Math.PI * 2);
  c.fill();
  if (logo) {
    c.save();
    c.beginPath();
    c.arc(0, 0, 237, 0, Math.PI * 2);
    c.clip();
    c.drawImage(logo, -235, -235, 470, 470);
    c.restore();
  }
  c.restore();
  // Matching lettering on both ends makes the back readable after a half turn.
  function wordmark(x, y, rotation) {
    c.save();
    c.translate(x, y);
    c.rotate(rotation);
    c.transform(1, 0, -0.1, 1, 0, 0);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 218px Arial, sans-serif';
    c.lineJoin = 'round';
    c.strokeStyle = '#081b55';
    c.lineWidth = 32;
    c.strokeText('ZETA', 4, 14);
    c.fillStyle = '#081b55';
    c.fillText('ZETA', 4, 14);
    c.strokeStyle = '#426cc3';
    c.lineWidth = 19;
    c.strokeText('ZETA', 0, 0);
    const ink = c.createLinearGradient(0, -100, 0, 100);
    ink.addColorStop(0, '#fff5a4');
    ink.addColorStop(0.45, '#ffe24a');
    ink.addColorStop(1, '#f0ac21');
    c.fillStyle = ink;
    c.fillText('ZETA', 0, 0);
    c.restore();
  }
  wordmark(630, 300, -0.09);
  wordmark(630, 1460, Math.PI - 0.09);
  c.strokeStyle = '#9fb6f2';
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(52, 52, 1156, 1656, 28);
  c.stroke();
  c.restore();
  return { clipped: false };
}
