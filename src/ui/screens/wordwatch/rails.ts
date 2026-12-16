// Brass edging for the camera bar and the turn prompt. The widths are
// independent of the board print so neither rail can move a card's hit area.
import type { Painted } from '../../kit/sheet';

function metal(c: CanvasRenderingContext2D, h: number) {
  const edge = c.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of [[0, '#fff0ae'], [.28, '#c69552'], [.57, '#79502e'], [.9, '#edc479'], [1, '#996137']] as const)
    edge.addColorStop(at, color);
  return edge;
}

function gem(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.save();
  c.translate(x, y);
  c.rotate(Math.PI / 4);
  c.fillStyle = '#89522a';
  c.fillRect(-r, -r, 2 * r, 2 * r);
  c.fillStyle = '#ffda91';
  c.beginPath(); c.moveTo(-r, r); c.lineTo(-r, -r); c.lineTo(r, -r); c.fill();
  c.fillStyle = '#ffeeb5';
  c.fillRect(-.45 * r, -.45 * r, .9 * r, .9 * r);
  c.restore();
}

export function headerTrim(): Painted {
  return { key: 'watch-header', shared: true, size: [1800, 120], paint(c) {
    const night = c.createLinearGradient(0, 0, 0, 120);
    night.addColorStop(0, '#1c2a35');
    night.addColorStop(.52, '#111e2a');
    night.addColorStop(1, '#07101a');
    c.fillStyle = night; c.fillRect(0, 0, 1800, 120);
    c.fillStyle = '#6e5133'; c.fillRect(0, 111, 1800, 1);
    const gold = c.createLinearGradient(0, 0, 1800, 0);
    for (const [i, color] of ['#976238', '#ecbd73', '#74502f', '#ffe3a3', '#74502f', '#ecbd73', '#976238'].entries())
      gold.addColorStop(i / 6, color);
    c.fillStyle = gold; c.fillRect(0, 116, 1800, 3);
    for (const x of [585, 1215]) {
      c.beginPath(); c.moveTo(x - 70, 111); c.lineTo(x, 108); c.lineTo(x + 70, 111); c.fill();
      gem(c, x, 111, 5);
    }
  } };
}

export function turnFrame(element: Element, width: number, height: number): Painted {
  const moon = element.classList.contains('moon'), sun = element.classList.contains('sun');
  const w = Math.round(160 * width / Math.max(height, 1)), h = 160;
  return { key: 'watch-turn-' + w + moon + sun, shared: true, size: [w, h], paint(c) {
    const rim = metal(c, h);
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#263541'); bg.addColorStop(.55, '#15222e'); bg.addColorStop(1, '#0a131c');
    const light = c.createLinearGradient(0, 0, 280, 0);
    light.addColorStop(0, moon ? '#3467ae99' : sun ? '#a9422099' : '#a3723999');
    light.addColorStop(1, '#17202b00');
    for (const s of [2, 9]) {
      const k = 18 - s / 2;
      c.beginPath(); c.moveTo(s + k, s); c.lineTo(w - s - k, s); c.lineTo(w - s, s + k);
      c.lineTo(w - s, h - s - k); c.lineTo(w - s - k, h - s); c.lineTo(s + k, h - s);
      c.lineTo(s, h - s - k); c.lineTo(s, s + k); c.closePath();
      if (s === 2) { c.fillStyle = bg; c.fill(); c.fillStyle = light; c.fill(); }
      c.lineWidth = s === 2 ? 4 : 1.2; c.strokeStyle = rim; c.stroke();
    }
    for (const x of [0, w]) for (const y of [0, h]) {
      c.save(); c.translate(x, y); c.scale(x ? -1 : 1, y ? -1 : 1);
      c.fillStyle = rim;
      c.beginPath(); c.moveTo(6, 46); c.quadraticCurveTo(6, 7, 50, 6);
      c.quadraticCurveTo(15, 15, 6, 46); c.fill();
      gem(c, 17, 17, 5);
      c.restore();
    }
    for (const x of [9, w - 9]) gem(c, x, h / 2, 5);
  } };
}
