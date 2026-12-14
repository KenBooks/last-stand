// Follow a moving target without restarting a cinematic flight on each
// pointer sample. Each axis carries its velocity across input events.
export class CameraAxis {
  value = 0;
  goal = 0;
  private velocity = 0;

  step(dt: number, rate: number): boolean {
    const offset = this.value - this.goal;
    const travel = (this.velocity + rate * offset) * dt;
    const decay = Math.exp(-rate * dt);
    this.value = this.goal + (offset + travel) * decay;
    this.velocity = (this.velocity - rate * travel) * decay;
    if (Math.abs(this.value - this.goal) > 1e-6 || Math.abs(this.velocity) > 1e-5) return true;
    this.value = this.goal;
    this.velocity = 0;
    return false;
  }
}
