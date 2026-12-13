// One ridge and treeline for the paths into co-op. Gather at the campfire
// to open a room and follow the lights to the cottage to visit a friend.
import type { Painted } from './kit/sheet';
import { engraving } from './gearTrim';

type Brush = CanvasRenderingContext2D;

function pine(c: Brush, x: number, foot: number, height: number, ink: string) {
  c.save();
  c.translate(x, foot);
  c.scale(height / 60, height / 60);
  c.fillStyle = ink;
  c.fill(new Path2D('M0 -60L-5 -43L-2 -45L-9 -34L-5 -36L-11 -25L-6 -27L-13 -15L-8 -18L-15 -6L-2 -8L-1 0H1L2 -8L15 -6L8 -18L13 -15L6 -27L11 -25L5 -36L9 -34L2 -45L5 -43Z'));
  c.restore();
}

function light(c: Brush, x: number, y: number, r: number, colour: string) {
  const glow = c.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, 'transparent');
  c.fillStyle = glow;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function cottage(c: Brush) {
  const shape = (d: string, colour: string) => {
    c.fillStyle = colour;
    c.fill(new Path2D(d));
  };
  // The long roof, a dormer over the porch and the chimney behind it.
  shape('M-40 70V45L-19 22H24L45 44V72Z', '#291b20');
  shape('M-36 46H38V69H-36Z', '#9d5a31');
  shape('M-43 48L-25 21H25L45 48Z', '#172337');
  shape('M-43 48L-25 21H25L39 40L23 25H-23Z', '#a1a3ac');
  shape('M-42 46H45V50H-42Z M-33 48V70H-36V48 M36 48V70H33V48 M17 27V14H16V11H27V14H26V33Z', '#15131a');
  shape('M17 14H19V26H17Z M16 11H27V12H16Z', '#e2bc8c');
  shape('M-15 68V37L0 17L15 37V68Z', '#ac7144');
  shape('M-22 43L0 11L23 43H16L0 21L-16 43Z M-15 43H15V46H-15Z M-16 41H-13V68H-16Z M13 41H16V68H13Z', '#251a1c');
  shape('M-22 42L0 10L23 42L0 15Z', '#efcf93');
  shape('M-8 69V52Q0 43 8 52V69Z', '#351b12');
  shape('M-5 69V54Q0 48 5 54V69Z', '#ffc66b');
  for (const [x, y] of [[-25, 57], [25, 57], [0, 35]]) {
    c.fillStyle = '#29130b';
    c.fillRect(x - 5, y - 6, 10, 12);
    c.fillStyle = '#fff2a5';
    for (const u of [-3, .6]) for (const v of [-4, .6]) c.fillRect(x + u, y + v, 2.6, 3.5);
    light(c, x, y, 16, '#ff892fd0');
  }
  light(c, 0, 61, 26, '#ff911bad');
  shape('M-7 69H6Q23 73 0 79T32 89L-20 90Q-36 84 -6 78T-7 69Z', '#eaa869');
}

function camp(c: Brush) {
  // Half-open tents on either side of the fire, one closer to the viewer.
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    if (side === 1) { c.translate(8, 12); c.scale(.84, .78); }
    const face = (d: string, colour: string) => {
      c.fillStyle = colour;
      c.fill(new Path2D(d));
    };
    face('M33 74L71 32L110 29L143 70L94 74Z', '#16192b');
    face('M22 76L71 32L93 75Z', '#b46a39');
    face('M30 74L71 32L67 51L50 74Z', '#ffb763');
    face('M55 74L71 34L85 74Z', '#5f331d');
    face('M64 74L71 34L81 74Z', '#1b1419');
    face('M71 32L110 29L118 38L110 33Z M71 33L93 74L85 72Z', '#75605a');
    c.strokeStyle = '#08080d'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(70, 26); c.lineTo(71, 36); c.lineTo(17, 77); c.stroke();
    c.restore();
  }
  light(c, 0, 67, 69, '#ff681477');
  c.fillStyle = '#dd5e21';
  c.fill(new Path2D('M-17 69Q-23 63 -10 42Q-12 52 -8 51Q3 37 -3 21Q13 30 9 53L16 42Q26 71 10 73Z'));
  c.fillStyle = '#ffaf2e';
  c.fill(new Path2D('M-13 69Q-17 62 -8 54L-6 60Q1 56 3 36Q9 46 7 64L14 53Q19 75 0 74Z'));
  c.fillStyle = '#fff6ac';
  c.fill(new Path2D('M-9 69Q-2 63 -1 51L2 60L5 57L9 71Z'));
  for (const angle of [-.21, .24]) {
    c.save(); c.translate(0, 71); c.rotate(angle);
    c.fillStyle = '#25141b'; c.fillRect(-23, 0, 46, 6);
    c.fillStyle = '#f69444'; c.fillRect(-23, 0, 46, 1);
    c.restore();
  }
  for (let i = 1; i <= 17; i++) {
    c.fillStyle = i % 2 ? '#ffcc76' : '#f77326';
    c.fillRect((i * 13) % 39 - 20 + 7 * Math.sin(i), 9 + (i * 17) % 47, 1.5, 2);
  }
}

export const hearth = (): Painted => evening(true);

// The field below the room controls takes spare height only.
export function campsite(_: Element, w: number, h: number): Painted | null {
  return h >= 68 && w >= 320 ? evening(false) : null;
}

function evening(home: boolean): Painted {
  return { key: home ? 'homestead-evening' : 'camp-evening', shared: true, size: [560, 104], paint(c) {
    c.save();
    const sky = c.createLinearGradient(0, 0, 0, 91);
    sky.addColorStop(0, '#101b32');
    sky.addColorStop(.44, '#51658b');
    sky.addColorStop(.73, '#efab75');
    sky.addColorStop(1, '#311512');
    c.fillStyle = sky;
    c.fillRect(0, 0, 560, 104);
    for (let i = 0; i < 74; i++) {
      c.fillStyle = i % 4 ? '#fff2b58c' : '#ffe4b0';
      c.fillRect((i * 173) % 560, (i * i * 17) % 53, i % 3 ? 1 : 1.6, 1);
    }
    light(c, 350, 30, 44, '#ffedd173');
    c.beginPath();
    c.arc(350, 30, 12, 0, Math.PI * 2);
    c.fillStyle = '#fff1c9';
    c.fill();
    c.fillStyle = '#373f59';
    c.fill(new Path2D('M0 66L65 26L96 47L129 37L151 49L193 18L206 30L216 28L253 51L309 52L342 37L359 44L401 15L427 38L456 25L552 56V90H0Z'));
    c.fillStyle = '#aeb0be';
    c.fill(new Path2D('M163 40L193 18L207 31L195 26L197 32L190 26Z M372 35L401 15L422 34L403 23L409 31L398 25L392 30L393 26Z'));
    for (let i = 0; i < 88; i++) {
      const x = i * 6.5;
      pine(c, x, 74, 12 + (i * 43) % 18 + 10 * Math.cos(x * .04), '#1a2637');
    }
    c.fillStyle = '#100f14';
    c.fill(new Path2D('M0 45Q100 42 204 61Q277 67 343 62T560 45V104H0Z'));
    c.translate(278, 2);
    if (home) cottage(c);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      for (let i = 0; i < 20; i++) {
        const x = 47 + i * 11;
        pine(c, x, 78 + i % 3, 25 + (17 * i + 7 * side) % 31 + x / 6, i % 2 ? '#090c11' : '#10151d');
      }
      if (!home) { c.restore(); continue; }
      // Fence receding towards the porch.
      c.strokeStyle = '#100c0b';
      c.lineWidth = 2;
      for (const y of [71, 75]) {
        c.beginPath();
        c.moveTo(19, y - 4); c.lineTo(107, y + 1); c.stroke();
      }
      for (let x = 19; x < 110; x += 14) {
        c.fillStyle = '#110e0b';
        c.fillRect(x, 63 + x * .04, 3, 18);
      }
      c.restore();
    }
    if (!home) camp(c);
    c.restore();
    c.save();
    c.globalCompositeOperation = 'destination-in';
    const veil = c.createRadialGradient(280, 48, 14, 280, 48, 260);
    veil.addColorStop(0, '#fff'); veil.addColorStop(.38, '#fff'); veil.addColorStop(1, 'transparent');
    c.fillStyle = veil;
    c.fillRect(0, 0, 560, 104);
    const fade = c.createLinearGradient(0, 0, 0, 100);
    fade.addColorStop(0, 'transparent'); fade.addColorStop(.2, '#fff');
    fade.addColorStop(.66, '#fff'); fade.addColorStop(.95, 'transparent');
    c.fillStyle = fade;
    c.fillRect(0, 0, 560, 104);
    c.restore();
    engraving(c, 560, 92);
  } };
}
