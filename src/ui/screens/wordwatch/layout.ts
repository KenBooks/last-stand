// CSS pixels for both the camera and the kit. Leave a fixed gutter either
// side of the wood, then use all the remaining space for the printed grid.
export const W = .91, H = .50, rim = .033;
export const short = () => innerHeight < 530;
export const stacked = () => innerWidth < 520 && innerHeight > 560;
export const wideBar = () => innerWidth >= 940 && !short();
export const inlineScore = () => short() && innerWidth >= 710;
export const scale = () => Math.min(1.6, Math.max(1, Math.min(innerWidth / 1120, innerHeight / 740)));

export function barHeight() {
  if (stacked()) return 115;
  if (short()) return inlineScore() ? 44 : innerWidth < 560 ? 66 : 54;
  return (wideBar() ? 66 : 76) * scale();
}

export function grid() {
  const unit = scale();
  const gap = 10 * unit;
  const height = Math.max(1, innerHeight - 2 * barHeight() - 6);
  const fullWidth = W + 2 * rim;
  const fit = height / (H + 2 * rim);
  // Keep the rosters when they fit beside the board. On square windows
  // and phones the counts live in the toolbar instead.
  const wings = wideBar() && innerWidth >= innerHeight * 1.55;
  const room = wings ? 112 * unit + 2 * gap : 4;
  const zoom = Math.min(fit, Math.max(1, innerWidth - 2 * room) / fullWidth);
  const side = (innerWidth - fullWidth * zoom) / 2;
  const banner = Math.max(0, Math.min(176 * unit, side - 2 * gap));
  return { w: W * zoom, h: H * zoom, wings, banner, inset: side - gap - banner };
}
