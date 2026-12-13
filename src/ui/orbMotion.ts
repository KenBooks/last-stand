// Inertial response of the liquid in camera space. Integrated once per game frame, independent
// of the art resolution. A spring tracks the first standing wave along each horizontal axis.
const clamp = (v: number, limit: number): number => Math.min(limit, Math.max(-limit, v));

class Wave {
  height = 0;
  speed = 0;

  step(dt: number, impulse: number, drive: number): void {
    // Exact underdamped solution with the drive held constant between frames.
    const x = this.height - drive, v = this.speed + impulse;
    const c = Math.cos(14 * dt), s = Math.sin(14 * dt), decay = Math.exp(-5 * dt);
    this.height = clamp(drive + decay * (x * c + (v + 5 * x) * s / 14), 1);
    this.speed = decay * (v * c - (5 * v + 221 * x) * s / 14);
  }
}

export class OrbMotion {
  readonly roll = new Wave();
  readonly pitch = new Wave();
  private time = -1;
  private vx = 0;
  private vz = 0;
  private share = 1;
  private rightX = 1;
  private rightZ = 0;
  rising = 0;

  step(time: number, vx: number, vz: number, rightX: number, rightZ: number,
    phase: number, share: number, still: boolean): void {
    const dt = time - this.time;
    if (!still && dt === 0) return;
    const dx = vx - this.vx, dz = vz - this.vz, change = share - this.share;
    this.vx = vx;
    this.vz = vz;
    this.time = time;
    this.share = share;
    // Carry momentum through a turn of the view. Rotate both displacement
    // and velocity into the new basis before applying this frame's impulse.
    const cos = this.rightX * rightX + this.rightZ * rightZ;
    const sin = this.rightX * rightZ - this.rightZ * rightX;
    this.rightX = rightX;
    this.rightZ = rightZ;
    const r = this.roll, p = this.pitch;
    const h = r.height, v = r.speed;
    r.height = cos * h - sin * p.height;
    r.speed = cos * v - sin * p.speed;
    p.height = sin * h + cos * p.height;
    p.speed = sin * v + cos * p.speed;
    if (still || dt > 0.25 || dt < 0 || share <= 0 || share >= 1) {
      this.roll.speed = this.pitch.speed = this.pitch.height = this.roll.height = this.rising = 0;
      return;
    }
    // Project the change in world velocity, so orbiting the camera alone never kicks the glass.
    const lateral = dx * rightX + dz * rightZ;
    const forward = dx * rightZ - dz * rightX;
    const pace = Math.min(1, Math.hypot(vx, vz) / 6);
    this.roll.step(dt, clamp(-lateral * 3.8, 22), Math.cos(phase) * pace * 0.46);
    this.pitch.step(dt, clamp(-forward * 3.5 + change * 112, 24), Math.sin(phase * 2) * pace * 0.27);
    this.rising = Math.max(this.rising - dt * 1.8, Math.min(1, change * 80));
  }
}
