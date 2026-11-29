// Distant skyline scenery: a fixed Brindabella-style ridge west of the city and
// a drifting cloud layer tied to the existing atmosphere weather factors.
// Static geometry, at most two draws, no lights, no per-frame allocations.
import * as THREE from '../../assets/car-arcade/vendor/three.module.js';

export const SKYLINE_SCENERY_LIMITS = Object.freeze({
  maxDrawCalls: 3, maxTriangles: 12000, cloudInstances: 24, ridges: 4, ridgeSegments: 64,
});

const CLOUD_Y_MIN = 180, CLOUD_Y_SPAN = 80, CLOUD_REGION = Object.freeze({ x0: -3600, x1: 4000, z0: -5600, z1: 4200 });

// Deterministic hash noise: same inputs, same skyline on every load.
function hashNoise(seed) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function cloudTexture() {
  const pixels = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const i = (y * 32 + x) * 4;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = 255;
    pixels[i + 3] = Math.round(255 * Math.max(0, 1 - Math.hypot((x - 15.5) / 15.5, (y - 15.5) / 15.5)) ** 2);
  }
  const map = new THREE.DataTexture(pixels, 32, 32);
  map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  return map;
}

// Ridge lines run straight at a fixed offset on one axis. Farther ridges are
// lighter (atmospheric perspective) and carry taller peaks. Vertices are fixed
// at creation; nothing here runs per frame.
function buildRidgeGeometry() {
  const segments = SKYLINE_SCENERY_LIMITS.ridgeSegments, columns = segments + 1;
  // Three west ridges (Brindabella range, game west is negative x) plus one
  // lower north-east-style hill line on the map's north edge (negative z).
  const ridges = [
    { axis: 'x', at: -3350, from: -2900, to: 4300, low: 40, high: 70, shade: 0x6a7683 },
    { axis: 'x', at: -3550, from: -2900, to: 4300, low: 55, high: 88, shade: 0x77818d },
    { axis: 'x', at: -3750, from: -2900, to: 4300, low: 70, high: 110, shade: 0x8b95a0 },
    { axis: 'z', at: -5800, from: -1200, to: 3800, low: 26, high: 58, shade: 0x7f8a95 },
  ];
  const ridgeCount = ridges.length, vertices = ridgeCount * columns * 2;
  const positions = new Float32Array(vertices * 3), colors = new Float32Array(vertices * 3);
  const indices = new Uint16Array(ridgeCount * segments * 6);
  const shade = new THREE.Color(), light = new THREE.Color(), crest = new THREE.Color(0xa9b3bd);
  let vertex = 0, triangle = 0;
  for (let r = 0; r < ridgeCount; r++) {
    const ridge = ridges[r], span = ridge.to - ridge.from;
    const phase = hashNoise(r * 7.13) * Math.PI * 2, frequency = 2.4 + hashNoise(r * 3.7) * 2.6;
    shade.setHex(ridge.shade); light.copy(shade).lerp(crest, .35);
    for (let i = 0; i < columns; i++) {
      const along = ridge.from + span * i / segments;
      const waves = Math.sin(i / segments * Math.PI * frequency + phase) * .62
        + Math.sin(i / segments * Math.PI * frequency * 2.7 + phase * 2) * .28
        + (hashNoise(i * 12.9898 + r * 78.233) - .5) * .22;
      const peak = ridge.low + Math.max(0, Math.min(1, waves + .5)) * (ridge.high - ridge.low);
      for (let edge = 0; edge < 2; edge++) {
        const v = vertex + i * 2 + edge, o = v * 3;
        const fixed = ridge.at, moving = along, y = edge === 0 ? 26 + peak : -80;
        if (ridge.axis === 'x') { positions[o] = fixed; positions[o + 1] = y; positions[o + 2] = moving; }
        else { positions[o] = moving; positions[o + 1] = y; positions[o + 2] = fixed; }
        const tone = edge === 0 ? light : shade;
        colors[o] = tone.r; colors[o + 1] = tone.g; colors[o + 2] = tone.b;
      }
    }
    for (let i = 0; i < segments; i++) {
      const a = vertex + i * 2, b = a + 1, c = a + 2, d = a + 3, o = triangle * 3;
      indices[o] = a; indices[o + 1] = b; indices[o + 2] = c;
      indices[o + 3] = b; indices[o + 4] = d; indices[o + 5] = c;
      triangle += 2;
    }
    vertex += columns * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

function buildCloudInstances() {
  const instances = [];
  for (let i = 0; i < SKYLINE_SCENERY_LIMITS.cloudInstances; i++) {
    const rx = hashNoise(i * 1.7 + .3), rz = hashNoise(i * 9.1 + .7), rs = hashNoise(i * 4.3 + .11);
    instances.push({
      x: CLOUD_REGION.x0 + rx * (CLOUD_REGION.x1 - CLOUD_REGION.x0),
      z: CLOUD_REGION.z0 + rz * (CLOUD_REGION.z1 - CLOUD_REGION.z0),
      y: CLOUD_Y_MIN + rs * CLOUD_Y_SPAN,
      w: 420 + rs * 560, d: 240 + rx * 340,
      driftX: 1.6 + rs * 2.4, driftZ: (hashNoise(i * 6.7 + .9) - .5) * 1.2,
      yaw: hashNoise(i * 2.9 + .5) * Math.PI,
    });
  }
  return instances;
}

export function createSkylineScenery(scene) {
  const limits = SKYLINE_SCENERY_LIMITS;
  const ridgeGeometry = buildRidgeGeometry();
  // Unlit and fog-exempt: fog would flatten the range into the haze plane, so
  // the haze tint is applied to the material instead, in update.
  const ridgeMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false });
  const ridge = new THREE.Mesh(ridgeGeometry, ridgeMaterial);
  ridge.name = 'Distant Brindabella-style ridge skyline';
  ridge.renderOrder = -2;
  scene.add(ridge);

  const texture = cloudTexture();
  const cloudGeometry = new THREE.PlaneGeometry(1, 1, 4, 4);
  cloudGeometry.rotateX(-Math.PI / 2);
  const cloudMaterial = new THREE.MeshBasicMaterial({ map: texture, color: 0xffffff, transparent: true, opacity: 0,
    depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const clouds = new THREE.InstancedMesh(cloudGeometry, cloudMaterial, limits.cloudInstances);
  clouds.name = 'Weather-tied drifting cloud layer';
  clouds.renderOrder = -1; clouds.count = limits.cloudInstances;
  clouds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(clouds);

  const instances = buildCloudInstances();
  const pose = new THREE.Object3D(), scratch = new THREE.Color(), hazeTint = new THREE.Color(0xa8b2ba);
  const ridgeTriangles = ridgeGeometry.index.count / 3;
  const cloudTriangles = cloudGeometry.index.count / 3 * limits.cloudInstances;
  const stats = { drawCalls: 2, maxDrawCalls: limits.maxDrawCalls, triangles: ridgeTriangles + cloudTriangles,
    maxTriangles: limits.maxTriangles, instances: limits.cloudInstances, ridges: limits.ridges,
    geometries: 2, materials: 2, textures: 1, lights: 0, disposed: false };
  let disposed = false;

  function wrap(value, low, span) {
    return low + ((value - low) % span + span) % span;
  }

  function update(state) {
    if (disposed || !state) return;
    const cloud = Math.max(0, Math.min(1, Number.isFinite(state.cloud) ? state.cloud : 0));
    const haze = Math.max(0, Math.min(1, Number.isFinite(state.haze) ? state.haze : 0));
    const hour = Number.isFinite(state.hour) ? state.hour : 15;
    const elapsed = Number.isFinite(state.elapsed) ? state.elapsed : 0;
    // Same smooth daylight curve the atmosphere snapshot uses for lights.
    const daylight = Math.max(0, Math.min(1, (Math.sin((hour - 6) / 24 * Math.PI * 2) + .3) / .8));
    scratch.setScalar(.18 + .82 * daylight).lerp(hazeTint, haze * .5);
    ridgeMaterial.color.copy(scratch);
    for (let i = 0; i < instances.length; i++) {
      const cloud0 = instances[i];
      pose.position.set(
        wrap(cloud0.x + elapsed * cloud0.driftX, CLOUD_REGION.x0, CLOUD_REGION.x1 - CLOUD_REGION.x0),
        cloud0.y,
        wrap(cloud0.z + elapsed * cloud0.driftZ, CLOUD_REGION.z0, CLOUD_REGION.z1 - CLOUD_REGION.z0));
      pose.rotation.set(0, cloud0.yaw, 0);
      pose.scale.set(cloud0.w, cloud0.d, 1);
      pose.updateMatrix();
      clouds.setMatrixAt(i, pose.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;
    clouds.visible = cloud > .01;
    // Clouds fade with the weather's cloud factor and dim overnight.
    clouds.material.opacity = cloud * .85 * (.35 + .65 * daylight);
  }

  function dispose() {
    if (disposed) return;
    scene.remove(ridge, clouds);
    ridgeGeometry.dispose(); ridgeMaterial.dispose();
    cloudGeometry.dispose(); cloudMaterial.dispose(); texture.dispose();
    disposed = true; stats.disposed = true;
  }

  update({ cloud: 0, haze: 0, hour: 15, elapsed: 0 });
  return { update, dispose, stats, ridge, clouds };
}
