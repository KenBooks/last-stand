// CSS pixels for the camera and kit. Fit the outside of the carved rail
// between the header and the scoreboard. Keep the same reach across the table.
export const W = .91, H = .418, rim = .025;
export const short = () => innerHeight < 530;
export const stacked = () => innerWidth < 520 && innerHeight > 560;
export const wideBar = () => innerWidth >= 940 && !short();
export const inlineScore = () => short() && innerWidth >= 710;
export const scale = () => Math.min(1.6, Math.max(1, Math.min(innerWidth / 1120, innerHeight / 740)));

export function barHeight() {
  if (stacked()) return 115;
  if (short()) return inlineScore() ? 44 : innerWidth < 560 ? 66 : 54;
  return (wideBar() ? 60 : 76) * scale();
}

export const footerHeight = () => wideBar() ? 100 * scale() : barHeight();

export function grid() {
  const gutter = wideBar() ? 10 * scale() : 4;
  const width = Math.max(1, innerWidth - 2 * gutter);
  const height = Math.max(1, innerHeight - barHeight() - footerHeight() - 2 * gutter);
  // Vary the distance between rows within the arm's range, never the
  // camera aspect. A taller window gets deeper cards, a wide one shallower.
  const full = W + 2 * rim;
  const depth = Math.max(.355, Math.min(.54, full * height / width - 2 * rim));
  const zoom = Math.min(width / full, height / (depth + 2 * rim));
  const shift = (footerHeight() - barHeight()) / 2;
  const w = W * zoom, h = depth * zoom;
  return { w, h, top: (innerHeight - h) / 2 - shift, depthScale: depth / H, offset: shift / zoom };
}
