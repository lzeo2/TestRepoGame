import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const url = source => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const threeURL = url(await read('../assets/car-arcade/vendor/three.module.js'));
const fleetURL = url(await read('../assets/car-arcade/fleet.js'));
const THREE = await import(threeURL), { CAPITAL_BY_ID: BY_ID } = await import(fleetURL);
const { createTrafficHeadlightsView } = await import(url((await read('../Games/Capital Drive/headlights-view.js'))
  .replace("'../../assets/car-arcade/vendor/three.module.js'", JSON.stringify(threeURL))
  .replace("'../../assets/car-arcade/fleet.js'", JSON.stringify(fleetURL))));
const CAPACITY = 56; // matches the CAPACITY constant in traffic-view.js
const scene = new THREE.Scene();
let samples = 0;
const heightAt = (x, z) => { samples++; return x * .03 - z * .08; };
const view = createTrafficHeadlightsView(scene, { heightAt }), root = scene.children[0], [lamps, ground] = root.children;
const resources = [lamps, ground, lamps.geometry, ground.geometry, lamps.material, ground.material, ground.material.map];
let disposals = 0;
for (const resource of resources) resource.addEventListener('dispose', () => disposals++);
const countLights = () => { let lights = 0; scene.traverse(node => { if (node.isLight) lights++; }); return lights; };
assert.equal(root.children.length, 2);
assert(lamps.isInstancedMesh && ground.isInstancedMesh && !lamps.castShadow && !ground.castShadow);
assert.equal(lamps.instanceMatrix.count, CAPACITY * 2, 'paired lamp quads sized to traffic capacity');
assert.equal(ground.instanceMatrix.count, CAPACITY, 'one ground beam per traffic slot');
assert.equal(view.stats.capacity, CAPACITY);
assert.equal(countLights(), 0, 'no real lights for ambient traffic');
assert.equal(ground.material.opacity, .45); assert(ground.material.opacity >= .3 && ground.material.opacity <= .58);
assert.equal(ground.material.depthWrite, false);
assert.equal(ground.material.blending, THREE.AdditiveBlending);
assert.equal(ground.material.color.getHex(), 0xffedbe); assert.equal(lamps.material.color.getHex(), 0xfff4cf);
const cars = [
  { x: 10, z: -4, yaw: .3, modelId: 'lantern', color: '#fff', active: true },
  { x: -6, z: 8, yaw: -1.2, modelId: 'finch', color: '#fff', active: true },
  { x: 40, z: 40, yaw: 2.2, modelId: 'relay', color: '#fff', active: true },
];
samples = 0;
view.update(cars, { enabled: false });
assert.equal(samples, 0, 'day skips all terrain and instance work');
assert.equal(view.stats.drawCalls, 0); assert.equal(view.stats.visible, 0);
assert.equal(lamps.count + ground.count, 0); assert.equal(root.visible, false);
view.update(cars, { enabled: true });
assert.equal(view.stats.visible, 3);
assert.equal(view.stats.lamps, 6, 'exactly two lamp instances per car');
assert.equal(view.stats.groundPatches, 3, 'exactly one ground instance per car');
assert.equal(lamps.count, 6); assert.equal(ground.count, 3);
assert.equal(view.stats.drawCalls, 2); assert.equal(view.stats.triangles, 18);
assert.equal(view.stats.lights, 0); assert.equal(countLights(), 0);
const matrix = new THREE.Matrix4(), pos = new THREE.Vector3(), scale = new THREE.Vector3(), rotation = new THREE.Quaternion();
const BELT = { finch: .56, lantern: .54, relay: .55 };
for (let c = 0; c < cars.length; c++) {
  const car = cars[c], model = BY_ID[car.modelId], fx = -Math.sin(car.yaw), fz = -Math.cos(car.yaw);
  const pose = new THREE.Object3D();
  pose.position.set(car.x, heightAt(car.x, car.z) + .18, car.z);
  pose.rotation.set(Math.atan2(heightAt(car.x + fx * 2, car.z + fz * 2) - heightAt(car.x - fx * 2, car.z - fz * 2), 4), car.yaw, 0, 'YXZ');
  pose.updateMatrix();
  const inverse = pose.matrix.clone().invert();
  for (let side = 0; side < 2; side++) {
    lamps.getMatrixAt(c * 2 + side, matrix); matrix.decompose(pos, rotation, scale); pos.applyMatrix4(inverse);
    assert(Math.abs(pos.z + model.length / 2 + .014) < .00001, `${model.id} lens at front bumper`);
    const expectedY = model.height * BELT[model.id] * .80;
    assert(Math.abs(pos.y - expectedY) < .00001, `${model.id} lamp sits at its authored belt height`);
  }
  ground.getMatrixAt(c, matrix); matrix.decompose(pos, rotation, scale);
  const dx = pos.x - car.x, dz = pos.z - car.z, forward = dx * fx + dz * fz;
  assert(forward > model.length / 2 && forward < model.length / 2 + 31, 'beam covers the same reach as the player cone');
  assert(Math.abs(scale.x - 3.2) < .00001 && scale.z < 34.5, 'single bounded beam quad');
  assert(Math.abs(pos.y - heightAt(pos.x, pos.z) - .045) < .00001, 'beam drapes over the sampled ground');
}
const mixed = [
  ...cars,
  { x: 1, z: 1, yaw: 0, modelId: 'atlas', active: false },
  { x: NaN, z: 1, yaw: 0, modelId: 'atlas', active: true },
  { x: 1, z: NaN, yaw: 0, modelId: 'atlas', active: true },
  { x: 1, z: 1, yaw: NaN, modelId: 'atlas', active: true },
  { x: 1, z: 1, yaw: 0, modelId: 'unknown-model', active: true },
  null,
];
view.update(mixed, { enabled: true });
assert.equal(view.stats.visible, 3, 'inactive, non-finite and unknown cars are skipped');
const fleet = Array.from({ length: 80 }, (_, i) => ({ x: i * 9, z: i * 7, yaw: i, modelId: 'lantern', active: true }));
view.update(fleet, { enabled: true });
assert.equal(view.stats.visible, CAPACITY, 'the pool never exceeds the traffic capacity');
assert.equal(lamps.count, CAPACITY * 2); assert.equal(ground.count, CAPACITY);
view.update([], { enabled: true });
assert.equal(view.stats.drawCalls, 0, 'zero cars means zero added draws');
view.update(null, { enabled: true });
assert.equal(view.stats.drawCalls, 0, 'a missing iterable is treated as day');
view.update(cars, {});
assert.equal(view.stats.drawCalls, 0, 'default options mean day');
assert.equal(disposals, 0);
view.dispose(); view.dispose(); view.update(cars, { enabled: true });
assert.equal(disposals, resources.length, 'every owned GPU resource disposed exactly once');
assert.equal(scene.children.length, 0); assert.equal(view.stats.visible, 0); assert(view.stats.disposed);
assert.equal(countLights(), 0, 'no light leaks after disposal');
console.log('Capital traffic headlights: capacity-bounded pool, day zero draws, per-model belt heights, invalid cars skipped, decal-only and exact disposal PASS');
