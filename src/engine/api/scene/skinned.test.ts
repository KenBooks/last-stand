// A skinned mesh's point moved by a vertex's bones (`applyBoneTransform`), against numbers worked by hand: a bone
// that hasn't moved leaves the point where it's bound, one that has carries it by its weight.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Attribute, Geometry } from '../geometry/index.ts';
import { DoubleSide, UnlitMaterial } from '../material/index.ts';
import { Vec3 } from '../math/index.ts';
import { Raycaster } from './raycaster.ts';
import { Bone, Skeleton, SkinnedMesh } from './skinned.ts';
import { near } from './testing.ts';

/** A mesh of one vertex at (1, 0, 0) on two bones at the origin, weighed `first` and `1 - first`. */
function twoBones(first: number): { mesh: SkinnedMesh; bones: Bone[] } {
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array([1, 0, 0]), 3));
  geometry.setAttribute('skinIndex', new Attribute(new Float32Array([0, 1, 0, 0]), 4));
  geometry.setAttribute('skinWeight', new Attribute(new Float32Array([first, 1 - first, 0, 0]), 4));
  const bones = [new Bone(), new Bone()];
  const mesh = new SkinnedMesh(geometry);
  mesh.add(bones[0], bones[1]);
  mesh.bind(new Skeleton(bones));
  return { mesh, bones };
}

test('a point on bones that never moved stays where it was bound', () => {
  const { mesh } = twoBones(0.5);
  near(mesh.applyBoneTransform(0, new Vec3(1, 0, 0)).toArray(), [1, 0, 0], 1e-9);
});

test('a bone moved carries the point by its weight alone', () => {
  const { mesh, bones } = twoBones(0.25);
  bones[1].position.set(0, 2, 0);
  // (the second bone's 0.75 of a 2 m lift, the first's 0.25 of none)
  near(mesh.applyBoneTransform(0, new Vec3(1, 0, 0)).toArray(), [1, 1.5, 0], 1e-9);
});

test('a bone turned a quarter about z turns its share of the point with it', () => {
  const { mesh, bones } = twoBones(0);
  bones[1].rotation.z = Math.PI / 2;
  near(mesh.applyBoneTransform(0, new Vec3(1, 0, 0)).toArray(), [0, 1, 0], 1e-9);
});

/** A triangle in the plane z = 0 round (0, 0.5, 0), all on one bone at the origin. */
function triangleOnABone(): { mesh: SkinnedMesh; bone: Bone } {
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array([-1, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
  geometry.setAttribute('skinIndex', new Attribute(new Float32Array(12), 4));
  geometry.setAttribute('skinWeight', new Attribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4));
  const bone = new Bone();
  const mesh = new SkinnedMesh(geometry, new UnlitMaterial({ side: DoubleSide }));
  mesh.add(bone);
  mesh.bind(new Skeleton([bone]));
  return { mesh, bone };
}

/** How many hits a ray along -z through (x, y) has on `mesh`. */
function hitsAt(mesh: SkinnedMesh, x: number, y: number): number {
  return new Raycaster(new Vec3(x, y, 5), new Vec3(0, 0, -1)).intersectObject(mesh, false).length;
}

test('a ray meets a skinned mesh where its bones have it, and its bounds follow each move', () => {
  const { mesh, bone } = triangleOnABone();
  assert.equal(hitsAt(mesh, 0, 0.5), 1, 'as bound');
  bone.position.set(10, 0, 0);
  assert.equal(hitsAt(mesh, 0, 0.5), 0, 'where it was bound, once its bone moved off');
  assert.equal(hitsAt(mesh, 10, 0.5), 1, 'where its bone carried it');
  bone.position.set(-10, 0, 0);
  assert.equal(hitsAt(mesh, 10, 0.5), 0, 'where it stood before its bone moved again');
  assert.equal(hitsAt(mesh, -10, 0.5), 1, 'where its bone carried it again');
  near(mesh.posedBounds().sphere.center.toArray(), [-10, 0.5, 0], 1e-9);
});
