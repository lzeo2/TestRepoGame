import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from '../assets/car-arcade/vendor/three.module.js';
import { deadEnds, culDeSacCaps, createCulDeSacView, CUL_DE_SAC_LIMITS } from '../Games/Capital Drive/culdesacs.js';

// Fixture network: an isolated residential far end, a connected side street,
// an isolated service spur and an isolated tertiary road that must stay alone.
const roads = [
  { id: 'main', name: 'Main Street', type: 'residential', points: [[0, 0], [100, 0], [200, 0]] },
  { id: 'side', name: 'Side Street', type: 'residential', points: [[100, 0], [100, 50]] },
  { id: 'highway', name: 'Tertiary Road', type: 'tertiary', points: [[300, 300], [400, 300]] },
  { id: 'spur', name: '', type: 'service', points: [[0, 0], [-60, 0]] },
];
const { minor, major } = deadEnds(roads);
assert.equal(minor.length, 3, 'only the isolated minor ends are dead ends');
assert(minor.some(end => end.id === 'main' && Math.hypot(end.x - 200, end.z) < 1), 'the main street far end is detected');
assert(minor.some(end => end.id === 'side' && Math.hypot(end.x - 100, end.z - 50) < 1), 'the side street far end is detected');
assert(minor.some(end => end.id === 'spur'), 'the isolated service spur end is detected');
assert.equal(major.length, 2, 'both isolated tertiary ends are reported, never faked');
assert(major.every(end => end.type === 'tertiary'));

const caps = culDeSacCaps(roads);
assert.equal(caps.caps.length, 3, 'every minor dead end is capped while below the cap');
assert(caps.caps.every(cap => cap.id !== 'highway'), 'major roads stay untouched');
assert(caps.caps.filter(cap => cap.radius === CUL_DE_SAC_LIMITS.residentialRadius).length === 2);
assert(caps.caps.some(cap => cap.radius === CUL_DE_SAC_LIMITS.serviceRadius));
assert(caps.caps.every(cap => Number.isFinite(cap.x) && Number.isFinite(cap.z)));
// Cap forcing: deterministic priority keeps the residential end, drops the service end.
const tight = culDeSacCaps(roads, { ...CUL_DE_SAC_LIMITS, cap: 1 });
assert.equal(tight.caps.length, 1);
assert.equal(tight.caps[0].id, 'main', 'residential ends outrank service ends');
assert.equal(tight.skippedMinor, 2);
// Dead-end detection matches the shared analysis radius.
const widened = culDeSacCaps(roads, { ...CUL_DE_SAC_LIMITS, isolationRadius: 150 });
assert.equal(widened.caps.length, 0, 'a huge isolation radius finds no minor dead ends to cap');
assert.equal(widened.major.length, 2, 'major reporting follows the same shared radius');

const scene = new THREE.Scene();
const heightAt = (x, z) => 0.3 * Math.sin(x / 30) + 0.2 * Math.cos(z / 40);
const view = createCulDeSacView(scene, roads, heightAt);
assert.equal(view.stats.drawCalls, 1, 'all cul-de-sac discs share ONE instanced draw call');
assert.equal(view.stats.placed, 3);
assert(scene.children[0].isInstancedMesh && scene.children[0].count === 3);
const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), q = new THREE.Quaternion(), scale = new THREE.Vector3();
for (let i = 0; i < scene.children[0].count; i++) {
  scene.children[0].getMatrixAt(i, matrix);
  matrix.decompose(position, q, scale);
  assert(Math.abs(position.y - heightAt(position.x, position.z) - 0.09) < 1e-6, 'each disc floats just above ground');
  assert(scale.x === scale.z && scale.x >= CUL_DE_SAC_LIMITS.serviceRadius);
}
view.update({ x: 1e9, z: 1e9 });
assert.equal(view.stats.drawCalls, 1, 'a capped static layer never streams off');
view.dispose(); view.dispose();
assert.equal(scene.children.length, 0);
assert(view.stats.disposed);

// Real snapshot acceptance: the cap binds and majors are only ever reported.
const json = async key => JSON.parse(await readFile(new URL(`../Games/Capital Drive/data/${key}.json`, import.meta.url), 'utf8'));
const [south, north] = await Promise.all(['canberra', 'canberra-north'].map(json));
const all = [...south.roads, ...north.roads];
const real = culDeSacCaps(all);
assert.equal(real.caps.length, CUL_DE_SAC_LIMITS.cap, 'the real snapshot hits the 40-cap exactly');
assert(real.skippedMinor > 0, `most minor dead ends are reported rather than capped (${real.skippedMinor} skipped)`);
assert(real.caps.every(cap => ['residential', 'living_street', 'service'].includes(cap.type)), 'only minor classes are treated');
assert(real.major.length >= 20, `major-class dead ends are reported, not faked (${real.major.length})`);
assert(real.major.every(end => !['residential', 'living_street', 'service'].includes(end.type)));
assert(new Set(real.caps.map(cap => cap.id)).size >= 30, 'capped ends come from distinct roads');
const again = culDeSacCaps([...south.roads, ...north.roads]);
assert.equal(JSON.stringify(real.caps), JSON.stringify(again.caps), 'cap selection is deterministic across rebuilds');
console.log(`PASS cul-de-sac caps: ${real.caps.length} treated of ${real.caps.length + real.skippedMinor} minor dead ends, ${real.major.length} majors reported untouched, 1 draw call`);
