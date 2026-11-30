// The hunt's pages in the world (issue #929): one small lost parchment at each of the
// quest's spots, glowing faintly gold so a page reads at a glance, and nothing where the
// hunt shows none. Outdoor pages join the village's group, room pages their room's: each
// is refreshed (shown only while its hero's hunt shows it) from the game, never here.
import * as THREE from 'three';
import { PARCHMENTS, type ParchmentSpot } from '../data/quests/hollis';

const CREAM = 0xe8d9b0, GOLD = 0xffc85a;

/** every page's group, by spot id (outdoors and in rooms alike: refreshed together) */
const pages = new Map<string, THREE.Group>();

function pageMesh(): THREE.Group {
  const g = new THREE.Group();
  const leaf = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.24),
    new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.9, side: THREE.DoubleSide, emissive: GOLD, emissiveIntensity: 0.12 }),
  );
  leaf.rotation.set(-Math.PI / 2.3, 0, 0.4);
  leaf.position.y = 0.06;
  g.add(leaf);
  const seal = new THREE.Mesh(
    new THREE.CircleGeometry(0.035, 12),
    new THREE.MeshStandardMaterial({ color: 0x8a1f1f, roughness: 0.6 }),
  );
  seal.rotation.set(-Math.PI / 2.3, 0, 0.4);
  seal.position.y = 0.065;
  g.add(seal);
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.9),
    new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  glow.rotation.set(-Math.PI / 2, 0, 0);
  glow.position.y = 0.03;
  g.add(glow);
  const shaft = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 1.4),
    new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  shaft.position.y = 0.7;
  g.add(shaft);
  g.traverse((m) => { m.userData.noBake = true; });
  return g;
}

const outdoor = (s: ParchmentSpot): boolean => !s.room;

/** the village's pages, into its group (world/village.ts, one line at its build's end) */
export function buildVillageParchments(scene: THREE.Group): void {
  for (const s of PARCHMENTS.filter(outdoor)) {
    const g = pageMesh();
    g.position.set(s.at[0], 0.05, s.at[1]);
    g.rotation.y = (s.at[0] * 1.7 + s.at[1]) % (Math.PI * 2);
    g.visible = false;
    scene.add(g);
    pages.set(s.id, g);
  }
}

/** a room's page, into its group (each room's build, one line where it dresses its shelves) */
export function buildRoomParchment(group: THREE.Group, id: string, x: number, z: number): void {
  const s = PARCHMENTS.find((p) => p.id === id);
  if (!s) return;
  const g = pageMesh();
  g.position.set(x, 0.02, z);
  g.visible = false;
  group.add(g);
  pages.set(id, g);
}

/** show only what `shows` names (the game passes its hunt's own: unstarted or taken pages stay hidden) */
export function refreshParchments(shows: (id: string) => boolean): void {
  for (const [id, g] of pages) g.visible = shows(id);
}
