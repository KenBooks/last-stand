// A repeat of offset lozenges woven with four leaves around a gold grain. Both Odos share one 256 px swatch.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from '../../engine/api/index.ts';
import { mulberry } from '../../util';

let brocade: CanvasTexture | undefined;

export function odoBrocade(): CanvasTexture {
  if (brocade) return brocade;
  const cloth = document.createElement('canvas');
  cloth.width = cloth.height = 256;
  const g = cloth.getContext('2d')!;
  g.fillStyle = '#195257';
  g.fillRect(0, 0, 256, 256);
  for (let x = 0; x <= 4; x++) for (let y = 0; y <= 4; y++) {
    if ((x + y) % 2) continue;
    g.save();
    g.translate(x * 64, y * 64);
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(0, -60);
      g.bezierCurveTo(9, -39, 39, -9, 60, 0);
      g.lineWidth = 3;
      g.strokeStyle = '#498888';
      g.stroke();
      g.beginPath();
      g.moveTo(0, -8);
      g.quadraticCurveTo(15, -27, 0, -44);
      g.quadraticCurveTo(-15, -27, 0, -8);
      g.fillStyle = '#337777';
      g.fill();
      g.beginPath();
      g.moveTo(0, -10);
      g.quadraticCurveTo(0, -32, 0, -34);
      g.strokeStyle = '#1c5559';
      g.stroke();
      g.rotate(Math.PI / 2);
    }
    g.rotate(Math.PI / 4);
    g.fillStyle = '#c69750';
    g.fillRect(-4, -4, 8, 8);
    g.restore();
  }
  const rand = mulberry(317);
  for (let i = 0; i < 8000; i++) {
    g.fillStyle = rand() < 0.5 ? 'rgba(6,25,21,.18)' : 'rgba(199,218,180,.09)';
    g.fillRect(rand() * 256, rand() * 256, 3, 1);
  }
  brocade = new CanvasTexture(cloth);
  brocade.colorSpace = SRGBColorSpace;
  brocade.wrapS = brocade.wrapT = RepeatWrapping;
  return brocade;
}
