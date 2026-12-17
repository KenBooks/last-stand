// An open book lying on a table or a lectern's desk, as the library lays them open (from play, Kenneth's: "update book
// models, use same as library"): its cover, and each half a block of pages from its outer edge to the spine, curving down
// into the gutter, its printed page over it edge to spine (entities/models/book.ts). Lifted out of world/houses/library.ts
// for the house of records' two lecterns to use as well; the library's own books are built here as they were.
import { type Color, DoubleSide, LitMaterial, Mesh, Node, type Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { blockGeometry, bookShape, printGeometry, type BookShape } from '../entities/models/book';
import { box, pageTexture, pageVariant, showPage, type Mats } from './rooms';
import { lettered } from '../core/lettered';

/** how thick an open book's cover is (m): its pages lie on it */
export const COVER = 0.012;

/** An open book laid in `group` alone (`openBook`, `width` across; its own cover's material), opened as book `n` of
 *  size `size` and colour `colour` (as wide across as twice its depth, as deep as it's tall, its pages the very
 *  book's): from its nodes, so the page sets it up from a room built in a worker (#1506). */
export function openAsOf(group: Node, width: number): (size: Vec3, colour: Color, n: number) => void {
  const book = group.children[0] as Node;
  const cover = book.children.find((part): part is Mesh => (part as Mesh).isMesh)!;
  const prints: Mesh[] = [];
  group.traverse((part) => { if ((part as Mesh).isMesh && part.userData.initial !== undefined) prints.push(part as Mesh); });
  const depth = book.userData.depth as number;
  return (size, colour, n) => {
    group.scale.set((size.z * 2) / width, 1, size.y / depth);
    (cover.material as LitMaterial).color.copy(colour);
    for (const print of prints) showPage((print.material as LitMaterial).map!, print.userData.initial, pageVariant(n));
  };
}

/** An open book as built: its two halves' blocks of pages (each in its own frame, x from the spine to its outer edge:
 *  models/book.ts), their printed pages, and its shape. */
export interface OpenBook { blocks: Mesh[]; prints: Mesh[]; shape: BookShape }

/** What a lectern's book is drawn with in place of the library's page atlas: the texture of each half's page (a canvas
 *  of 3 by 4 laid as the page reads, its top at the book's far end), the cover's colour, and a ribbon in the gutter. */
export interface OpenBookLook {
  pages?: [Page, Page];
  cover?: number;
  ribbon?: boolean;
}
type Page = ReturnType<typeof pageTexture>;

/** A book lying open at (x, y, z) turned `turn`, `size` across: its cover, and each half a block of pages from its outer
 *  edge to the spine, curving down into the gutter, its printed page over it edge to spine (models/book.ts). (Two
 *  boxes with a print laid on each left a plain strip and a dark gap at the spine, from play.) `look` draws it with
 *  pages of a canvas of the caller's, left then right, as the lecterns' are written. */
export function openBook(
  g: Node, M: Mats, x: number, y: number, z: number, turn: number, size: number, seed: number, look: OpenBookLook = {},
): OpenBook {
  const b = new Node();
  b.position.set(x, y, z);
  b.rotation.y = turn;
  g.add(b);
  const cover = new LitMaterial({ color: look.cover ?? [0x5a1814, 0x1e3a24, 0x23304e][seed % 3], roughness: 0.6 });
  // (its parts named: a harness reads his fingers against them)
  box(b, size * 1.02, COVER, size * 0.7, 0, 0, 0, cover).name = 'open book cover';
  const shape = bookShape(size), block = blockGeometry(shape), print = printGeometry(shape);
  const blocks: Mesh[] = [], prints: Mesh[] = [];
  for (const sx of [1, -1]) {
    // (the -x half is the +x half turned round the spine: its print's uv turned round with it, so it reads the same way)
    const half = new Mesh(block, M.paper);
    half.name = 'open book half';
    half.position.y = COVER;
    half.rotation.y = sx > 0 ? 0 : Math.PI;
    half.castShadow = half.receiveShadow = true;
    b.add(half);
    // (its page one of the page atlas's, by the book's seed: each book its own chapter mark and lines, one image for
    // them all, `pageTexture`; or the caller's own canvas)
    const geo = sx > 0 ? print : print.clone();
    if (sx < 0) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i)); }
    const paper = lettered(M.paper.clone());
    paper.map = look.pages ? look.pages[sx < 0 ? 0 : 1] : pageTexture(sx < 0, seed);
    const page = new Mesh(geo, paper);
    page.receiveShadow = true;
    page.userData.initial = sx < 0;
    half.add(page);
    blocks.push(half);
    prints.push(page);
  }
  if (look.ribbon) {
    // (a red ribbon laid down the gutter and out over the book's foot, a finger's width past it)
    const ribbon = new LitMaterial({ color: 0x9a1a1a, roughness: 0.7, side: DoubleSide });
    const length = shape.depth / 2 + 0.03;
    const tail = new Mesh(shapes.plane(0.014, length), ribbon);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, COVER + shape.gutter + 0.0015, length / 2 - 0.02);
    b.add(tail);
  }
  b.userData.depth = shape.depth;
  return { blocks, prints, shape };
}
