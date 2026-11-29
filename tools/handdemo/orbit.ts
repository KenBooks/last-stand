// The hand demo's orbit: a camera turned round a point by the mouse, as three's `OrbitControls` turned it (the engine's
// scene API has none). A left drag turns it round the point, about the camera's own up and its right; the wheel takes
// it nearer or further; a right drag moves it and the point together across the view.
import { Quat, Vec3, type PerspectiveCamera } from '../../src/engine/api/index.ts';

/** how far a drag of one pixel turns the camera (radians) */
const TURN_A_PIXEL = 0.008;
/** how near the camera's up it may turn, either way (radians) */
const FROM_THE_POLE = 0.05;
/** how far a wheel's notch takes it nearer or further (a share of its distance a unit of the wheel's delta) */
const ZOOM_A_UNIT = 0.001;
/** the nearest and furthest it stands from the point (m) */
const NEAREST = 0.15;
const FURTHEST = 3;
/** how far a drag of one pixel moves it across, a share of its distance */
const PAN_A_PIXEL = 0.0015;
/** the mouse buttons: the left turns, the right moves */
const LEFT = 0;
const RIGHT = 2;

/** A camera orbiting `target`: `update` turns it to look at it each frame. */
export class Orbit {
  private dragging: number | null = null;
  private last = { x: 0, y: 0 };

  constructor(private readonly camera: PerspectiveCamera, element: HTMLElement, readonly target: Vec3) {
    element.addEventListener('pointerdown', (event) => this.down(event, element));
    element.addEventListener('pointermove', (event) => this.move(event));
    element.addEventListener('pointerup', () => (this.dragging = null));
    element.addEventListener('wheel', (event) => this.zoom(event), { passive: false });
    element.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** The camera looking at the point, as it stands now. */
  update(): void {
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }

  private down(event: PointerEvent, element: HTMLElement): void {
    if (event.button !== LEFT && event.button !== RIGHT) return;
    this.dragging = event.button;
    this.last = { x: event.clientX, y: event.clientY };
    element.setPointerCapture(event.pointerId);
  }

  private move(event: PointerEvent): void {
    if (this.dragging === null) return;
    const dx = event.clientX - this.last.x;
    const dy = event.clientY - this.last.y;
    this.last = { x: event.clientX, y: event.clientY };
    if (this.dragging === LEFT) this.turn(dx, dy);
    else this.pan(dx, dy);
  }

  /** Turned round the point: about the camera's up by `dx`, about its right by `dy`, kept off the up's poles. */
  private turn(dx: number, dy: number): void {
    const up = this.camera.up;
    const offset = new Vec3().subVectors(this.camera.position, this.target);
    offset.applyQuaternion(new Quat().setFromAxisAngle(up, -dx * TURN_A_PIXEL));
    const right = new Vec3().crossVectors(up, offset).normalize();
    const tilted = offset.clone().applyQuaternion(new Quat().setFromAxisAngle(right, dy * TURN_A_PIXEL));
    const fromUp = tilted.angleTo(up);
    if (fromUp > FROM_THE_POLE && fromUp < Math.PI - FROM_THE_POLE) offset.copy(tilted);
    this.camera.position.copy(this.target).add(offset);
  }

  /** Taken nearer or further by the wheel. */
  private zoom(event: WheelEvent): void {
    event.preventDefault();
    const offset = new Vec3().subVectors(this.camera.position, this.target);
    const distance = Math.min(FURTHEST, Math.max(NEAREST, offset.length() * Math.exp(event.deltaY * ZOOM_A_UNIT)));
    this.camera.position.copy(this.target).add(offset.setLength(distance));
  }

  /** Moved across the view with the point: right by `dx`, up by `dy`, by the camera's own axes. */
  private pan(dx: number, dy: number): void {
    const distance = this.camera.position.distanceTo(this.target);
    const matrix = this.camera.matrixWorld;
    const right = new Vec3().setFromMatrixColumn(matrix, 0).multiplyScalar(-dx * PAN_A_PIXEL * distance);
    const up = new Vec3().setFromMatrixColumn(matrix, 1).multiplyScalar(dy * PAN_A_PIXEL * distance);
    const shift = right.add(up);
    this.camera.position.add(shift);
    this.target.add(shift);
  }
}
