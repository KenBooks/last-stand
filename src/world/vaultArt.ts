// The vault's blind tooling and gilt. The same star, pearls and curled leaves recur inside the binding.
import { LitMaterial } from '../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry } from '../util';

type Face = 'binding' | 'lock' | 'lining' | 'velvet';
const finishes = new Map<Face, LitMaterial>();

export function finish(face: Face): LitMaterial {
  const made = finishes.get(face);
  if (made) return made;
  const canvas = canvasOf(face === 'velvet' || face === 'lining' ? 256 : 512), c = ctx2d(canvas);
  const cover = face === 'binding', steel = face === 'lock';
  const rng = mulberry(2388);
  c.translate(canvas.width / 2, canvas.height / 2);
  c.scale(canvas.width / 512, canvas.height / 512);
  const ground = c.createRadialGradient(-74, -88, 30, 0, 0, 327);
  ground.addColorStop(0, cover ? '#33716a' : steel ? '#8796a4' : '#c35059');
  ground.addColorStop(1, cover ? '#061a22' : steel ? '#182335' : '#33091a');
  c.fillStyle = ground;
  c.fillRect(-256, -256, 512, 512);
  const gold = c.createLinearGradient(-200, -250, 200, 250);
  ['#8e5724', '#ffe9a1', '#bc7831', '#fff2b0', '#d99b4b'].forEach((colour, i) => gold.addColorStop(i / 4, colour));
  const dark = '#180e0d';
  function stroke(w: number, ink: string | CanvasGradient = gold) {
    c.strokeStyle = ink;
    c.lineWidth = w;
    c.stroke();
  }
  function ring(r: number, w: number, ink: string | CanvasGradient = gold) {
    c.beginPath();
    c.arc(0, 0, r, 0, 2 * Math.PI);
    stroke(w, ink);
  }
  function repeat(n: number, draw: (i: number) => void) {
    for (let i = 0; i < n; i++) {
      c.save();
      c.rotate(i * 2 * Math.PI / n);
      draw(i);
      c.restore();
    }
  }

  if (cover || steel) {
    for (const r of [249, 237, 222, 216]) {
      c.beginPath();
      c.roundRect(-r, -r, r * 2, r * 2, r < 230 ? 38 : 6);
      stroke(8, '#140e0d99');
      stroke(r === 237 ? 5 : 2);
    }
    repeat(4, () => {
      c.fillStyle = gold;
      for (let x = -196; x <= 196; x += 14) c.fillRect(x - 2, -231, 4, 4);
      c.translate(-212, -212);
      for (let j = 0; j < 2; j++) {
        c.beginPath();
        c.moveTo(14, 16);
        c.bezierCurveTo(46, 63, 121, -17, 142, 23);
        c.bezierCurveTo(158, 56, 102, 60, 112, 32);
        c.bezierCurveTo(117, 21, 134, 29, 126, 37);
        c.moveTo(40, 32);
        c.bezierCurveTo(103, 33, 91, 89, 62, 72);
        c.bezierCurveTo(43, 61, 68, 39, 74, 58);
        stroke(6, dark);
        stroke(3);
        c.beginPath();
        c.moveTo(17, 23);
        c.quadraticCurveTo(56, 38, 50, 83);
        c.quadraticCurveTo(41, 46, 17, 23);
        c.fill();
        c.transform(0, 1, 1, 0, 0, 0);
      }
      c.rotate(Math.PI / 4);
      c.fillRect(109, -5, 10, 10);
    });
  }
  if (cover) {
    c.scale(1.12, 1);
    repeat(4, () => {
      c.beginPath();
      c.moveTo(-70, -136);
      c.quadraticCurveTo(-31, -125, 0, -192);
      c.quadraticCurveTo(31, -125, 70, -136);
      stroke(9, dark);
      stroke(4);
    });
    ring(145, 12, '#0b2028');
    for (const r of [149, 140, 120, 115, 87, 83]) ring(r, r === 140 ? 4 : 2);
    repeat(80, i => {
      c.fillStyle = gold;
      c.beginPath();
      c.arc(0, 130, i % 5 ? 2 : 5, 0, 2 * Math.PI);
      c.fill();
    });
    repeat(16, i => {
      const h = i % 2 ? 71 : i % 4 ? 103 : 131;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(0, -h);
        c.lineTo(19 * side, -30);
        c.lineTo(0, 0);
        c.closePath();
        c.fillStyle = side > 0 ? '#a26929' : '#ffe89d';
        c.fill();
        stroke(1.6, dark);
      }
    });
  } else if (steel) {
    ring(188, 24, '#1d1d24');
    ring(166, 37, '#111724');
    for (const r of [195, 187, 144, 132, 70]) ring(r, 3);
    repeat(80, i => {
      c.fillStyle = '#ffe4a0';
      c.fillRect(-1.5, -184, 3, i % 5 ? 9 : 27);
      if (i % 5 === 0) return;
      c.fillStyle = '#c7d4e588';
      c.fillRect(-1, -129, 2, 54);
    });
    repeat(16, i => {
      c.rotate(Math.PI / 16);
      c.fillStyle = '#ffebbb';
      c.font = 'bold 19px Georgia, serif';
      c.textAlign = 'center';
      c.fillText(String(i + 1), 0, -153);
    });
  } else if (face === 'lining') {
    // Blind-stamped endpaper. Keep this quiet behind the gold of the salver.
    c.fillStyle = '#122830';
    c.fillRect(-256, -256, 512, 512);
    for (let x = -256; x <= 256; x += 64) {
      for (let y = -256; y <= 256; y += 64) {
        c.beginPath();
        c.moveTo(x - 32, y);
        c.lineTo(x, y - 32);
        c.lineTo(x + 32, y);
        c.lineTo(x, y + 32);
        c.closePath();
        stroke(4, '#1b3942');
        c.fillStyle = '#826039';
        c.fillRect(x - 3, y - 3, 6, 6);
      }
    }
    for (const r of [245, 231, 223]) {
      c.beginPath();
      c.roundRect(-r, -r, r * 2, r * 2, 14);
      stroke(4, '#ae8543');
    }
  } else {
    // Tufted wine velvet, darker under the rim of the medal.
    for (const side of [-1, 1]) {
      c.beginPath();
      for (let i = -488; i <= 488; i += 47) {
        c.moveTo(i - 256, -256 * side);
        c.lineTo(i + 256, 256 * side);
      }
      stroke(5, '#41091c77');
      stroke(1, '#eb8a8177');
    }
    ring(241, 5);
    c.setLineDash([5, 5]);
    ring(232, 2);
    c.scale(1, 0.885);
    const shade = c.createRadialGradient(0, 0, 180, 0, 0, 212);
    shade.addColorStop(0, '#210611');
    shade.addColorStop(1, '#39051600');
    c.fillStyle = shade;
    c.fillRect(-216, -216, 432, 432);
  }
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const d = (rng() - 0.5) * (steel ? 22 : 32);
    for (let j = 0; j < 3; j++) data[i + j] += d;
  }
  c.putImageData(pixels, 0, 0);
  const mat = new LitMaterial({ map: textureFromCanvas(canvas), roughness: steel ? 0.42 : 0.73, metalness: steel ? 0.46 : 0.08 });
  finishes.set(face, mat);
  return mat;
}
