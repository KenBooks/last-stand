// The innkeeper's chart. The same two routes and red crosses as the party marked on the old map.
import { mulberry } from '../util';
import { DISPLAY, parchment } from './rooms';

const INK = '#492b1d', RED = '#9c301d', PAPER = '#f1d29a';

export function drawMap(c: CanvasRenderingContext2D, w: number, h: number): void {
  const rng = mulberry(5247);
  parchment(c, w, h, 13);
  c.save();
  c.scale(w / 512, h / 384);
  c.lineJoin = c.lineCap = 'round';
  function line(colour: string, width: number): void {
    c.strokeStyle = colour; c.lineWidth = width; c.stroke();
  }
  function shape(fill: string, ...points: number[]): void {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.closePath();
    c.fillStyle = fill; c.fill();
  }
  function ring(x: number, y: number, r: number): void {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
  }
  c.beginPath(); c.rect(17, 17, 478, 350); c.clip();

  // Parallel pen strokes on the shadowed faces of the hills.
  function ridge(x: number, y: number, size: number): void {
    c.save(); c.translate(x, y); c.scale(size, size);
    shape('#c59860', -39, 0, -15, -24, -10, -24, 0, -42, 15, -21, 20, -20, 38, 0);
    line(INK, 2);
    shape('#eed29a', -37, -1, -14, -23, -9, -23, 0, -40, -3, -20, 4, -16, -9, -1);
    for (let i = 0; i < 6; i++) {
      const u = i * 4;
      c.beginPath(); c.moveTo(u, -33 + u); c.lineTo(u + 9, -19 + u * 0.78); line('#79502f', 1.7);
    }
    shape('#fff0cf', -9, -25, 0, -41, 12, -23, 3, -28, 0, -23, -3, -30);
    c.restore();
  }
  for (let i = 0; i < 7; i++) ridge(149 + 29 * i, 63 + rng() * 23, 0.65 + rng() * 0.42);
  for (let i = 0; i < 4; i++) ridge(168 + 44 * i, 93 + rng() * 9, 0.8 + rng() * 0.42);
  for (let i = 0; i < 4; i++) ridge(393 + i * 33, 278 + rng() * 13, 0.7 + rng() * 0.5);

  // The river winds round the town, with fine lines of ink along both banks.
  c.beginPath(); c.moveTo(369, 4);
  c.bezierCurveTo(329, 58, 407, 98, 351, 158);
  c.bezierCurveTo(293, 222, 420, 232, 321, 279);
  c.bezierCurveTo(268, 305, 254, 275, 205, 390);
  for (const [colour, width] of [[INK, 23], [PAPER, 20], ['#355458', 16], ['#659596', 12], ['#abc6ab', 3]] as const) {
    line(colour, width);
  }
  for (let i = 0; i < 128; i++) {
    const x = 22 + rng() * 457, y = 102 + rng() * 245;
    c.fillStyle = '#60371f55'; c.fillRect(x, y, 2 + rng() * 6, 1.3);
  }

  function pine(x: number, y: number, height: number): void {
    c.save(); c.translate(x, y); c.scale(height / 32, height / 32);
    c.fillStyle = INK; c.fillRect(-1.5, -9, 3, 10);
    shape(rng() < 0.5 ? '#465437' : '#64703e', -11, -5, -5, -14, -8, -14, -3, -22, -5, -22,
      0, -33, 6, -21, 4, -21, 9, -13, 6, -13, 12, -5);
    line('#373720', 1.6);
    shape('#adb066', -8, -7, -1, -23, -2, -9);
    c.restore();
  }
  for (let row = 0; row < 7; row++) {
    for (let j = 0; j < 8 - Math.abs(row - 3); j++) {
      pine(30 + j * 18 + rng() * 8, 143 + row * 24 + rng() * 12, 20 + rng() * 16);
    }
  }
  for (let i = 0; i < 15; i++) pine(377 + (i % 5) * 23 + rng() * 8, 184 + Math.floor(i / 5) * 20 + rng() * 16, 20 + rng() * 17);
  for (let i = 0; i < 7; i++) pine(139 + i * 14, 321 + rng() * 27, 20 + rng() * 15);

  // An old cart track, a plank bridge and the party's trail over them.
  c.beginPath(); c.moveTo(77, 297); c.bezierCurveTo(145, 310, 154, 204, 246, 210);
  c.bezierCurveTo(300, 213, 334, 106, 420, 120);
  line('#935e35', 13); line('#f7db9f', 10);
  c.save(); c.translate(373, 128); c.rotate(-0.29);
  for (let i = -3; i <= 3; i++) {
    c.fillStyle = '#ce9559'; c.fillRect(6 * i - 3, -11, 6, 22);
    c.strokeStyle = INK; c.lineWidth = 1.4; c.strokeRect(6 * i - 3, -11, 6, 22);
  }
  c.restore();
  c.setLineDash([6, 6]); line(RED, 3.5); c.setLineDash([]);

  // Gabled roofs inside the palisade. Towers flank the open gate.
  c.beginPath(); c.ellipse(246, 179, 68, 46, 0, 0, Math.PI * 2);
  c.fillStyle = '#bf995f'; c.fill(); line(INK, 6);
  c.setLineDash([3, 5]); line('#f5d693', 4); c.setLineDash([]);
  for (const [x, y, n] of [[217, 164, 12], [272, 158, 12], [246, 158, 19], [200, 185, 10],
    [227, 188, 13], [262, 183, 12], [289, 182, 10], [248, 205, 15], [208, 211, 10], [283, 214, 10]]) {
    c.fillStyle = PAPER; c.fillRect(x - n, y - n, 2 * n, 1.4 * n);
    c.lineWidth = 2; c.strokeRect(x - n, y - n, 2 * n, 1.4 * n);
    shape(RED, x - n - 4, y - n, x, y - n * 2.35, x + n + 4, y - n); line(INK, 2);
    c.fillStyle = INK; c.fillRect(x - 3, y - n * 0.5, 6, n * 0.9);
  }
  // The dark stair into the Crypt.
  shape(INK, 417, 40, 423, 40, 423, 45, 429, 45, 429, 49, 423, 49, 423, 57, 417, 57,
    417, 49, 411, 49, 411, 45, 417, 45);
  shape('#ae9672', 399, 106, 399, 76, 420, 58, 441, 76, 441, 106); line(INK, 3);
  shape(INK, 387, 78, 420, 49, 453, 78, 442, 78, 420, 60, 398, 78);
  c.beginPath(); c.arc(420, 90, 10, Math.PI, 2 * Math.PI); c.lineTo(430, 105); c.lineTo(410, 105);
  c.fillStyle = INK; c.fill();
  for (let i = 0; i < 3; i++) c.fillRect(405 - i * 4, 105 + i * 5, 30 + i * 8, 3);
  for (const [x, y] of [[77, 297], [420, 125]]) {
    c.beginPath(); c.moveTo(x - 10, y - 10); c.lineTo(x + 10, y + 10);
    c.moveTo(x - 10, y + 10); c.lineTo(x + 10, y - 10); line(PAPER, 9); line(RED, 5);
  }

  c.save(); c.translate(70, 69);
  ring(0, 0, 34); line(INK, 2);
  ring(0, 0, 29); c.setLineDash([1, 4]); line(RED, 3); c.setLineDash([]);
  for (let i = 0; i < 8; i++) {
    const tip = i % 2 ? -23 : -44;
    shape(INK, 0, 0, -7, -10, 0, tip);
    shape(RED, 0, 0, 7, -10, 0, tip);
    c.rotate(Math.PI / 4);
  }
  ring(0, 0, 5); c.fillStyle = PAPER; c.fill(); line(INK, 2);
  c.restore();

  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '700 23px ' + DISPLAY;
  for (const [x, y, width, title] of [[104, 337, 133, 'Thornwood'], [425, 149, 91, 'Crypt'],
    [243, 250, 111, 'Village']] as const) {
    const l = x - width / 2, r = x + width / 2;
    for (const end of [l, r]) {
      const d = end === l ? -1 : 1;
      shape('#b16a38', end, y - 11, end + d * 17, y - 9, end + d * 10, y + 3, end + d * 17, y + 17, end, y + 13);
      line(INK, 2);
    }
    c.fillStyle = PAPER; c.fillRect(l, y - 15, width, 30);
    c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(l, y - 15, width, 30);
    c.fillStyle = INK; c.fillText(title, x, y + 1, width - 9);
  }
  // The inn's mark, sealed in wax below the hills.
  c.fillStyle = INK; c.font = 'italic 700 19px Georgia, serif';
  c.fillText('Ember & Oak', 362, 329, 115);
  c.beginPath(); c.moveTo(307, 344); c.quadraticCurveTo(365, 336, 420, 344); line(RED, 2);
  c.save(); c.translate(455, 328); c.rotate(0.35);
  ring(0, 0, 25); c.fillStyle = RED; c.fill(); line(INK, 2);
  ring(0, 0, 20); line('#da7941', 2);
  shape(PAPER, 0, -16, 5, -10, 4, -5, 11, -8, 11, -2, 6, 2, 12, 4, 9, 9, 2, 11, 1, 16,
    -1, 16, -2, 11, -9, 9, -12, 4, -6, 2, -11, -2, -11, -8, -4, -5, -5, -10);
  c.beginPath(); c.moveTo(0, 12); c.lineTo(0, -7); line(RED, 2);
  c.restore();
  // Old folds catch light on one edge.
  for (const x of [128, 256, 384]) {
    const fold = c.createLinearGradient(x - 10, 0, x + 10, 0);
    fold.addColorStop(0, '#52271300'); fold.addColorStop(0.46, '#52271338');
    fold.addColorStop(0.5, '#fff8d854'); fold.addColorStop(1, '#fff8d800');
    c.fillStyle = fold; c.fillRect(x - 10, 17, 20, 350);
  }
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(9, 9, w - 18, h - 18);
  c.lineWidth = 2; c.strokeRect(16, 16, w - 32, h - 32);
  c.setLineDash([12, 12]); c.lineWidth = 5; c.strokeStyle = RED; c.strokeRect(12, 12, w - 24, h - 24);
  c.setLineDash([]);
}
