// A traveller's chart of the roads out of the village. All distances on the sheet are
// in pen strokes on a 1024 by 768 canvas. Painted once, also in the room worker.
import { mulberry } from '../util';
import { canvasOf, ctx2d } from '../core/textures';

const INK = '#39291e', SEPIA = '#715034', VERMILION = '#913d25', VELLUM = '#efdaa9';

export function drawMap(c: CanvasRenderingContext2D, w: number, h: number): void {
  const roll = mulberry(9837);
  const jitter = (range: number) => (roll() * 2 - 1) * range;
  c.save();
  c.scale(w / 1024, h / 768);
  c.lineCap = c.lineJoin = 'round';

  function pen(path: Path2D, colour: string, width: number): void {
    c.strokeStyle = colour; c.lineWidth = width; c.stroke(path);
  }
  function draw(path: string, fill = '', colour = INK, width = 2): void {
    const p = new Path2D(path);
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (width) pen(p, colour, width);
  }
  function stroke(colour: string, width: number, ...pts: number[]): void {
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.strokeStyle = colour; c.lineWidth = width; c.stroke();
  }
  function wash(x: number, y: number, rx: number, ry: number, colour: string): void {
    c.save(); c.translate(x, y); c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, colour); g.addColorStop(1, colour.slice(0, 7) + '00');
    c.fillStyle = g; c.fillRect(-1, -1, 2, 2);
    c.restore();
  }

  c.fillStyle = '#c39c66'; c.fillRect(0, 0, 1024, 768);
  wash(510, 410, 815, 670, '#fff3cc');
  for (let i = 0; i < 120; i++) {
    const r = 16 + roll() * 145;
    wash(roll() * 1024, roll() * 768, r, r * 0.75, i % 3 ? '#faecca4d' : '#96522938');
  }
  c.save();
  c.beginPath(); c.rect(29, 29, 966, 710); c.clip();

  // The shore is inked in successive contours. Small horizontal strokes gather at the water's edge.
  const coast = new Path2D('M384 767 Q399 714 450 708 T548 676 Q557 665 538 662 T548 639 Q614 636 622 616 '
    + 'Q627 599 602 595 L566 594 Q535 577 582 566 Q619 552 636 559 Q682 570 682 537 '
    + 'Q685 515 713 516 L734 522 Q771 545 812 503 Q830 491 869 495 Q917 500 942 454 L1034 421 V788 H384Z');
  c.fillStyle = '#96aaa0'; c.fill(coast);
  c.save(); c.clip(coast);
  wash(816, 748, 435, 270, '#58848c');
  for (let i = 0; i < 750; i++) {
    const x = 366 + roll() * 650, y = 438 + roll() * 318;
    stroke(i % 3 ? '#f5eac345' : '#233f483b', 0.7 + roll(), x, y, x + 3 + roll() * 38, y + jitter(1));
  }
  for (const d of [51, 31, 18, 9]) {
    pen(coast, '#425651a8', d);
    pen(coast, '#c3c6a7', d - 2);
  }
  c.restore();
  pen(coast, INK, 2.6);

  // The banks gradually open into the bay, with gravel bars on the inside of bends.
  const river = new Path2D('M568 6 C547 91 673 85 664 152 Q661 177 688 196 C725 222 734 258 697 280 '
    + 'C684 293 664 292 650 306 Q620 332 631 368 C642 403 724 398 731 439 '
    + 'Q739 460 718 492 Q702 517 740 542 L689 545 Q711 532 695 514 Q686 501 701 473 '
    + 'C739 418 629 440 611 374 Q595 328 651 294 C670 280 704 275 705 246 '
    + 'C707 212 641 191 655 142 Q658 122 625 106 C580 80 539 63 559 5');
  c.fillStyle = '#699293'; c.fill(river); pen(river, '#42382a', 2.5);
  draw('M698 533 L733 536 L745 547 L690 550Z', '#89a49d', INK, 0);
  wash(710, 543, 47, 26, '#91a89f');
  draw('M658 155 Q657 179 687 202 M622 339 Q617 372 647 393 M665 408 Q704 416 719 432 '
    + 'M723 462 Q691 501 706 517 M699 532 L687 559 M724 526 L737 542', '', '#f5eac3', 2);
  draw('M616 366 Q620 392 650 403 M692 518 Q676 526 673 540 M721 512 Q723 523 753 528 '
    + 'M706 270 Q698 281 676 290', '', '#564632', 1.3);
  const fork = new Path2D('M297 152 Q300 233 383 241 C474 265 459 264 548 258 Q598 249 641 306');
  pen(fork, '#364744', 9); pen(fork, '#84a7a5', 5);
  // Stipple the lowlands in little crescents, leaving space between trails.
  for (let i = 0; i < 250; i++) {
    const x = roll() * 1024, y = roll() * 710;
    if (x > 552 && y > 478 || x > 395 && y > 630) continue;
    const length = 4 + roll() * 22;
    stroke('#70411f61', 1.2, x - length, y + 2, x, y + jitter(3), x + length, y + 1);
    stroke('#764e2e66', 1, x - 5, y + 5, x + 4, y + 4);
  }

  // Build ridges from a broken skyline. The hatching follows its slope, fading into the foothills.
  function peak(x: number, y: number, size: number): void {
    c.save(); c.translate(x, y); c.scale(size, size);
    const top = -90 + jitter(11);
    const crest = new Path2D();
    crest.moveTo(-96, 6);
    for (let i = -18; i <= 19; i++) {
      const t = i / 19;
      const height = top * (1 - Math.abs(t)) + Math.sin(t * 14) * 5 + jitter(6);
      crest.lineTo(i * 5, height);
    }
    const tint = c.createLinearGradient(0, top, 0, 16);
    tint.addColorStop(0, '#ffefc6'); tint.addColorStop(0.8, '#b6a382'); tint.addColorStop(1, '#dfc59900');
    c.fillStyle = tint; c.fill(crest);
    pen(crest, '#483429', 2.4);
    crest.lineTo(100, 12); crest.lineTo(-96, 12);
    c.clip(crest);
    draw('M0 -102 L-6 -73 L5 -62 L-8 -47 L-5 -42 L-17 -28 L-12 -26 L-43 8 L104 10 Z',
      '#63584a9c', SEPIA, 1.4);
    for (let i = 0; i < 50; i++) {
      const a = roll() * 90, b = -94 + a * 0.88 + roll() * 51;
      stroke('#35291eb5', 0.6 + roll() * 1.4, a, b, a - 10, b + 12, a - 9, b + 15,
        a - 20 - roll() * 11, b + 22 + roll() * 11);
    }
    for (let i = 0; i < 12; i++) {
      const a = -roll() * 65, b = -69 - a + jitter(17);
      stroke('#493323b5', 1.5, a, b, a - 7, b + 14, a - 14, b + 16, a - 29, b + 33);
    }
    c.restore();
    wash(x, y + 9, 121 * size, 37 * size, '#e4cea6ee');
  }
  for (const [x, y, size] of [[32, 111, 1.1], [172, 108, 0.9], [349, 110, 0.79], [429, 123, 0.74],
    [500, 149, 0.64], [114, 178, 1.24], [276, 180, 1.39], [364, 174, 0.82], [200, 201, 0.92],
    [55, 230, 0.98], [139, 227, 0.69], [396, 209, 0.52], [991, 96, 1.05], [938, 141, 0.69],
    [990, 380, 1.12], [905, 411, 0.93], [850, 432, 0.63], [961, 442, 0.69]]) peak(x, y, size);

  // A tree is a stroke of trunk with a fan of boughs. Paint the far banks of a wood first.
  function grove(x: number, y: number, rx: number, ry: number, n: number): void {
    wash(x, y, rx * 1.35, ry * 1.25, '#52603cbe');
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) * 2 / n - 1;
      const u = x + (Math.sqrt(1 - t * t) + 0.09) * jitter(rx), v = y + t * ry + jitter(8);
      const high = 10 + roll() * 32, lean = jitter(3);
      const green = ['#243a2c', '#59633d', '#495137', '#373e2c'][i % 4];
      stroke('#43341c99', 1.5, u - 6, v, u + 10, v + 1);
      stroke(INK, 1.7, u, v, u + lean, v - high);
      c.beginPath();
      for (let a = 0; a < 8; a++) {
        const reach = (a + 2) * high * (0.016 + roll() * 0.01);
        const start = u + lean * (1 - a / 9), at = v - high * (1 - a / 11);
        c.moveTo(start - reach, at + high * 0.14); c.lineTo(start, at);
        c.lineTo(start + reach, at + high * 0.15);
      }
      c.lineWidth = 1 + high / 22; c.strokeStyle = green; c.stroke();
      stroke('#ddd78caa', 1.2, u + lean - 1, v - high + 6, u - 4, v - high * 0.57);
    }
  }
  for (const [x, y, rx, ry, n] of [[65, 312, 116, 106, 171], [190, 343, 104, 73, 93],
    [105, 461, 155, 91, 146], [48, 582, 104, 68, 67], [78, 709, 157, 47, 66], [265, 587, 77, 48, 41],
    [250, 270, 59, 40, 26], [519, 174, 60, 35, 37], [915, 300, 94, 53, 53],
    [777, 411, 33, 40, 27], [447, 617, 83, 42, 37], [56, 198, 52, 29, 18]]) grove(x, y, rx, ry, n);

  // Hedges and furrows follow the contours of the rise beneath the palisade.
  for (const [x, y, angle, width, rows] of [[353, 523, -0.52, 64, 9], [447, 488, 0.2, 91, 11],
    [552, 421, -0.27, 51, 9], [300, 390, 0.44, 53, 7], [567, 516, -0.86, 54, 6],
    [333, 270, -0.43, 48, 6], [743, 319, 0.3, 55, 7], [261, 674, -0.26, 74, 9]]) {
    c.save(); c.translate(x, y); c.rotate(angle);
    wash(0, 0, width, rows * 5, '#b3974977');
    for (let j = 0; j <= rows; j++) {
      const u = (j - rows / 2) * 5;
      stroke('#6c572d94', j ? 1.3 : 2.6, -width / 2 + j, u, j, u - 4 + jitter(0.7), width / 2, u + 2);
    }
    c.restore();
  }
  for (let j = 0; j < 9; j++) {
    const a = j * 3.4;
    c.beginPath(); c.moveTo(317 - a, 373 + a); c.quadraticCurveTo(427, 441 + a, 576 + a, 366 + a);
    c.strokeStyle = '#5942227d'; c.lineWidth = 1.3; c.stroke();
  }
  grove(316, 351, 32, 40, 20); grove(566, 371, 27, 22, 14); grove(732, 153, 44, 31, 17);
  grove(650, 75, 24, 19, 7); grove(812, 449, 38, 20, 14);
  const trail = new Path2D('M34 555 C155 470 184 564 269 503 S366 447 446 392 '
    + 'M505 378 C561 352 537 321 594 293 S664 292 710 253 S765 204 845 185');
  pen(trail, '#ecd59f', 14); pen(trail, '#91422b', 4.5);
  c.setLineDash([4, 8]); pen(trail, VELLUM, 2); c.setLineDash([]);
  c.save(); c.translate(703, 259); c.rotate(-0.55);
  for (let i = -4; i <= 4; i++) {
    c.fillStyle = '#bb8854'; c.fillRect(i * 5 - 2, -10, 5, 20);
    c.strokeStyle = INK; c.lineWidth = 1.7; c.strokeRect(i * 5 - 2, -10, 5, 20);
  }
  c.restore();
  // The broken entrance to the Crypt, looking up the stair between its two piers.
  c.save(); c.translate(845, 168);
  wash(0, 5, 135, 55, '#876339b0');
  draw('M-109 17 L-79 3 L-72 -12 L-54 -15 L-45 -41 L45 -41 L71 -10 L86 -3 L97 10 L123 14',
    '#987e57', SEPIA);
  for (let i = 0; i < 37; i++) {
    const x = jitter(90), b = jitter(9) + Math.abs(x) / 7;
    stroke('#513921', 1.5, x, b - 10, x - 4, b, x - 14, b + 5);
  }
  for (const [dx, dy] of [[-74, -15], [-55, -23], [69, -12], [91, -5]]) {
    stroke(INK, 3, dx, dy - 18, dx, dy + 6);
    stroke(INK, 3, dx - 6, dy - 11, dx + 6, dy - 11);
  }
  draw('M-53 -7 V-58 L-36 -55 L-2 -87 L32 -61 L50 -64 V-5 Z', '#ab987a', INK, 3);
  draw('M-37 -51 L-1 -89 L37 -54 L34 -46 L-1 -76 L-35 -45 Z', '#5c5042');
  draw('M-25 -6 V-32 Q-25 -49 0 -62 Q25 -49 25 -32 V-6 Z', '#e4ce9e');
  draw('M-16 -4 V-31 Q-16 -44 0 -52 Q16 -44 16 -31 V-4 Z', INK);
  for (const side of [-1, 1]) {
    c.save(); c.scale(side, 1); c.translate(35, 0);
    draw('M-3 -3 V-15 L1 -19 V-64 L-3 -69 V-79 H4 V-74 H9 V-85 L16 -88 V-76 H22 V-66 L17 -61 V-17 L21 -14 V-3 Z', '#cfb686');
    draw('M10 -72 L17 -65 V-17 L21 -14 V-3 H11 Z', '#574739', INK, 1);
    for (let j = -63; j < -12; j += 8) stroke(SEPIA, 1.4, 1, j, 13, j + 1);
    stroke(INK, 4, 7, -54, 7, -43);
    c.restore();
  }
  for (let i = 0; i < 6; i++) {
    const x = 17 + i * 3, y = i * 5 - 7;
    stroke(VELLUM, 5, -x, y, x, y); stroke(INK, 2.2, -x, y + 2, x, y + 2);
  }
  c.restore();

  // The settlement is seen from above the south gate, with a watchtower above the tiled roofs.
  c.save(); c.translate(449, 368);
  wash(3, 6, 152, 76, '#695133e6');
  draw('M-109 -21 Q-35 -96 80 -55 L112 -10 L76 18 L14 46 L-63 31 Z', '#987847');
  function house(x: number, y: number, scale: number): void {
    c.save(); c.translate(x, y); c.scale(scale, scale);
    draw('M-18 1 V-18 L-7 -32 L18 -23 V-6 L-1 3 Z', '#f1d59a');
    draw('M-1 3 V-15 L18 -23 V-6 Z', '#866040');
    draw('M-21 -16 L-8 -35 L11 -42 L23 -23 L-1 -15 L-9 -29 L-17 -16 Z',
      roll() < 0.6 ? '#944829' : '#684736');
    stroke('#e2ac72', 1.8, -6, -32, 10, -38);
    stroke(INK, 4, -10, 0, -10, -8);
    stroke(INK, 2.5, -9, -15, -9, -18);
    for (let j = 3; j < 17; j += 6) stroke(INK, 2, j, -9 - j / 3, j, -5 - j / 3);
    c.restore();
  }
  for (const [x, y] of [[-56, -43], [-33, -44], [31, -49], [54, -44], [-76, -28], [5, -28], [67, -27]]) {
    house(x, y, 0.75 + roll() * 0.38);
  }
  function tower(x: number, y: number, high: number, r: number): void {
    c.save(); c.translate(x, y);
    c.scale(r / 14, high / 50);
    draw('M-13 0 L-11 -45 L11 -45 L13 0 Q0 6 -13 0', '#f4d99f');
    draw('M4 2 L3 -44 H11 L13 0 Z', '#715039', INK, 1);
    draw('M-17 -42 L0 -74 L17 -42 Q0 -36 -17 -42 Z', '#833c25');
    draw('M0 -73 L6 -41 L16 -42 Z', INK, INK, 1);
    stroke(INK, 3, -4, -33, -4, -26);
    for (let i = 0; i < 10; i++) {
      const u = jitter(7), v = -18 + jitter(15);
      stroke('#66442baa', 1.3, u, v, u + 4, v + 0.5);
    }
    c.restore();
  }
  tower(-12, -25, 71, 22);
  stroke(INK, 2, -12, -128, -12, -156);
  draw('M-12 -155 Q-1 -159 8 -153 T31 -154 Q16 -141 6 -144 T-12 -142 Z', VERMILION, INK, 1.5);
  for (const [x, y] of [[-47, -14], [23, -16], [50, -6], [-22, 0], [8, 2]]) house(x, y, 1.1);
  draw('M-106 -26 L-60 -6 L-6 5 L56 -6 L106 -32 L105 -8 L57 20 L-6 32 L-60 19 L-106 -2Z',
    '#d3af78', INK, 3);
  stroke(INK, 4, -106, -21, -60, -1, -6, 10, 56, -1, 106, -27);
  for (let i = 0; i < 70; i++) {
    const x = jitter(96), v = 19 + jitter(7) - Math.abs(x) * 0.29;
    stroke('#7a543b', 1.2, x, v, x + 5, v);
  }
  for (const [x, y] of [[-103, -2], [-59, 19], [57, 19], [104, -8]]) tower(x, y, 40, 12);
  draw('M-28 30 V-6 H-21 V-1 H-14 V-6 H-6 V-1 H2 V-6 H10 V-1 H18 V-6 H24 V30 Z', '#edcc92');
  draw('M-14 31 V17 Q-3 -2 9 17 V31Z', INK);
  c.restore();

  // A small square-rigger gives the open water a scale.
  c.save(); c.translate(701, 692); c.rotate(-0.09);
  for (let i = 0; i < 17; i++) {
    const x = jitter(53), y = roll() * 10;
    stroke('#324141ac', 1.5, x, y, x + roll() * 26, y + 1);
  }
  draw('M-65 -26 Q-9 -11 59 -26 L44 -5 Q3 4 -40 -4Z', '#70452e', INK, 3);
  stroke('#d7b375', 2, -52, -18, 8, -10, 46, -16);
  for (const [x, size] of [[-29, 0.72], [13, 1]]) {
    c.save(); c.translate(x, -17); c.scale(size, size);
    stroke(INK, 3, 0, 0, 0, -94);
    stroke(INK, 1, -32, 3, 0, -83, 37, 1);
    draw('M0 -94 Q-21 -101 -35 -89 Q-20 -93 0 -85Z', VERMILION, INK, 1);
    draw('M-21 -73 Q-14 -60 -24 -47 L25 -51 Q32 -67 16 -76Z', '#e8d3a6');
    draw('M-29 -43 Q-16 -26 -31 -11 Q-8 -20 23 -9 Q42 -21 27 -46Z', '#f2e1b8');
    for (let j = 0; j < 5; j++) stroke('#857153', 1, 20 - j * 2, -13 - j, 29, -24 - j * 2);
    c.restore();
  }
  c.restore();
  // Rhumb lines, compass and the lettering are drawn over the wash.
  c.save(); c.translate(887, 615);
  for (let i = 0; i < 16; i++) {
    stroke('#502d2080', 1, 0, -75, 0, -300);
    c.rotate(Math.PI / 8);
  }
  for (const r of [55, 60, 69, 73]) {
    c.beginPath(); c.arc(0, 0, r, 0, 2 * Math.PI);
    c.lineWidth = r === 60 ? 3 : 1; c.strokeStyle = INK; c.stroke();
  }
  for (let i = 0; i < 64; i++) {
    stroke(INK, 1.5, 0, -69, 0, i % 4 ? -65 : -59);
    c.rotate(Math.PI / 32);
  }
  for (const [n, r, d, colour] of [[16, 46, 5, INK], [8, 59, 8, INK], [4, 86, 11, VERMILION]] as const) {
    for (let i = 0; i < n; i++) {
      draw('M0 0 L-' + d + ' -16 L0 -' + r + ' Z', colour, INK, 1.5);
      draw('M0 0 L' + d + ' -16 L0 -' + r + ' Z', VELLUM, INK, 1.5);
      c.rotate(2 * Math.PI / n);
    }
  }
  c.restore();
  function name(text: string, x: number, y: number, size: number, angle = 0): void {
    c.save(); c.translate(x, y); c.rotate(angle);
    c.textAlign = 'center'; c.font = 'italic bold ' + size + 'px Georgia, "Times New Roman", serif';
    c.strokeStyle = '#f5e5bbda'; c.lineWidth = 5; c.strokeText(text, 0, 0);
    c.fillStyle = '#37251a'; c.fillText(text, 0, 0);
    c.restore();
  }
  name('Thornwood', 194, 483, 40, -0.14);
  name('The Crypt', 861, 227, 34, -0.06);
  name('The Village', 469, 457, 38, -0.06);
  name('N', 887, 521, 22);
  c.restore();

  // The ruling, fold marks and uneven stock belong to the whole sheet, including the ink.
  for (const d of [16, 22, 29]) {
    c.strokeStyle = INK; c.lineWidth = d === 22 ? 4 : 1.7;
    c.strokeRect(d, d, 1024 - 2 * d, 768 - 2 * d);
  }
  for (const x of [256, 512, 768]) {
    const fold = c.createLinearGradient(x - 18, 0, x + 15, 0);
    fold.addColorStop(0, '#64392000'); fold.addColorStop(0.53, '#6439204a');
    fold.addColorStop(0.56, '#fff8d872'); fold.addColorStop(1, '#fff8d800');
    c.fillStyle = fold; c.fillRect(x - 18, 0, 33, 768);
  }
  const grain = canvasOf(256), ctx = ctx2d(grain);
  const paper = ctx.createImageData(256, 256);
  for (let i = 0; i < paper.data.length; i += 4) {
    const k = roll() < 0.5 ? 242 : 19;
    paper.data[i] = k; paper.data[i + 1] = k; paper.data[i + 2] = k;
    paper.data[i + 3] = roll() ** 2 * 37;
  }
  ctx.putImageData(paper, 0, 0);
  c.fillStyle = c.createPattern(grain, 'repeat')!;
  c.fillRect(0, 0, 1024, 768);
  c.restore();
}
