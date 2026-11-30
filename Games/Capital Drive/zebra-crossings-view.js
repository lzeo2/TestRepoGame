import * as THREE from '../../assets/car-arcade/vendor/three.module.js';
import { ZEBRA_LIMITS } from './zebra-crossings.js';
import { indexStreetlights } from './streetlights.js';
import { STREET_PALETTE } from './street-palette.js';

export const ZEBRA_VIEW_LIMITS = Object.freeze({ ...ZEBRA_LIMITS, range: 520, refreshTile: 55 });

// Static road paint in one instanced mesh, streamed by focus tile exactly like
// the streetlight columns and identical in day and night.
export function createZebraCrossingsView(scene, crossings = [], heightAt = () => 0) {
  const limits = ZEBRA_VIEW_LIMITS;
  const geometry = new THREE.BoxGeometry(1, .02, 1);
  const material = new THREE.MeshBasicMaterial({ color: STREET_PALETTE.paint, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -3 });
  const stripes = new THREE.InstancedMesh(geometry, material, limits.maxInstances);
  stripes.name = 'Signalised zebra crossings';
  stripes.count = 0; stripes.visible = false; stripes.frustumCulled = false;
  stripes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  stripes.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(limits.maxInstances * 3), 3)
    .setUsage(THREE.DynamicDrawUsage);
  scene.add(stripes);
  const valid = crossings.filter(crossing => [crossing.x, crossing.z, crossing.roadYaw, crossing.driveWidth, crossing.count]
    .every(Number.isFinite));
  const nearby = indexStreetlights(valid, limits.refreshTile);
  const stats = { sources: crossings.length, crossings: 0, instances: 0, drawCalls: 0,
    maxDrawCalls: limits.maxDrawCalls, capacity: limits.maxInstances, range: limits.range,
    geometries: 1, materials: 1, textures: 0, lights: 0, queries: 0, matrixWrites: 0, disposed: false };
  const pose = new THREE.Object3D(), tint = new THREE.Color(), scratch = [];
  let lastX, lastZ;

  function update(focus) {
    if (stats.disposed) return;
    const ok = Number.isFinite(focus?.x) && Number.isFinite(focus?.z);
    const tx = ok ? Math.floor(focus.x / limits.refreshTile) : null, tz = ok ? Math.floor(focus.z / limits.refreshTile) : null;
    if (tx === lastX && tz === lastZ) return;
    lastX = tx; lastZ = tz;
    let index = 0, placed = 0;
    if (ok) {
      const x = (tx + .5) * limits.refreshTile, z = (tz + .5) * limits.refreshTile;
      nearby(x, z, limits.range, scratch); stats.queries++;
      scratch.sort((a, b) => a.id.localeCompare(b.id));
      for (const crossing of scratch) {
        const step = limits.stripeWidth + limits.stripeGap;
        const halfSpan = (crossing.driveWidth + limits.overhang * 2) / 2;
        const sin = Math.sin(crossing.roadYaw), cos = Math.cos(crossing.roadYaw);
        const ex = cos * halfSpan, ez = -sin * halfSpan;
        for (let i = 0; i < crossing.count && index < limits.maxInstances; i++) {
          const along = (i - (crossing.count - 1) / 2) * step;
          const px = crossing.x + sin * along, pz = crossing.z + cos * along;
          const h1 = heightAt(px - ex, pz - ez), h2 = heightAt(px + ex, pz + ez);
          if (![h1, h2].every(Number.isFinite)) continue;
          pose.position.set(px, (h1 + h2) / 2 + .115, pz);
          pose.rotation.set(0, crossing.roadYaw, Math.atan2(h2 - h1, halfSpan * 2), 'YXZ');
          pose.scale.set(halfSpan * 2, 1, limits.stripeWidth);
          pose.updateMatrix();
          stripes.setMatrixAt(index, pose.matrix);
          let hash = i * 37;
          for (let c = 0; c < crossing.id.length; c++) hash = (hash * 31 + crossing.id.charCodeAt(c)) % 997;
          stripes.setColorAt(index, tint.setHex(0xe6e4d5).multiplyScalar(.85 + .15 * hash / 997));
          index++; stats.matrixWrites++;
        }
        placed++;
      }
    }
    stripes.count = index; stripes.visible = index > 0;
    stripes.instanceMatrix.needsUpdate = true; stripes.instanceColor.needsUpdate = true;
    stats.crossings = placed; stats.instances = index; stats.drawCalls = index > 0 ? 1 : 0;
  }

  function dispose() {
    if (stats.disposed) return;
    update(null); stats.disposed = true;
    stripes.removeFromParent(); stripes.dispose(); geometry.dispose(); material.dispose();
  }
  return { update, get stats() { return Object.freeze({ ...stats }); }, dispose };
}
