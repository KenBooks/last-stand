// The party cards' drawings (`partyPanel.ts`): the healed card's breathing light, the bust drawn while a portrait
// loads or where there's none, the class's icon over the portrait's corner and the + over a healed card's portrait.

/** The card's breathing light: a band across the bar, clear at both ends. */
export function paintMend(w: number, h: number) {
  return (c: CanvasRenderingContext2D): void => {
    const band = c.createLinearGradient(0, 0, w, 0);
    band.addColorStop(0, 'rgba(76,255,106,0)');
    band.addColorStop(0.5, 'rgba(76,255,106,.85)');
    band.addColorStop(1, 'rgba(76,255,106,0)');
    c.fillStyle = band;
    c.fillRect(0, 0, w, h);
  };
}

/** A card's picture while its portrait loads, or where it has none: a head and shoulders in greys on a dark field, as
 *  the class's outline has it (`classOutlines.ts`'s plain bust, drawn at `side` px). */
export function paintBust(side: number) {
  return (c: CanvasRenderingContext2D): void => {
    const unit = side / 36;
    c.fillStyle = '#1b1a21';
    c.fillRect(0, 0, side, side);
    c.fillStyle = '#6c6c74';
    c.strokeStyle = '#b4b4bc';
    c.lineWidth = 0.9 * unit;
    c.beginPath();
    c.moveTo(7 * unit, side);
    c.bezierCurveTo(7 * unit, 28 * unit, 13 * unit, 24.5 * unit, 18 * unit, 24.5 * unit);
    c.bezierCurveTo(23 * unit, 24.5 * unit, 29 * unit, 28 * unit, 29 * unit, side);
    c.closePath();
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(18 * unit, 15 * unit, 6.5 * unit, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  };
}

/** A class's mark, drawn in a unit square: the warrior's hammer, the ranger's bow and arrow, the mage's staff. */
const CLASS_MARKS: Record<string, (c: CanvasRenderingContext2D) => void> = {
  warrior: (c) => {
    line(c, 0.22, 0.8, 0.6, 0.42, 0.13, 'round');
    line(c, 0.44, 0.2, 0.8, 0.56, 0.28, 'butt');
  },
  ranger: (c) => {
    c.beginPath();
    c.arc(0.14, 0.5, 0.42, -Math.PI * 0.42, Math.PI * 0.42);
    c.lineWidth = 0.12;
    c.stroke();
    const top = { x: 0.14 + 0.42 * Math.cos(Math.PI * 0.42), y: 0.5 - 0.42 * Math.sin(Math.PI * 0.42) };
    line(c, top.x, top.y, top.x, 1 - top.y, 0.06, 'round');
    line(c, 0.1, 0.5, 0.74, 0.5, 0.09, 'round');
    c.beginPath();
    c.moveTo(0.92, 0.5);
    c.lineTo(0.7, 0.36);
    c.lineTo(0.7, 0.64);
    c.closePath();
    c.fill();
  },
  mage: (c) => {
    line(c, 0.2, 0.84, 0.58, 0.4, 0.13, 'round');
    c.beginPath();
    c.arc(0.68, 0.28, 0.17, 0, Math.PI * 2);
    c.fill();
  },
};

/** A stroke from one point to another, `width` wide. */
function line(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, width: number,
  cap: CanvasLineCap): void {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.lineWidth = width;
  c.lineCap = cap;
  c.stroke();
}

/** The class's icon over the portrait's corner: its mark in its accent on a dark disc ringed in it. */
export function paintClassIcon(classId: string, accent: string, side: number) {
  return (c: CanvasRenderingContext2D): void => {
    const middle = side / 2;
    c.beginPath();
    c.arc(middle, middle, middle - 0.5, 0, Math.PI * 2);
    c.fillStyle = 'rgba(8,8,12,.88)';
    c.fill();
    c.lineWidth = 1;
    c.strokeStyle = accent;
    c.stroke();
    const mark = CLASS_MARKS[classId];
    if (!mark) return;
    const inset = side * 0.13;
    c.save();
    c.translate(inset, inset);
    c.scale(side - inset * 2, side - inset * 2);
    c.fillStyle = accent;
    c.strokeStyle = accent;
    mark(c);
    c.restore();
  };
}

/** The + over a healed card's portrait: a green disc fading at its rim. */
export function paintPlusDisc(c: CanvasRenderingContext2D): void {
  const disc = c.createRadialGradient(11, 11, 0, 11, 11, 11);
  disc.addColorStop(0, '#4cff6a');
  disc.addColorStop(0.45, '#4cff6a');
  disc.addColorStop(0.7, 'rgba(76,255,106,.35)');
  disc.addColorStop(0.72, 'rgba(76,255,106,0)');
  c.fillStyle = disc;
  c.fillRect(0, 0, 22, 22);
}
