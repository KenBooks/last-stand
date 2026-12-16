// Tiny enamel tankards on the tavern menu. All three use the same brass mounts.
export function tankard(c: CanvasRenderingContext2D, brew: string): void {
  const [rim, shade] = brew === 'cider' ? ['#bfec79', '#3a622d'] :
    brew === 'bitter' ? ['#ff997e', '#812a48'] : ['#ffcf77', '#93431c'];
  c.translate(63, 65);
  c.fillStyle = '#101420';
  c.strokeStyle = rim;
  c.lineWidth = 2;
  c.beginPath(); c.arc(0, 0, 59, 0, Math.PI * 2); c.fill(); c.stroke();
  c.rotate(-.15);
  c.strokeStyle = '#f9ca74';
  c.lineWidth = 8;
  c.beginPath(); c.roundRect(8, -13, 34, 37, 11); c.stroke();
  const glaze = c.createLinearGradient(-36, 0, 26, 0);
  glaze.addColorStop(0, shade); glaze.addColorStop(.34, rim); glaze.addColorStop(1, shade);
  c.fillStyle = glaze;
  c.fillRect(-34, -24, 59, 60);
  c.fillStyle = '#ffdb91';
  for (const y of [-24, 28]) c.fillRect(-37, y, 65, 8);
  c.fillStyle = '#fff1cd';
  for (const [x, y, r] of [[-26,-27,11],[-11,-32,14],[4,-28,11],[16,-25,12],[-26,-15,6]]) {
    c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.fill();
  }
  c.translate(-5, 7);
  c.rotate(Math.PI / 4);
  c.fillStyle = '#ffe4a4'; c.fillRect(-13, -13, 26, 26);
  c.fillStyle = shade; c.fillRect(-9, -9, 18, 18);
}
