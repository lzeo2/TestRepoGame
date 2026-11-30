import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from '../assets/car-arcade/vendor/three.module.js';
import { applyMapExpansion } from '../Games/Capital Drive/map-expansion.js';
import { applyAirport } from '../Games/Capital Drive/airport.js';
import { applyRoadProfiles, roadProfile } from '../Games/Capital Drive/road-network.js';
import { createTerrainSampler } from '../Games/Capital Drive/terrain.js';
import { collectZebraCrossings, ZEBRA_LIMITS } from '../Games/Capital Drive/zebra-crossings.js';
import { createZebraCrossingsView, ZEBRA_VIEW_LIMITS } from '../Games/Capital Drive/zebra-crossings-view.js';
import { STREET_PALETTE } from '../Games/Capital Drive/street-palette.js';

const json = async key => JSON.parse(await readFile(new URL(`../Games/Capital Drive/data/${key}.json`, import.meta.url), 'utf8'));
const [south, north, profiles, airport, terrain, signals] = await Promise.all(
  ['canberra', 'canberra-north', 'road-profiles', 'airport', 'airport-terrain', 'traffic-signals'].map(json));
const map = applyAirport(applyMapExpansion(applyRoadProfiles(south, profiles), north), airport, terrain);
const sampler = createTerrainSampler(map);

const sources = signals.signals.filter(signal => signal.tags?.highway === 'traffic_signals' && signal.tags.crossing === 'traffic_signals');
assert.equal(sources.length, ZEBRA_LIMITS.maxSources, 'traffic-signals.json carries 151 signalised crossing sources');

const crossings = collectZebraCrossings(signals, map.roads);
assert(Object.isFrozen(crossings));
// 151 surveyed sources minus the two freeway-ramp signals that have no urban
// street within the 25m search radius; every other crossing stays painted.
assert.equal(crossings.length, ZEBRA_LIMITS.maxSources - 2);
assert.equal(new Set(crossings.map(crossing => crossing.id)).size, crossings.length, 'crossing ids are unique');
const rebuilt = collectZebraCrossings(signals, map.roads);
assert.equal(JSON.stringify(crossings), JSON.stringify(rebuilt), 'crossing placement is deterministic across rebuilds');

const roadsById = new Map(map.roads.map(road => [String(road.id), road]));
const segmentDistance = (road, x, z) => {
  let best = Infinity;
  for (let i = 1; i < road.points.length; i++) {
    const [ax, az] = road.points[i - 1], [bx, bz] = road.points[i];
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};
let stripes = 0;
for (const crossing of crossings) {
  assert(Object.isFrozen(crossing));
  assert([crossing.x, crossing.z, crossing.roadYaw, crossing.driveWidth, crossing.count].every(Number.isFinite));
  const road = roadsById.get(crossing.roadId);
  assert(road, 'crossing claims an existing road id');
  assert(!/^(motorway|trunk)(?:_link)?$/.test(road.type || ''), `no zebra band on arterial ${road.name || road.id}`);
  assert(segmentDistance(road, crossing.x, crossing.z) < 1, `crossing centre sits on its road segment (${crossing.id})`);
  let nearest = Infinity;
  for (const other of map.roads) nearest = Math.min(nearest, segmentDistance(other, crossing.x, crossing.z));
  assert(nearest < 1, 'crossing centre sits on the real road network');
  assert(crossing.count >= ZEBRA_LIMITS.minStripes && crossing.count <= ZEBRA_LIMITS.maxStripes);
  assert(crossing.driveWidth === roadProfile(road).driveWidth);
  stripes += crossing.count;
}
assert(stripes <= ZEBRA_LIMITS.maxInstances, 'total stripe instances stay within the mesh budget');

// The surveyed Northbourne-facing crossing node (Akuna Street approach).
const source = sources.find(signal => signal.id === '31532857');
assert(source && Math.hypot(source.x + 346.44, source.z + 4065.26) < .5);
const civic = crossings.find(crossing => Math.hypot(crossing.x - source.x, crossing.z - source.z) < 1);
assert(civic, 'the Civic Northbourne-side crossing node is painted');
const sample = crossings.slice(0, 3).map(crossing => ({
  street: roadsById.get(crossing.roadId)?.name || crossing.roadId,
  x: +crossing.x.toFixed(2), z: +crossing.z.toFixed(2), stripes: crossing.count }));

const scene = new THREE.Scene();
const heightAt = (x, z) => .4 * Math.sin(x / 40) + .3 * Math.cos(z / 55);
const view = createZebraCrossingsView(scene, crossings, heightAt);
const [mesh] = scene.children;
assert(scene.children.every(child => child.isInstancedMesh && !child.isLight && !child.castShadow));
assert.equal(view.stats.sources, crossings.length);
assert.equal(view.stats.crossings, 0, 'no paint drawn before receiving camera focus');
view.update(civic);
assert(view.stats.crossings > 0 && view.stats.instances <= ZEBRA_VIEW_LIMITS.maxInstances);
assert.equal(mesh.count, view.stats.instances);
assert(mesh.visible);
assert.equal(view.stats.drawCalls, 1);
assert(view.stats.drawCalls <= ZEBRA_VIEW_LIMITS.maxDrawCalls);
const firstInstances = view.stats.instances, writes = view.stats.matrixWrites, queries = view.stats.queries;
view.update({ x: civic.x + 1, z: civic.z + 1 });
assert.equal(view.stats.matrixWrites, writes, 'same focus tile never uploads paint again');
assert.equal(view.stats.queries, queries);
view.update({ x: 9e6, z: 9e6 });
assert.equal(view.stats.drawCalls, 0, 'out-of-range city is fully culled');
view.update(civic);
assert.equal(view.stats.instances, firstInstances, 'returning to the district restores the same stripe set');

const matrix = new THREE.Matrix4(), probe = new THREE.Matrix4(), position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3();
let stripe = null;
for (let i = 0; i < mesh.count; i++) {
  mesh.getMatrixAt(i, probe);
  const near = Math.hypot(probe.elements[12] - civic.x, probe.elements[14] - civic.z);
  if (near <= 7 && (!stripe || near < Math.hypot(stripe.elements[12] - civic.x, stripe.elements[14] - civic.z))) stripe = probe.clone();
}
assert(stripe, 'a stripe lands beside its crossing centre');
stripe.decompose(position, quaternion, scale);
const yaw = new THREE.Euler().setFromQuaternion(quaternion, 'YXZ');
assert(Math.abs(position.x - civic.x) + Math.abs(position.z - civic.z) < 7, 'stripe lands beside its crossing centre');
assert(Math.abs(position.y - heightAt(position.x, position.z) - .115) < .25, 'paint floats just above the road surface');
assert(Math.abs(yaw.y - civic.roadYaw) < 1e-6, 'stripes run perpendicular to travel');
assert(Math.abs(scale.x - (civic.driveWidth + ZEBRA_VIEW_LIMITS.overhang * 2)) < 1e-6 && scale.x > 3);
assert(Math.abs(scale.z - ZEBRA_LIMITS.stripeWidth) < 1e-6);
const color = new THREE.Color();
mesh.getColorAt(0, color);
assert(color.r >= .55 && color.r < .9 && color.g >= .55 && color.b >= .5, 'worn white paint, never brighter than source');
// The stripe base is the shared desaturated street tone, never billboard white.
assert.equal(mesh.material.color.getHex(), STREET_PALETTE.paint, 'stripe material pulls the worn street palette');
assert(STREET_PALETTE.paint !== 0xffffff && new THREE.Color(STREET_PALETTE.paint).getHexString() === 'd8d8d2');

const dense = createZebraCrossingsView(new THREE.Scene(), crossings, heightAt);
dense.update({ x: 0, z: 0 });
assert(dense.stats.instances <= ZEBRA_VIEW_LIMITS.maxInstances);
assert(dense.stats.drawCalls <= ZEBRA_VIEW_LIMITS.maxDrawCalls);
dense.dispose();

const resources = [mesh, mesh.geometry, mesh.material];
let disposals = 0;
for (const resource of resources) resource.addEventListener('dispose', () => disposals++);
view.dispose(); view.dispose();
view.update(civic);
assert.equal(disposals, resources.length, 'every owned GPU resource disposed exactly once');
assert.equal(scene.children.length, 0);
assert.equal(view.stats.instances, 0);
assert.equal(view.stats.drawCalls, 0);
assert(view.stats.disposed);

const broken = createZebraCrossingsView(new THREE.Scene(),
  [Object.freeze({ id: 'a', x: 1, z: 1, roadYaw: 0, driveWidth: 8, count: 5 }),
   Object.freeze({ id: 'b', x: NaN, z: 1, roadYaw: 0, driveWidth: 8, count: 5 })], (x, z) => (x < -4 ? NaN : 1));
broken.update({ x: 0, z: 0 });
assert.equal(broken.stats.sources, 2);
assert.equal(broken.stats.instances, 5, 'non-finite crossings and ground are skipped');
broken.dispose();

console.log(JSON.stringify({ pass:true, sources:sources.length, painted:crossings.length,
  skippedFreewayRamps:ZEBRA_LIMITS.maxSources - crossings.length, stripes, sample,
  civicStreet:roadsById.get(civic.roadId)?.name || civic.roadId,
  sampleDraws:1, maxDrawCalls:ZEBRA_VIEW_LIMITS.maxDrawCalls, simulatedSeconds:0 }));
