// Native GPU minimap renderer (ui/minimapColumn.ts): paints the static map (rim vignette + arena boundary/dais/portals
// or village plan + upright house icons) once per mode/biome/yaw into `column.map`'s atlas picture, and renders all
// dynamic entities (enemies, co-op pings, village house-partner rings, player arrows) as pooled GPU `Panel` primitives
// inside `column.map` — eliminating per-frame 200x200 Canvas2D redraws and `copyExternalImageToTexture` uploads.
import { G } from '../state';
import { houseDoor } from '../data/houses';
import { cameraYaw } from '../core/renderer';
import { Panel, onAfterAtlas } from './kit/panel';
import { Label } from './overlay/layer';
import { atlasReady, atlasSide } from './overlay/atlas';
import { uiScales } from './scale';
import { MINIMAP_METRES, VILLAGE_ARROW } from './minimapHooks';
import { drawVillageOnMinimap, villageMinimapScale } from './villageMinimap';
import { drawArenaOnMinimap } from './minimapArena';
import { askRoomShot, drawRoomOnMinimap, roomFrame, roomMapKey, roomMapped } from './roomMinimap';
import { forgetRoomShot } from './roomShot';
import type { RoomId } from '../data/houses';
import { state as props } from '../world/destructible';
import { villageTrees } from '../world/villageTreesSeen';
import { activeMapPings } from './ping';
import { partnersByHouse } from './houseMarks';

/** Canonical minimap coordinate width (matches `<canvas id="minimap">` and `villageMinimapScale`). */
const REF_W = 200;
/** Camera yaw quantization steps per radian for static background caching (~0.11 deg). */
const YAW_QUANT = 500;

/** Pre-baked player arrow sprite sheet: 8x8 grid of 64 angles, white fill + dark outline, tinted on the GPU. */
const ARROW_COLS = 8;
const ARROW_BINS = ARROW_COLS * ARROW_COLS;
const ARROW_CELL = 24;
const ARROW_SHEET_SIZE = ARROW_COLS * ARROW_CELL;

let arrowSheet: Label | null = null;

function ensureArrowSheet(paintScale: number): Label | null {
  if (arrowSheet && arrowSheet.slot && arrowSheet.painted === paintScale) return arrowSheet;
  if (!atlasReady()) return null;
  if (!arrowSheet) {
    arrowSheet = new Label(0);
    arrowSheet.sizedBy = 'hud';
    arrowSheet.show({
      w: ARROW_SHEET_SIZE,
      h: ARROW_SHEET_SIZE,
      paint(c) {
        c.fillStyle = '#ffffff';
        c.strokeStyle = 'rgba(0,0,0,.85)';
        c.lineWidth = 1.5;
        c.lineJoin = 'round';
        for (let i = 0; i < ARROW_BINS; i++) {
          const col = i & (ARROW_COLS - 1);
          const row = i >> 3;
          const angle = (i / ARROW_BINS) * Math.PI * 2;
          c.save();
          c.translate(col * ARROW_CELL + ARROW_CELL * 0.5, row * ARROW_CELL + ARROW_CELL * 0.5);
          c.rotate(angle);
          c.scale(VILLAGE_ARROW, VILLAGE_ARROW);
          c.beginPath();
          c.moveTo(0, -6);
          c.lineTo(4.5, 5);
          c.lineTo(0, 2.5);
          c.lineTo(-4.5, 5);
          c.closePath();
          c.stroke();
          c.fill();
          c.restore();
        }
      },
    });
  }
  arrowSheet.paint(paintScale);
  return arrowSheet.slot ? arrowSheet : null;
}

/** the compass's gold: its marks (the sculpted bezel is its ring, `minimapBezel.ts`) */
const COMPASS = 'rgba(222,182,104,.9)';

/** The compass round the rim, in px of the minimap's 200, turned with the map: a gold arrowhead at north (the
 *  world's -z) and a tick at each other quarter. */
function compass(c: CanvasRenderingContext2D, yaw: number): void {
  const r = REF_W * 0.5;
  c.strokeStyle = COMPASS;
  c.rotate(yaw);
  c.lineWidth = 1.6;
  c.beginPath();
  for (let q = 1; q < 4; q++) {
    const a = (q / 4) * Math.PI * 2 - Math.PI / 2;
    c.moveTo(Math.cos(a) * (r - 1.5), Math.sin(a) * (r - 1.5));
    c.lineTo(Math.cos(a) * (r - 7), Math.sin(a) * (r - 7));
  }
  c.stroke();
  c.fillStyle = COMPASS;
  c.strokeStyle = 'rgba(0,0,0,.85)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, -r + 13);
  c.lineTo(5, -r + 1);
  c.lineTo(-5, -r + 1);
  c.closePath();
  c.stroke();
  c.fill();
}

/** Paints the static minimap backdrop: the fight's arena, the village plan or a house's rooms (`room`), the radial
 *  rim shade over it and the compass. */
function paintStaticBackdrop(inRun: boolean, room: RoomId | null, yaw: number, side: number, rim: number) {
  return (c: CanvasRenderingContext2D): void => {
    const k = side / REF_W;
    c.save();
    c.scale(k, k);
    c.translate(REF_W * 0.5, REF_W * 0.5);
    c.rotate(yaw);
    if (inRun) drawArenaOnMinimap(c, REF_W, REF_W / MINIMAP_METRES);
    else if (room) drawRoomOnMinimap(c, room, REF_W);
    else drawVillageOnMinimap(c, REF_W);
    c.restore();

    const r = side * 0.5;
    const shade = c.createRadialGradient(r, r, Math.max(0, r - rim), r, r, r);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,.6)');
    c.fillStyle = shade;
    c.fillRect(0, 0, side, side);

    c.save();
    c.scale(k, k);
    c.translate(REF_W * 0.5, REF_W * 0.5);
    compass(c, yaw);
    c.restore();
  };
}

interface DotSlot {
  panel: Panel;
  x: number;
  y: number;
  d: number;
  color: string;
  ring: string;
}

/** an elite's dot and the dark ring round it; a boss's and its gold ring */
const ELITE = { fill: '#ffb040', ring: 'rgba(30,10,0,.9)' };
const BOSS = { fill: '#c070ff', ring: '#f0cf78' };
/** a normal foe's dot, and the dark edge each has */
const FOE = { fill: '#ff3a30', edge: 'rgba(24,0,0,.85)' };

interface RingSlot {
  panel: Panel;
  x: number;
  y: number;
  d: number;
  borderW: number;
  fill: string;
  border: string;
  opacity: number;
  shadow: boolean;
}

interface ArrowSlot {
  panel: Panel;
  x: number;
  y: number;
  size: number;
  bin: number;
  color: string;
  boundBin: number;
  boundColor: string;
  slotX: number;
  slotY: number;
  side: number;
  painted: number;
}

const quantHalf = (v: number): number => Math.round(v * 2) * 0.5;
const quantQuarter = (v: number): number => Math.round(v * 4) * 0.25;
/** Pixel-pitch bitset (~1 px cells on the 200 px minimap) to skip exact duplicate overdraw while preserving crisp round dots. */
const DOT_GRID = 192;
const dotSeen = new Uint32Array((DOT_GRID * DOT_GRID + 31) >> 5);
/** Reusable scratch coordinates for normal enemy blips painted onto the single swarm overlay panel. */
const swarmDotXY = new Float32Array(DOT_GRID * DOT_GRID * 2);

/** Manages GPU-native minimap layers inside a `column.map` panel. */
export class MinimapGpu {
  private readonly swarmDots: Panel;
  private readonly enemyLayer: Panel;
  private readonly markLayer: Panel;
  private readonly playerLayer: Panel;

  private readonly enemyPool: DotSlot[] = [];
  private enemyUsed = 0;
  private swarmDotGen = 0;
  private swarmDotShown = false;
  private readonly prevDotSeen = new Uint32Array(dotSeen.length);
  private prevDotSide = -1;
  private prevDotCount = -1;
  private lastEnemyAt = -1;
  private lastEnemyInRun = false;
  private lastEnemyYaw = Number.NaN;
  private lastEnemyInner = -1;

  private readonly markPool: RingSlot[] = [];
  private markUsed = 0;

  private readonly playerPool: ArrowSlot[] = [];
  private playerUsed = 0;

  private readonly unsubAtlas: () => void;
  private visible = false;
  private lastBgBaseKey = '';
  private lastBgKey = '';
  private lastBgYawBin = Number.NaN;
  private lastYawSeen = Number.NaN;
  private lastBgAt = -1;
  /** the world's point at the map's middle (m): the origin but in a house's rooms, whose scene's middle it is */
  private middleX = 0;
  private middleZ = 0;

  constructor(map: Panel) {
    this.swarmDots = new Panel(map, { position: 'absolute', inset: 0 });
    this.swarmDots.show(false);
    this.enemyLayer = new Panel(map, { position: 'absolute', inset: 0 });
    this.markLayer = new Panel(map, { position: 'absolute', inset: 0 });
    this.playerLayer = new Panel(map, { position: 'absolute', inset: 0 });
    this.unsubAtlas = onAfterAtlas((ratio) => this.bindArrows(ratio));
  }

  /** Marks the minimap hidden so post-atlas arrow binding does no work while off-screen. */
  hide(): void {
    this.visible = false;
  }

  /** Unsubscribes from post-atlas maintenance when the minimap column is rebuilt. */
  dispose(): void {
    this.visible = false;
    this.unsubAtlas();
  }

  /** Syncs the static map picture (painted on mode/biome/size change and capped at 30 Hz during continuous turns)
   *  and all dynamic GPU blips in lockstep with the backdrop's rotation. */
  update(map: Panel, inner: number, side: number, rim: number): void {
    this.visible = true;
    const inRun = G.mode === 'run';
    const room = !inRun && roomMapped(G.arena.room) ? G.arena.room : null;
    // (the rooms from above, asked for once he has stood in the house a moment: roomShot.ts)
    if (room) askRoomShot(room);
    else forgetRoomShot();
    const yaw = cameraYaw();
    const yawBin = Math.round(yaw * YAW_QUANT);
    const baseKey = inRun
      ? `mm-r|${G.arena.biome}|${G.arena.portals.length}|${props.rev}|${side.toFixed(2)}`
      : room ? `mm-h|${room}|${roomMapKey(room)}|${side.toFixed(2)}`
      : `mm-v|${villageTrees.length}|${side.toFixed(2)}`;
    const nowMs = performance.now();
    const bgDue = baseKey !== this.lastBgBaseKey
      || (yawBin !== this.lastBgYawBin
        && (yawBin === this.lastYawSeen || nowMs - this.lastBgAt >= 1000 / 30 || nowMs < this.lastBgAt));
    this.lastYawSeen = yawBin;
    if (bgDue) {
      this.lastBgBaseKey = baseKey;
      this.lastBgYawBin = yawBin;
      this.lastBgAt = nowMs;
      this.lastBgKey = `${baseKey}|${yawBin}`;
      map.picture(this.lastBgKey, side, side, paintStaticBackdrop(inRun, room, yawBin / YAW_QUANT, side, rim));
    }

    const bgYaw = this.lastBgYawBin / YAW_QUANT;
    const frame = room ? roomFrame(room, REF_W) : null;
    const S = inRun ? REF_W / MINIMAP_METRES : frame ? frame.scale : villageMinimapScale(REF_W);
    this.middleX = frame ? frame.x : 0;
    this.middleZ = frame ? frame.z : 0;
    const toPanel = inner / REF_W;
    const half = inner * 0.5;
    const cos = Math.cos(bgYaw);
    const sin = Math.sin(bgYaw);

    const now = G.time;
    const enemyDue = !inRun !== !this.lastEnemyInRun
      || this.lastBgYawBin !== this.lastEnemyYaw
      || inner !== this.lastEnemyInner
      || this.lastEnemyAt < 0
      || now - this.lastEnemyAt >= 1 / 30
      || now < this.lastEnemyAt;
    if (enemyDue) {
      this.lastEnemyAt = now;
      this.lastEnemyInRun = inRun;
      this.lastEnemyYaw = this.lastBgYawBin;
      this.lastEnemyInner = inner;
      this.syncEnemies(inRun, S, toPanel, half, cos, sin);
    }
    if (room) this.hideMarks();
    else this.syncMarks(inRun, S, bgYaw, toPanel, half, cos, sin);
    this.syncPlayers(inRun, S, bgYaw, toPanel, half, cos, sin);
  }

  private placeDot(idx: number, px: number, py: number, d: number, color: string, ring: string): void {
    let slot = this.enemyPool[idx];
    const x = quantHalf(px - d * 0.5);
    const y = quantHalf(py - d * 0.5);
    const dq = quantHalf(d);
    const border = Math.max(1, quantHalf(dq * 0.16));
    if (!slot) {
      const panel = new Panel(this.enemyLayer, {
        position: 'absolute', width: dq, height: dq, border, inset: [y, 'auto', 'auto', x],
      }, { fill: color, border: ring, radius: dq * 0.5 });
      this.enemyPool.push({ panel, x, y, d: dq, color, ring });
      return;
    }
    slot.panel.show(true);
    if (slot.x !== x || slot.y !== y || slot.d !== dq) {
      slot.x = x;
      slot.y = y;
      const resized = slot.d !== dq;
      slot.d = dq;
      slot.panel.style(resized
        ? { width: dq, height: dq, border, inset: [y, 'auto', 'auto', x] }
        : { inset: [y, 'auto', 'auto', x] });
      if (resized) {
        slot.color = color;
        slot.ring = ring;
        slot.panel.look({ fill: color, border: ring, radius: dq * 0.5 });
        return;
      }
    }
    if (slot.color !== color || slot.ring !== ring) {
      slot.color = color;
      slot.ring = ring;
      slot.panel.look({ fill: color, border: ring });
    }
  }

  private syncEnemies(inRun: boolean, S: number, toPanel: number, half: number, cos: number, sin: number): void {
    let used = 0;
    if (inRun) {
      const side = half * 2;
      const cellScale = (DOT_GRID - 1) / Math.max(1, side);
      const normR = 2.2 * toPanel;
      const normMaxR2 = (half - normR) * (half - normR);
      dotSeen.fill(0);
      let dotCount = 0;
      const enemies = G.enemies;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.alive || e.ally) continue;
        const mx = e.pos.x * S;
        const mz = e.pos.z * S;
        const dx = (mx * cos - mz * sin) * toPanel;
        const dy = (mx * sin + mz * cos) * toPanel;
        if (!e.boss && !e.hero) {
          if (dx * dx + dy * dy > normMaxR2) continue;
          const px = half + dx;
          const py = half + dy;
          const gx = Math.max(0, Math.min(DOT_GRID - 1, (px * cellScale) | 0));
          const gy = Math.max(0, Math.min(DOT_GRID - 1, (py * cellScale) | 0));
          const bit = gy * DOT_GRID + gx;
          const word = bit >> 5;
          const mask = 1 << (bit & 31);
          if ((dotSeen[word] & mask) !== 0) continue;
          dotSeen[word] |= mask;
          const o = dotCount * 2;
          swarmDotXY[o] = px;
          swarmDotXY[o + 1] = py;
          dotCount++;
        } else {
          const r = (e.boss ? 5 : 3.5) * toPanel;
          const maxR = half - r;
          if (dx * dx + dy * dy > maxR * maxR) continue;
          const mark = e.boss ? BOSS : ELITE;
          this.placeDot(used++, half + dx, half + dy, r * 2, mark.fill, mark.ring);
        }
      }
      if (dotCount > 0) {
        if (!this.swarmDotShown) { this.swarmDots.show(true); this.swarmDotShown = true; }
        let dirty = side !== this.prevDotSide || dotCount !== this.prevDotCount;
        if (!dirty) {
          for (let w = 0; w < dotSeen.length; w++) {
            if (dotSeen[w] !== this.prevDotSeen[w]) { dirty = true; break; }
          }
        }
        if (dirty) {
          this.prevDotSeen.set(dotSeen);
          this.prevDotSide = side;
          this.prevDotCount = dotCount;
          const count = dotCount;
          const radius = normR;
          const tau = Math.PI * 2;
          this.swarmDots.picture(`mm-sw|${++this.swarmDotGen}`, side, side, (c) => {
            c.beginPath();
            for (let i = 0; i < count; i++) {
              const x = swarmDotXY[i * 2];
              const y = swarmDotXY[i * 2 + 1];
              c.moveTo(x + radius, y);
              c.arc(x, y, radius, 0, tau);
            }
            // (each dot's dark edge first, the dots over it: where two meet, no edge across them)
            c.strokeStyle = FOE.edge;
            c.lineWidth = Math.max(1, radius * 0.7);
            c.stroke();
            c.fillStyle = FOE.fill;
            c.fill();
          });
        }
      } else if (this.swarmDotShown) {
        this.swarmDots.show(false);
        this.swarmDotShown = false;
        this.prevDotCount = 0;
      }
    } else if (this.swarmDotShown) {
      this.swarmDots.show(false);
      this.swarmDotShown = false;
      this.prevDotCount = 0;
    }
    for (let i = used; i < this.enemyUsed; i++) this.enemyPool[i].panel.show(false);
    this.enemyUsed = used;
  }

  private placeMark(
    idx: number, px: number, py: number, r: number, borderW: number, fill: string, border: string,
    opacity: number, shadow: boolean,
  ): void {
    const d = quantHalf(r * 2);
    const x = quantHalf(px - d * 0.5);
    const y = quantHalf(py - d * 0.5);
    const bw = quantHalf(borderW);
    const op = Math.round(opacity * 100) * 0.01;
    let slot = this.markPool[idx];
    const look = shadow
      ? { fill, border, radius: d * 0.5, opacity: op, shadow: { blur: 3, color: '#000' } }
      : { fill, border, radius: d * 0.5, opacity: op, shadow: undefined };
    if (!slot) {
      const panel = new Panel(this.markLayer, {
        position: 'absolute', width: d, height: d, border: bw, inset: [y, 'auto', 'auto', x],
      }, look);
      this.markPool.push({ panel, x, y, d, borderW: bw, fill, border, opacity: op, shadow });
      return;
    }
    slot.panel.show(true);
    if (slot.x !== x || slot.y !== y || slot.d !== d || slot.borderW !== bw) {
      slot.x = x;
      slot.y = y;
      const resized = slot.d !== d || slot.borderW !== bw;
      slot.d = d;
      slot.borderW = bw;
      slot.panel.style(resized
        ? { width: d, height: d, border: bw, inset: [y, 'auto', 'auto', x] }
        : { inset: [y, 'auto', 'auto', x] });
      if (resized) {
        slot.fill = fill;
        slot.border = border;
        slot.opacity = op;
        slot.shadow = shadow;
        slot.panel.look(look);
        return;
      }
    }
    if (slot.fill !== fill || slot.border !== border || slot.opacity !== op || slot.shadow !== shadow) {
      slot.fill = fill;
      slot.border = border;
      slot.opacity = op;
      slot.shadow = shadow;
      slot.panel.look(look);
    }
  }

  private syncMarks(
    inRun: boolean, S: number, yaw: number, toPanel: number, half: number, cos: number, sin: number,
  ): void {
    let used = 0;

    // Village house-partner indicators (under pings & players).
    if (!inRun) {
      const houses = partnersByHouse();
      for (const id of houses.keys()) {
        const door = houseDoor(id);
        const mx = door.x * S;
        const mz = door.z * S;
        const dx = (mx * cos - mz * sin) * toPanel;
        const dy = (mx * sin + mz * cos) * toPanel;
        const dist = Math.hypot(dx, dy);
        const outerR = Math.min(6.5 * toPanel, half - dist);
        if (outerR <= 2 * toPanel) continue;
        const px = half + dx;
        const py = half + dy;
        this.placeMark(used++, px, py, outerR, 2 * toPanel, 'transparent', 'rgba(106,184,255,.9)', 1, false);
        this.placeMark(used++, px, py, Math.min(4 * toPanel, outerR), 1 * toPanel, '#6ab8ff', 'rgba(0,0,0,.85)', 1, false);
      }
    }

    // Co-op pings (also updates each ping's `s.map` screen coordinate for `pingsOnScreen()`).
    const active = activeMapPings(S, yaw, REF_W);
    for (const p of active) {
      const mx = p.x * S;
      const mz = p.z * S;
      const dx = (mx * cos - mz * sin) * toPanel;
      const dy = (mx * sin + mz * cos) * toPanel;
      const dist = Math.hypot(dx, dy);
      if (dist >= half - 1.5 * toPanel) continue;
      const px = half + dx;
      const py = half + dy;
      const coreR = (p.kind === 'foe' ? 6 : 3.5) * toPanel;
      const r = Math.min(coreR, half - dist);
      const canShadow = dist + r + 3 <= half;
      if (p.kind === 'foe') {
        this.placeMark(used++, px, py, r, 2 * toPanel, 'transparent', p.colour, p.alpha, canShadow);
      } else {
        this.placeMark(used++, px, py, r, 0, p.colour, 'transparent', p.alpha, canShadow);
      }
      if (p.ripple !== null) {
        const avail = half - dist;
        if (avail > 2 * toPanel) {
          const rawRr = (4 + 12 * p.ripple) * toPanel;
          const fade = rawRr <= avail ? 1 : Math.max(0, 1 - (rawRr - avail) / (4 * toPanel));
          if (fade > 0.02) {
            this.placeMark(
              used++, px, py, Math.min(rawRr, avail), 1.5 * toPanel, 'transparent', p.colour,
              p.alpha * (1 - p.ripple) * fade, false,
            );
          }
        }
      }
    }

    for (let i = used; i < this.markUsed; i++) this.markPool[i].panel.show(false);
    this.markUsed = used;
  }

  /** Puts away the house marks and the pings (a house's rooms show neither). */
  private hideMarks(): void {
    for (let i = 0; i < this.markUsed; i++) this.markPool[i].panel.show(false);
    this.markUsed = 0;
  }

  private syncPlayers(
    inRun: boolean, S: number, yaw: number, toPanel: number, half: number, cos: number, sin: number,
  ): void {
    let used = 0;
    const size = quantHalf((inRun ? ARROW_CELL / VILLAGE_ARROW : ARROW_CELL) * toPanel);
    const maxR = Math.max(0, half - size * 0.35);
    const maxR2 = maxR * maxR;

    for (let i = G.players.length - 1; i >= 0; i--) {
      const p = G.players[i];
      if (p.away || p.out === 'banked' || p.out === 'watching') continue;
      const mx = (p.pos.x - this.middleX) * S;
      const mz = (p.pos.z - this.middleZ) * S;
      const dx = (mx * cos - mz * sin) * toPanel;
      const dy = (mx * sin + mz * cos) * toPanel;
      if (dx * dx + dy * dy > maxR2) continue;

      const x = quantQuarter(half + dx - size * 0.5);
      const y = quantQuarter(half + dy - size * 0.5);
      const angle = yaw - p.facing + Math.PI;
      const bin = ((Math.round(angle * (ARROW_BINS / (Math.PI * 2))) % ARROW_BINS) + ARROW_BINS) % ARROW_BINS;
      const color = p.local ? '#6dffb0' : p.alive ? '#6ab8ff' : '#56627a';

      const idx = used++;
      const existing = this.playerPool[idx];
      if (!existing) {
        const panel = new Panel(this.playerLayer, {
          position: 'absolute', width: size, height: size, inset: [y, 'auto', 'auto', x],
        });
        this.playerPool.push({
          panel, x, y, size, bin, color, boundBin: -1, boundColor: '', slotX: -1, slotY: -1, side: 0, painted: 0,
        });
        continue;
      }
      existing.panel.show(true);
      existing.bin = bin;
      existing.color = color;
      if (existing.x !== x || existing.y !== y || existing.size !== size) {
        const resized = existing.size !== size;
        existing.x = x;
        existing.y = y;
        existing.size = size;
        existing.panel.style(resized
          ? { width: size, height: size, inset: [y, 'auto', 'auto', x] }
          : { inset: [y, 'auto', 'auto', x] });
      }
    }
    for (let i = used; i < this.playerUsed; i++) this.playerPool[i].panel.show(false);
    this.playerUsed = used;
  }

  /** Resolves arrow sprite UVs after `keepAtlas()` so repacks or scale restarts never leave stale coordinates. */
  private bindArrows(ratio: number): void {
    if (!this.visible || this.playerUsed === 0) return;
    const paintScale = ratio * uiScales.hud;
    const sheet = ensureArrowSheet(paintScale);
    if (!sheet || !sheet.slot) {
      for (let i = 0; i < this.playerUsed; i++) {
        const slot = this.playerPool[i];
        if (slot.boundBin !== -1) {
          slot.boundBin = -1;
          slot.slotX = -1;
          slot.slotY = -1;
          slot.panel.look({ picture: undefined });
        }
      }
      return;
    }
    const atSlot = sheet.slot;
    const side = atlasSide();
    const painted = sheet.painted;
    const cellPx = ARROW_CELL * painted;
    for (let i = 0; i < this.playerUsed; i++) {
      const slot = this.playerPool[i];
      if (
        slot.boundBin === slot.bin && slot.boundColor === slot.color
        && slot.slotX === atSlot.x && slot.slotY === atSlot.y
        && slot.side === side && slot.painted === painted
      ) continue;
      const col = slot.bin & (ARROW_COLS - 1);
      const row = slot.bin >> 3;
      const u0 = (atSlot.x + col * cellPx) / side;
      const v0 = (atSlot.y + row * cellPx) / side;
      const u1 = (atSlot.x + (col + 1) * cellPx) / side;
      const v1 = (atSlot.y + (row + 1) * cellPx) / side;
      slot.boundBin = slot.bin;
      slot.boundColor = slot.color;
      slot.slotX = atSlot.x;
      slot.slotY = atSlot.y;
      slot.side = side;
      slot.painted = painted;
      slot.panel.look({ picture: { uv: [u0, v0, u1, v1], tint: slot.color } });
    }
  }
}
