// The rings and drying checks on cross-cut oak, shared by the camp seats and the inn's firewood.
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';

export function endGrain() {
  const canvas = canvasOf(256), c = ctx2d(canvas);
  c.fillStyle = '#bc8955';
  c.fillRect(0, 0, 256, 256);
  c.translate(119, 134);
  for (let i = 1; i < 32; i++) {
    c.beginPath();
    for (let j = 0; j <= 96; j++) {
      const a = j * Math.PI / 48;
      const r = (4.9 * i + Math.sin(i * 1.3)) * (1 + 0.036 * Math.sin(a * 3) + 0.019 * Math.cos(a * 7 + i * 0.2));
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.96);
    }
    c.strokeStyle = i % 4 ? '#75432b88' : '#ebbb80';
    c.lineWidth = 1.2 + 0.6 * Math.cos(i);
    c.stroke();
  }
  for (const angle of [0.2, 1.7, 3.1, 3.6, 5.4]) {
    c.save();
    c.rotate(angle);
    c.fillStyle = '#59341e';
    c.beginPath();
    c.moveTo(154, -3); c.lineTo(97, 1); c.lineTo(76, -3);
    c.lineTo(55 + Math.sin(angle * 4) * 36, -2); c.lineTo(97, 3); c.lineTo(154, 4);
    c.fill();
    c.restore();
  }
  return textureFromCanvas(canvas);
}
