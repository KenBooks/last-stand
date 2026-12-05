// The bottom bar's flat shades painted with the canvas, beside its sculpted pieces (`barPieces.ts`): the glass over
// touch's two pills, and the shade a slot's frame throws on its face. Procedural and our own, painted once a size
// and scale in px of the art, shared by every panel showing them (`picture(..., true)`).

type Paint = (c: CanvasRenderingContext2D, scale: number) => void;

/** The glass over a pill's fill and its well, `w` by `h`: a light band along its upper half and a shade along its
 *  foot, both stopping short of its round ends. */
export function paintGloss(w: number, h: number): Paint {
  return (c) => {
    // (inside the pill's own round ends: its panel cuts its pictures to a box, not to its corners)
    c.beginPath();
    c.roundRect(0, 0, w, h, h / 2);
    c.clip();
    const short = h * 0.25;
    const band = c.createLinearGradient(0, 0, 0, h * 0.5);
    band.addColorStop(0, 'rgba(255,255,255,.3)');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    c.beginPath();
    c.roundRect(short, 1.5, w - short * 2, h * 0.42, h * 0.21);
    c.fillStyle = band;
    c.fill();
    const foot = c.createLinearGradient(0, h * 0.55, 0, h);
    foot.addColorStop(0, 'rgba(0,0,0,0)');
    foot.addColorStop(1, 'rgba(0,0,0,.42)');
    c.fillStyle = foot;
    c.fillRect(0, h * 0.55, w, h * 0.45);
  };
}

/** A slot's inner shade, `size` square, over its face: its frame's shadow on it, deepest under its upper edge, so
 *  the face sits in its frame. */
export function paintSlotShade(size: number): Paint {
  return (c) => {
    const edges: [number, number, number, number, number][] = [
      [0, 0, 0, 9, 0.6], [0, 0, 7, 0, 0.42], [size, 0, size - 7, 0, 0.42], [0, size, 0, size - 6, 0.36],
    ];
    for (const [x0, y0, x1, y1, alpha] of edges) {
      const shade = c.createLinearGradient(x0, y0, x1, y1);
      shade.addColorStop(0, `rgba(0,0,0,${alpha})`);
      shade.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = shade;
      c.fillRect(0, 0, size, size);
    }
  };
}
