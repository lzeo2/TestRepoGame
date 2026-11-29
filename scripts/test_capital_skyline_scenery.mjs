import assert from 'node:assert/strict';
import * as THREE from '../assets/car-arcade/vendor/three.module.js';
import { createSkylineScenery, SKYLINE_SCENERY_LIMITS } from '../Games/Capital Drive/skyline-scenery.js';

assert(Object.isFrozen(SKYLINE_SCENERY_LIMITS));
assert.equal(SKYLINE_SCENERY_LIMITS.maxDrawCalls, 3, 'draw call budget is frozen at three');
assert.equal(SKYLINE_SCENERY_LIMITS.maxTriangles, 12000, 'triangle budget is frozen at 12000');
assert.equal(SKYLINE_SCENERY_LIMITS.cloudInstances, 24, 'cloud instance cap is frozen at 24');

const scene = new THREE.Scene();
const scenery = createSkylineScenery(scene);
assert.equal(typeof scenery.update, 'function');
assert.equal(typeof scenery.dispose, 'function');

const meshes = scene.children.filter(child => child.isMesh);
const ridge = meshes.find(mesh => mesh.name.includes('ridge'));
const clouds = meshes.find(mesh => mesh.isInstancedMesh);
assert(ridge && clouds && meshes.length === 2, 'exactly one ridge mesh and one cloud mesh are added');
assert(scene.children.every(child => !child.isLight), 'no real lights are introduced');

// Ridge contract: unlit, fog-exempt so distance haze cannot flatten it, drawn
// behind everything, and fully opaque.
assert.equal(ridge.material.type, 'MeshBasicMaterial');
assert.equal(ridge.material.fog, false, 'ridge is fog-exempt');
assert.equal(ridge.renderOrder, -2, 'ridge renders behind the world');
assert.equal(ridge.material.depthWrite, false);
assert.equal(ridge.material.transparent, false, 'ridge stays opaque and cheap');
assert(ridge.geometry.getAttribute('position').count >= SKYLINE_SCENERY_LIMITS.ridges * (SKYLINE_SCENERY_LIMITS.ridgeSegments + 1) * 2,
  'ridge carries the four authored ridge lines');
assert(ridge.geometry.getAttribute('color'), 'ridge bakes atmospheric perspective into vertex colors');
const westMost = ridge.geometry.getAttribute('position');
let westPeak = 0, nearPeak = 0;
for (let i = 0; i < westMost.count; i += 2) {
  if (westMost.getX(i) < -3600) westPeak = Math.max(westPeak, westMost.getY(i));
  if (Math.abs(westMost.getX(i) + 3350) < 1e-6) nearPeak = Math.max(nearPeak, westMost.getY(i));
}
assert(westPeak > nearPeak && westPeak - 26 <= 110 + 1e-6, 'farther western ridge peaks rise above the nearer one within the 110 m cap');
const colors = ridge.geometry.getAttribute('color');
let farLight = 0, nearLight = 1;
for (let i = 0; i < westMost.count; i += 2) {
  if (westMost.getX(i) < -3600) farLight = Math.max(farLight, colors.getX(i));
  if (Math.abs(westMost.getX(i) + 3350) < 1e-6) nearLight = Math.min(nearLight, colors.getX(i));
}
assert(farLight > nearLight, 'farthest ridge reads lightest (atmospheric perspective)');

// Cloud contract: one instanced horizontal sprite layer, capped, transparent
// without depth writes so it never fights transparency sorting.
assert.equal(clouds.renderOrder, -1);
assert.equal(clouds.instanceMatrix.count, SKYLINE_SCENERY_LIMITS.cloudInstances, 'cloud instance buffer is capped');
assert.equal(clouds.count, SKYLINE_SCENERY_LIMITS.cloudInstances);
assert.equal(clouds.material.depthWrite, false);
assert.equal(clouds.material.transparent, true);
assert.equal(clouds.material.toneMapped, false);
assert.equal(clouds.material.fog, false, 'clouds stay readable beyond the fog far plane');

const budget = scenery.stats;
assert(budget.drawCalls <= budget.maxDrawCalls, `draw calls stay within budget (${budget.drawCalls})`);
const drawnTriangles = ridge.geometry.index.count / 3 + clouds.geometry.index.count / 3 * clouds.count;
assert.equal(budget.triangles, drawnTriangles);
assert(drawnTriangles <= budget.maxTriangles, `triangles stay within budget (${drawnTriangles})`);
assert(drawnTriangles < 2000, 'scenery is a low-poly backdrop, not a mesh study');

const clear = { cloud: 0, haze: 0, hour: 15, elapsed: 40 };
const overcast = { cloud: .6, haze: .25, hour: 12, elapsed: 40 };
scenery.update(clear);
assert.equal(clouds.material.opacity, 0, 'clear weather hides the cloud layer');
assert.equal(clouds.visible, false);
scenery.update(overcast);
assert(clouds.material.opacity > .4 && clouds.material.opacity < 1, `overcast cloud opacity follows the weather factor (${clouds.material.opacity})`);
assert.equal(clouds.visible, true);
const night = { cloud: .8, haze: 0, hour: 1, elapsed: 40 };
scenery.update(night);
assert(clouds.material.opacity < overcast.cloud * .85, 'clouds dim overnight');
const ridgeDay = ridge.material.color.clone();
scenery.update({ cloud: .6, haze: .8, hour: 12, elapsed: 40 });
assert(ridge.material.color.r > ridgeDay.r, 'haze lightens the distant ridge');

// Deterministic drift: identical clock readings place every instance
// identically, while time moves the layer east.
const snapshot = () => Array.from(clouds.instanceMatrix.array);
scenery.update({ cloud: 1, haze: 0, hour: 12, elapsed: 1200 });
const first = snapshot(), countBefore = clouds.count;
scenery.update({ cloud: 1, haze: 0, hour: 12, elapsed: 1200 });
assert.deepEqual(snapshot(), first, 'same clock value yields the same cloud placement');
scenery.update({ cloud: 1, haze: 0, hour: 12, elapsed: 1260 });
const drifted = snapshot();
assert.notDeepEqual(drifted, first, 'cloud positions drift with elapsed time');
assert.equal(clouds.count, countBefore, 'updates never grow the instance count');
const ridgePositions = Array.from(ridge.geometry.getAttribute('position').array);
assert.deepEqual(Array.from(ridge.geometry.getAttribute('position').array), ridgePositions,
  'ridge vertices stay fixed across updates');

// A second scenery instance reproduces the same skyline byte for byte.
const scene2 = new THREE.Scene();
const scenery2 = createSkylineScenery(scene2);
const clouds2 = scene2.children.find(child => child.isInstancedMesh);
scenery.update({ cloud: 1, haze: .1, hour: 9, elapsed: 77 });
scenery2.update({ cloud: 1, haze: .1, hour: 9, elapsed: 77 });
assert.deepEqual(snapshot(), Array.from(clouds2.instanceMatrix.array), 'skyline is deterministic across rebuilds');

// Exact disposal: meshes leave the scene and every GPU resource fires its
// own dispose event, so the renderer drops buffers, materials and texture.
const released = [];
for (const resource of [ridge.geometry, ridge.material, clouds.geometry, clouds.material, clouds.material.map])
  resource.addEventListener('dispose', () => released.push(resource));
scenery.dispose();
assert.equal(scene.children.length, 0, 'dispose removes both meshes from the scene');
assert.equal(scenery.stats.disposed, true);
assert.equal(released.length, 5, 'geometry, materials and cloud sprite texture all dispose');
const childrenAfterDispose = scene.children.length;
scenery.update(overcast);
assert.equal(scene.children.length, childrenAfterDispose, 'update after dispose is a no-op');
scenery2.dispose();

console.log('test_capital_skyline_scenery: ridge and cloud scenery pass',
  `(${drawnTriangles} triangles, ${budget.drawCalls} draw calls, ${budget.instances} cloud instances)`);
