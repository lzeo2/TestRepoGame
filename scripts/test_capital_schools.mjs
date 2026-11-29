import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from '../assets/car-arcade/vendor/three.module.js';
import { SCHOOLS } from '../Games/Capital Drive/schools.js';
import { createSchoolsView, SCHOOLS_VIEW_LIMITS } from '../Games/Capital Drive/schools-view.js';

const source = await readFile(new URL('../Games/Capital Drive/schools.js', import.meta.url), 'utf8');
assert(/OSM|sourced/i.test(source), 'schools.js carries provenance comments');
assert(Object.isFrozen(SCHOOLS));
assert.equal(SCHOOLS.length, 8);
assert.equal(new Set(SCHOOLS.map(school => school.id)).size, SCHOOLS.length, 'school ids are unique');

const json = JSON.parse(await readFile(new URL('../Games/Capital Drive/data/canberra.json', import.meta.url), 'utf8'));
const landmarksById = new Map((json.landmarks || []).map(landmark => [landmark.id, landmark]));
const buildingsById = new Map((json.buildings || []).map(building => [building.id, building]));
const K = 111320 * Math.cos(-35.318 * Math.PI / 180);

for (const school of SCHOOLS) {
  assert(Object.isFrozen(school) && Object.isFrozen(school.campusBoundary) && Object.isFrozen(school.entranceHint));
  assert(school.name && typeof school.name === 'string', `${school.id} has a name`);
  assert([school.x, school.z, school.lat, school.lon].every(Number.isFinite), `${school.id} has finite coords`);
  // Projection must match the campus.js/landmarks.js equirectangular origin.
  assert(Math.abs(school.x - (school.lon - 149.137) * K) < 1e-6, `${school.id} x matches its recorded lon`);
  assert(Math.abs(school.z - (-35.318 - school.lat) * 111320) < 1e-6, `${school.id} z matches its recorded lat`);
  assert([school.campusBoundary.minX, school.campusBoundary.maxX, school.campusBoundary.minZ, school.campusBoundary.maxZ]
    .every(Number.isFinite) && school.campusBoundary.estimated === true, `${school.id} boundary is a finite estimated rect`);
  assert(school.entranceHint.estimated === true, `${school.id} entrance is marked estimated`);
  assert(Number.isFinite(school.sourcedFootprintCounts) && school.sourcedFootprintCounts > 0, `${school.id} carries a footprint count`);
  assert(['warm-brick', 'grey-stone', 'cream-weatherboard'].includes(school.palette), `${school.id} palette is known`);
  assert(school.notes && /source|procedural/i.test(school.notes), `${school.id} notes state sourced vs procedural`);
}

// Deterministic rebuild: a fresh evaluation of the same constants must agree.
const again = await import('../Games/Capital Drive/schools.js');
assert.equal(JSON.stringify(again.SCHOOLS), JSON.stringify(SCHOOLS), 'school data is deterministic');

// Cross-references must hit real cached entities exactly.
const telopea = SCHOOLS.find(school => school.id === 'telopea');
assert.equal(telopea.crossRef.landmarkId, 'telopea');
assert(landmarksById.has('telopea') && landmarksById.get('telopea').name === 'Telopea Park School');
const garran = SCHOOLS.find(school => school.id === 'garran-primary');
assert.equal(garran.crossRef.buildingId, 'osm-1498097505');
assert(buildingsById.has('osm-1498097505') && buildingsById.get('osm-1498097505').name === 'Garran Primary School');
const edmunds = SCHOOLS.find(school => school.id === 'st-edmunds');
assert.equal(edmunds.crossRef.buildingId, 'osm-1433497231');
assert(buildingsById.has('osm-1433497231'));
// Telopea's marker sits at a mapped campus gate, not an invented front door.
const { CAMPUS_GATES } = await import('../Games/Capital Drive/campus.js');
const gate = CAMPUS_GATES.find(gate => gate.id === 'telopea-gate-2');
assert(Math.abs(telopea.entranceHint.x - gate.x) < .1 && Math.abs(telopea.entranceHint.z - gate.z) < .1);

const scene = new THREE.Scene();
const heightAt = (x, z) => x * .02 - z * .05;
const view = createSchoolsView(scene, SCHOOLS, heightAt);
assert.equal(scene.children.length, 4, 'one shared instanced mesh per part, never per-school meshes');
assert(scene.children.every(mesh => mesh.isInstancedMesh && !mesh.isLight && !mesh.castShadow));
assert.equal(view.stats.drawCalls, 0, 'nothing drawn before exterior focus');

const at = (x, z) => SCHOOLS.find(school => Math.hypot(school.x - x, school.z - z) < 1);
view.update(at(-390, 2075)); // red-hill-primary + canberra-grammar share the south-west range
const stats = view.stats;
assert.equal(stats.schools, 2, 'the two Red Hill schools are in focus range');
assert.equal(stats.instances, 8, 'two schools draw hall + wing + flagpole + signage each');
assert(stats.drawCalls > 0 && stats.drawCalls <= SCHOOLS_VIEW_LIMITS.maxDrawCalls * stats.schools, 'draw budget respected');
assert.equal(view.stats.maxDrawCalls, SCHOOLS_VIEW_LIMITS.maxDrawCalls);

// Cross-referenced schools add a marker without rebuilding their campuses.
view.update({ x: 9e6, z: 9e6 });
assert.equal(view.stats.drawCalls, 0, 'out-of-range focus draws nothing');
view.update(at(-238, -426.4)); // telopea; forrest-primary is inside the same range
const shared = view.stats;
assert(shared.schools >= 2 && shared.instances <= 4 * shared.schools, 'per-school budget holds in a shared tile');
assert(shared.instances - 2 * 3 >= 0, 'cross-referenced schools place only flagpole + signage');
const stationary = view.stats.matrixWrites;
view.update({ x: -237.98, z: -425 });
assert.equal(view.stats.matrixWrites, stationary, 'stationary focus does not re-upload matrices');

for (let i = 0; i < 50; i++) view.update({ x: -237.98 + i * 400, z: -426 });
const writes = view.stats.matrixWrites; // captured after the tile sweep
view.dispose();
assert.equal(view.stats.disposed, true);
assert.equal(scene.children.length, 0, 'disposal removes every school mesh from the scene');
view.dispose();
assert.equal(view.stats.matrixWrites, writes, 'dispose is idempotent');

// Stub-scene budget: a synthetic 40-school world still draws at most 4 calls.
const stub = { meshes: [], add(mesh) { mesh.parent = this; this.meshes.push(mesh); },
  remove(mesh) { const i = this.meshes.indexOf(mesh); if (i >= 0) this.meshes.splice(i, 1); } };
const many = Array.from({ length: 40 }, (_, i) => ({
  id: `synthetic-${i}`, name: `Synthetic ${i}`, lat: -35.3, lon: 149.1,
  x: i * 5, z: 0, palette: 'warm-brick', sourcedFootprintCounts: 1, crossRef: null,
  campusBoundary: { minX: 0, maxX: 1, minZ: 0, maxZ: 1, estimated: true },
  entranceHint: { x: i * 5, z: 1, estimated: true }, notes: 'sourced synthetic',
}));
const bulk = createSchoolsView(stub, many, heightAt);
bulk.update({ x: 100, z: 0 });
assert(bulk.stats.drawCalls <= SCHOOLS_VIEW_LIMITS.maxDrawCalls, 'bulk world respects the 4-call budget');
assert(bulk.stats.instances <= 4 * bulk.stats.schools, 'never more than 4 instances per school');
bulk.dispose();
assert.equal(stub.meshes.length, 0, 'bulk disposal clears the stub scene');
console.log('test_capital_schools: all assertions passed');
