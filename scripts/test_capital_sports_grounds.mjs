import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from '../assets/car-arcade/vendor/three.module.js';
import { SPORTS_GROUNDS } from '../Games/Capital Drive/sports-grounds.js';
import { createSportsGroundsView, SPORTS_GROUNDS_VIEW_LIMITS } from '../Games/Capital Drive/sports-grounds-view.js';

const source = await readFile(new URL('../Games/Capital Drive/sports-grounds.js', import.meta.url), 'utf8');
assert(/distilled from data\/canberra\.json/.test(source), 'sports-grounds.js records its distillation source');

const json = JSON.parse(await readFile(new URL('../Games/Capital Drive/data/canberra.json', import.meta.url), 'utf8'));
const namedPitches = json.areas.filter(area => area.name && area.type === 'pitch');
assert.equal(namedPitches.length, 25, 'catalog still holds 25 named pitches');

// Every named pitch is present with its exact cached centroid.
const centroid = points => {
  let x = 0, z = 0;
  for (const point of points) { x += point[0]; z += point[1]; }
  return [x / points.length, z / points.length];
};
const rowsById = new Map(SPORTS_GROUNDS.map(ground => [String(ground.id), ground]));
assert.equal(SPORTS_GROUNDS.length, 25, 'all 25 named pitches are carried');
assert.equal(new Set(SPORTS_GROUNDS.map(ground => String(ground.id))).size, 25, 'ground ids are unique');
const KINDS = new Set(['oval', 'tennis', 'croquet', 'basketball', 'bowls', 'baseball', 'golf', 'cricket', 'military']);
for (const pitch of namedPitches) {
  const row = rowsById.get(String(pitch.id));
  assert(row, `pitch ${pitch.id} (${pitch.name}) is present`);
  assert.equal(row.name, pitch.name, `pitch ${pitch.id} keeps its cached name`);
  const [cx, cz] = centroid(pitch.points);
  assert(Math.abs(row.x - cx) < .06 && Math.abs(row.z - cz) < .06, `pitch ${pitch.id} matches the cached centroid`);
  assert(KINDS.has(row.kind), `pitch ${pitch.id} kind is sane`);
  assert(row.popHint && typeof row.popHint === 'string', `pitch ${pitch.id} carries a pop hint`);
  assert(Object.isFrozen(row));
}
assert.equal(JSON.stringify(SPORTS_GROUNDS), JSON.stringify((await import('../Games/Capital Drive/sports-grounds.js')).SPORTS_GROUNDS), 'deterministic rows');

// Manuka Oval is owned by landmarks-view.js: never duplicated here.
assert(SPORTS_GROUNDS.every(ground => !/manuka/i.test(ground.name)), 'Manuka Oval is not duplicated');
assert(SPORTS_GROUNDS.filter(ground => ground.kind === 'oval').length === 9, 'nine named ovals get floodlight towers');
assert(SPORTS_GROUNDS.filter(ground => ground.kind === 'tennis').length === 5, 'five tennis grounds get fences');
assert(SPORTS_GROUNDS.filter(ground => ground.kind === 'military').length === 4, 'four Duntroon fields get goalposts');

const scene = new THREE.Scene();
const heightAt = () => 0;
const view = createSportsGroundsView(scene, SPORTS_GROUNDS, heightAt);
assert.equal(scene.children.length, 2, 'two instanced meshes total across all grounds');
assert(scene.children.every(mesh => mesh.isInstancedMesh && !mesh.isLight && !mesh.castShadow));
assert.equal(view.stats.drawCalls, 0, 'nothing drawn before exterior focus');

const matrix = new THREE.Matrix4(), elements = () => matrix.elements;
function instanceHeight(mesh, index) { mesh.getMatrixAt(index, matrix); return elements()[5]; }

// Synthetic isolated grounds prove the kind rules behaviourally.
const far = 50000;
const synthetic = [
  { id: 't1', name: 'Tennis 1', x: 0, z: 0, kind: 'tennis', halfX: 12, halfZ: 11, popHint: 'fence' },
  { id: 'o1', name: 'Oval 1', x: far, z: 0, kind: 'oval', halfX: 60, halfZ: 60, popHint: 'four poles' },
  { id: 'm1', name: 'Military 1', x: 0, z: far, kind: 'military', halfX: 70, halfZ: 50, popHint: 'goalposts' },
  { id: 'c1', name: 'Croquet 1', x: far, z: far, kind: 'croquet', halfX: 20, halfZ: 20, popHint: 'none' },
];
const isolation = new THREE.Scene();
const kindView = createSportsGroundsView(isolation, synthetic, heightAt);
kindView.update({ x: 0, z: 0 });
assert.deepEqual(kindView.visibleGroundIds, ['t1'], 'focus streams only the tennis ground in range');
assert.equal(kindView.stats.crossbarInstances, 0, 'tennis courts get no goalposts');
assert(kindView.stats.poleInstances > 8, 'fence posts ring the court');
const [poleMesh] = isolation.children;
for (let i = 0; i < kindView.stats.poleInstances; i++)
  assert(Math.abs(instanceHeight(poleMesh, i) - SPORTS_GROUNDS_VIEW_LIMITS.fenceHeight) < 1e-6, 'tennis poles stay at fence height, never floodlight height');
kindView.update({ x: far, z: 0 });
assert.deepEqual(kindView.visibleGroundIds, ['o1'], 'focus streams only the oval in range');
assert.equal(kindView.stats.poleInstances, 4, 'an oval draws exactly four floodlight towers');
for (let i = 0; i < 4; i++)
  assert(Math.abs(instanceHeight(poleMesh, i) - SPORTS_GROUNDS_VIEW_LIMITS.floodHeight) < 1e-6, 'floodlight towers only on ovals');
kindView.update({ x: 0, z: far });
assert.equal(kindView.stats.crossbarInstances, 2, 'military fields draw goalposts with crossbars');
assert.equal(kindView.stats.poleInstances, 4, 'two goalposts per end');
kindView.update({ x: far, z: far });
assert.equal(kindView.stats.drawCalls, 0, 'croquet and other kinds draw nothing');
kindView.update({ x: 9e6, z: 9e6 });
assert.equal(kindView.stats.drawCalls, 0, 'out-of-range focus is fully culled');
assert.equal(kindView.stats.maxDrawCalls, SPORTS_GROUNDS_VIEW_LIMITS.maxDrawCalls);
const writes = kindView.stats.matrixWrites;
kindView.update({ x: far + 1, z: far });
assert.equal(kindView.stats.matrixWrites, writes, 'same focus tile never re-uploads instances');
kindView.dispose();
assert.equal(kindView.stats.disposed, true);
assert.equal(isolation.children.length, 0, 'exact disposal removes both meshes');
kindView.dispose();
assert.equal(kindView.stats.matrixWrites, writes, 'dispose is idempotent');

// Real catalog spot check: Kingston Oval streams four towers, two draws max.
view.update({ x: 504.8, z: 238.9 });
assert(view.stats.grounds >= 1 && view.stats.drawCalls <= SPORTS_GROUNDS_VIEW_LIMITS.maxDrawCalls, 'real focus stays within 2 draw calls');
assert(view.stats.poleInstances >= 4 && view.stats.poleInstances <= SPORTS_GROUNDS_VIEW_LIMITS.poleCap, 'pole budget respected');
view.dispose();
assert.equal(scene.children.length, 0, 'real view disposal clears the scene');
console.log('test_capital_sports_grounds: all assertions passed');
