import * as THREE from '../../assets/car-arcade/vendor/three.module.js';
import { CAPITAL_BY_ID as BY_ID } from '../../assets/car-arcade/fleet.js';

// Matches the authored belt heights and round front lamps in models.js.
const BELT = { bricklet: .56, pip: .52, parcel: .49, finch: .56, lantern: .54, comet: .55, orchard: .52, pebble: .53, dockside: .48, horizon: .56, morrow: .61, gravel: .53, relay: .55, tempest: .58, atlas: .52, sunray: .57 };
const SEGMENTS = 8, REACH = 30, STEP = REACH / SEGMENTS, GROWTH = .4625;
const LAMP_COLOR = 0xfff4cf, GROUND_COLOR = 0xffedbe, GROUND_OPACITY = .58, TRAFFIC_GROUND_OPACITY = .45;
const MAX_POINT_LIGHT = 2.2, LIGHT_DISTANCE = 26, LIGHT_DECAY = 1.6;
// ponytail: mirrors the CAPACITY constant in traffic-view.js (not exported there); keep in sync.
const TRAFFIC_CAPACITY = 56;

function beamTexture() {
  const pixels = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const i = (y * 32 + x) * 4;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = 255;
    pixels[i + 3] = Math.round(255 * Math.max(0, 1 - ((x - 15.5) / 15.5) ** 2) ** 2 * Math.min(1, y / 3, (31 - y) / 3));
  }
  const texture = new THREE.DataTexture(pixels, 32, 32); texture.needsUpdate = true;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  return texture;
}

// One controlled car only. Ground illumination is a bounded additive decal,
// avoiding real lights, shadow maps and an extra render pass on low-end GPUs.
// One real PointLight rides the car front so night surfaces near the player
// actually brighten; its intensity ramps with darkness and it is the only
// real light the game ever adds.
export function createHeadlightsView(scene, { heightAt }) {
  const root = new THREE.Group(); root.name = 'Player headlights'; scene.add(root);
  const texture = beamTexture();
  const lampGeometry = new THREE.PlaneGeometry(1, 1); lampGeometry.rotateY(Math.PI);
  const groundGeometry = new THREE.PlaneGeometry(1, 1); groundGeometry.rotateX(-Math.PI / 2);
  const lampMaterial = new THREE.MeshBasicMaterial({ color: LAMP_COLOR, toneMapped: false });
  const groundMaterial = new THREE.MeshBasicMaterial({ color: GROUND_COLOR, map: texture, transparent: true, opacity: GROUND_OPACITY,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const light = new THREE.PointLight(GROUND_COLOR, 0, LIGHT_DISTANCE, LIGHT_DECAY);
  light.name = 'Player headlight point light'; light.visible = false;
  function batch(geometry, material, count, name) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = name; mesh.frustumCulled = false; mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(mesh); return mesh;
  }
  const lamps = batch(lampGeometry, lampMaterial, 2, 'Self-lit front lamps');
  const ground = batch(groundGeometry, groundMaterial, SEGMENTS * 2, 'Forward ground illumination');
  root.add(light);
  const pose = new THREE.Object3D(), carPose = new THREE.Object3D(), point = new THREE.Vector3(), color = new THREE.Color();
  for (let i = 0; i < SEGMENTS * 2; i++) ground.setColorAt(i, color.setScalar((1 - Math.floor(i / 2) / SEGMENTS) ** 1.0));
  const stats = { visible: 0, lamps: 0, groundPatches: 0, drawCalls: 0, maxDrawCalls: 2, triangles: 0,
    geometries: 2, materials: 2, textures: 1, capacity: 1, lights: 0, disposed: false };
  let disposed = false, lastX, lastZ, lastYaw, lastModel;
  function hide() {
    root.visible = false; lamps.count = ground.count = 0; light.visible = false; light.intensity = 0;
    stats.visible = stats.lamps = stats.groundPatches = stats.drawCalls = stats.triangles = stats.lights = 0;
  }
  function update(vehicle, { enabled = false, interiorId = null, dark = 1 } = {}) {
    if (disposed) return;
    if (!enabled || interiorId || !vehicle || vehicle.active === false || vehicle.interiorId ||
      !Number.isFinite(vehicle.x) || !Number.isFinite(vehicle.z) || !Number.isFinite(vehicle.yaw)) { hide(); return; }
    const car = BY_ID[vehicle.modelId];
    if (!car) { hide(); return; }
    // Darkness ramp (0 day, 1 full night) drives the single real light; the
    // decals stay constant while the night gate is open.
    const amount = Math.max(0, Math.min(1, Number.isFinite(dark) ? dark : 1));
    light.visible = amount > 0; light.intensity = MAX_POINT_LIGHT * amount; stats.lights = amount > 0 ? 1 : 0;
    if (root.visible && vehicle.x === lastX && vehicle.z === lastZ && vehicle.yaw === lastYaw && car.id === lastModel) return;
    hide();
    const { x, z, yaw } = vehicle, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const y = heightAt(x, z), front = heightAt(x + fx * 2, z + fz * 2), rear = heightAt(x - fx * 2, z - fz * 2);
    if (!Number.isFinite(y) || !Number.isFinite(front) || !Number.isFinite(rear)) return;
    const round = car.id === 'bricklet' || car.id === 'pip' || car.id === 'pebble';
    carPose.position.set(x, y + .18, z); carPose.rotation.set(Math.atan2(front - rear, 4), yaw, 0, 'YXZ'); carPose.updateMatrix();
    for (let side = 0; side < 2; side++) {
      const lateral = (side ? 1 : -1) * car.width / 2 * (round ? .63 : .61);
      point.set(lateral, car.height * BELT[car.id] * (round ? .78 : .80), -car.length / 2 - .014).applyMatrix4(carPose.matrix);
      pose.position.copy(point); pose.rotation.copy(carPose.rotation);
      pose.scale.set(round ? .20 : car.width / 2 * .42, round ? .20 : .095, 1); pose.updateMatrix(); lamps.setMatrixAt(side, pose.matrix);
      for (let j = 0; j < SEGMENTS; j++) {
        const distance = car.length / 2 + .25 + (j + .5) * STEP, width = .8 + (j + .5) * GROWTH;
        const px = x + fx * distance + rx * lateral, pz = z + fz * distance + rz * lateral;
        const a = heightAt(px - fx * STEP / 2, pz - fz * STEP / 2), b = heightAt(px + fx * STEP / 2, pz + fz * STEP / 2);
        const left = heightAt(px - rx * width / 2, pz - rz * width / 2), right = heightAt(px + rx * width / 2, pz + rz * width / 2);
        if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(left) || !Number.isFinite(right)) { hide(); return; }
        pose.position.set(px, (a + b + left + right) / 4 + .045, pz);
        pose.rotation.set(Math.atan2(b - a, STEP), yaw, Math.atan2(right - left, width), 'YXZ');
        pose.scale.set(width, 1, STEP * 1.12); pose.updateMatrix(); ground.setMatrixAt(j * 2 + side, pose.matrix);
      }
    }
    light.position.set(0, car.height * BELT[car.id] * (round ? .78 : .80), -car.length / 2 - .2).applyMatrix4(carPose.matrix);
    light.visible = amount > 0; light.intensity = MAX_POINT_LIGHT * amount; stats.lights = amount > 0 ? 1 : 0;
    lastX = x; lastZ = z; lastYaw = yaw; lastModel = car.id;
    root.visible = true; lamps.count = 2; ground.count = SEGMENTS * 2;
    lamps.instanceMatrix.needsUpdate = ground.instanceMatrix.needsUpdate = true;
    stats.visible = 1; stats.lamps = 2; stats.groundPatches = SEGMENTS * 2; stats.drawCalls = 2; stats.triangles = 36;
  }
  function dispose() {
    if (disposed) return;
    hide(); disposed = true; root.removeFromParent(); lamps.dispose(); ground.dispose(); light.dispose();
    lampGeometry.dispose(); groundGeometry.dispose(); lampMaterial.dispose(); groundMaterial.dispose(); texture.dispose(); stats.disposed = true;
  }
  hide();
  return { update, stats, dispose };
}

// Ambient road traffic. Same decal pipeline as the player: paired instanced
// lamp quads at belt height plus one terrain-draped ground beam per active
// car, bounded by the traffic-view capacity. Decals only, no real lights, so
// day and empty streets stay at zero added draws.
export function createTrafficHeadlightsView(scene, { heightAt, vehicleHeightAt = null } = {}) {
  const root = new THREE.Group(); root.name = 'Traffic headlights'; scene.add(root);
  const texture = beamTexture();
  const lampGeometry = new THREE.PlaneGeometry(1, 1); lampGeometry.rotateY(Math.PI);
  const groundGeometry = new THREE.PlaneGeometry(1, 1); groundGeometry.rotateX(-Math.PI / 2);
  const lampMaterial = new THREE.MeshBasicMaterial({ color: LAMP_COLOR, toneMapped: false });
  const groundMaterial = new THREE.MeshBasicMaterial({ color: GROUND_COLOR, map: texture, transparent: true, opacity: TRAFFIC_GROUND_OPACITY,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
  function batch(geometry, material, count, name) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = name; mesh.frustumCulled = false; mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(mesh); return mesh;
  }
  const lamps = batch(lampGeometry, lampMaterial, TRAFFIC_CAPACITY * 2, 'Traffic front lamps');
  const ground = batch(groundGeometry, groundMaterial, TRAFFIC_CAPACITY, 'Traffic ground beams');
  const pose = new THREE.Object3D(), carPose = new THREE.Object3D(), point = new THREE.Vector3(), heightPose = { x: 0, z: 0, yaw: 0 };
  function sample(x, z, car) {
    if (!vehicleHeightAt) return heightAt(x, z);
    heightPose.x = x; heightPose.z = z;
    return vehicleHeightAt(heightPose, car.edge?.road || null);
  }
  const stats = { visible: 0, lamps: 0, groundPatches: 0, drawCalls: 0, maxDrawCalls: 2, triangles: 0,
    geometries: 2, materials: 2, textures: 1, capacity: TRAFFIC_CAPACITY, lights: 0, disposed: false };
  let disposed = false;
  function hide() {
    root.visible = false; lamps.count = ground.count = 0;
    stats.visible = stats.lamps = stats.groundPatches = stats.drawCalls = stats.triangles = 0;
  }
  function update(cars, { enabled = false } = {}) {
    if (disposed) return;
    hide();
    if (!enabled || !Array.isArray(cars)) return;
    let visible = 0;
    for (const car of cars) {
      if (visible >= TRAFFIC_CAPACITY) break;
      if (!car || car.active === false || !Number.isFinite(car.x) || !Number.isFinite(car.z) || !Number.isFinite(car.yaw)) continue;
      const model = BY_ID[car.modelId];
      if (!model) continue;
      // Unlisted traffic models reuse the fleet median belt height.
      const belt = BELT[model.id] ?? .55;
      const { x, z, yaw } = car, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const y = sample(x, z, car), front = sample(x + fx * 2, z + fz * 2, car), rear = sample(x - fx * 2, z - fz * 2, car);
      if (!Number.isFinite(y) || !Number.isFinite(front) || !Number.isFinite(rear)) continue;
      const round = model.id === 'bricklet' || model.id === 'pip' || model.id === 'pebble';
      carPose.position.set(x, y + .18, z); carPose.rotation.set(Math.atan2(front - rear, 4), yaw, 0, 'YXZ'); carPose.updateMatrix();
      for (let side = 0; side < 2; side++) {
        const lateral = (side ? 1 : -1) * model.width / 2 * (round ? .63 : .61);
        point.set(lateral, model.height * belt * (round ? .78 : .80), -model.length / 2 - .014).applyMatrix4(carPose.matrix);
        pose.position.copy(point); pose.rotation.copy(carPose.rotation);
        pose.scale.set(round ? .20 : model.width / 2 * .42, round ? .20 : .095, 1); pose.updateMatrix();
        lamps.setMatrixAt(visible * 2 + side, pose.matrix);
      }
      // One terrain-draped beam quad spans the same reach as the player cone.
      const width = 3.2, distance = model.length / 2 + .25 + REACH / 2;
      const px = x + fx * distance, pz = z + fz * distance;
      const a = sample(px - fx * REACH / 2, pz - fz * REACH / 2, car), b = sample(px + fx * REACH / 2, pz + fz * REACH / 2, car);
      const left = sample(px - rx * width / 2, pz - rz * width / 2, car), right = sample(px + rx * width / 2, pz + rz * width / 2, car);
      if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(left) || !Number.isFinite(right)) continue;
      pose.position.set(px, (a + b + left + right) / 4 + .045, pz);
      pose.rotation.set(Math.atan2(b - a, REACH), yaw, Math.atan2(right - left, width), 'YXZ');
      pose.scale.set(width, 1, REACH * 1.12); pose.updateMatrix(); ground.setMatrixAt(visible, pose.matrix);
      visible++;
    }
    if (!visible) return;
    root.visible = true; lamps.count = visible * 2; ground.count = visible;
    lamps.instanceMatrix.needsUpdate = ground.instanceMatrix.needsUpdate = true;
    stats.visible = visible; stats.lamps = visible * 2; stats.groundPatches = visible;
    stats.drawCalls = 2; stats.triangles = visible * 6;
  }
  function dispose() {
    if (disposed) return;
    hide(); disposed = true; root.removeFromParent(); lamps.dispose(); ground.dispose();
    lampGeometry.dispose(); groundGeometry.dispose(); lampMaterial.dispose(); groundMaterial.dispose(); texture.dispose(); stats.disposed = true;
  }
  hide();
  return { update, stats, dispose };
}
