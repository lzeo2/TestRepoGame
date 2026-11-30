// Named sports-ground identity: instanced floodlight towers on the named
// ovals (Manuka Oval is rendered by landmarks-view.js and stays absent),
// low fence posts around the tennis courts, and simple goalposts on the
// Duntroon military fields. Two instanced meshes total (<= 2 draw calls for
// the whole layer), day-only, no lights, no collision changes. Streaming
// follows the streetlights.js focus-tile pattern; extents are estimated
// from the cached polygon bounding boxes documented in sports-grounds.js.
// Pole heights, fence spacing and crossbar art are original procedural
// artwork, not surveyed hardware.
import * as THREE from '../../assets/car-arcade/vendor/three.module.js';
import { STREET_PALETTE } from './street-palette.js';
import { indexStreetlights } from './streetlights.js';

export const SPORTS_GROUNDS_VIEW_LIMITS = Object.freeze({
  maxDrawCalls: 2, range: 900, refreshTile: 120,
  poleCap: 512, crossbarCap: 32, floodHeight: 18, fenceHeight: 1.1,
  fenceSpacing: 6, goalWidth: 7, goalHeight: 6,
});

export function createSportsGroundsView(scene, grounds = [], heightAt = () => 0) {
  const limits = SPORTS_GROUNDS_VIEW_LIMITS;
  const poleGeometry = new THREE.CylinderGeometry(.14, .2, 1, 6, 1, true);
  const crossbarGeometry = new THREE.BoxGeometry(1, 1, 1);
  const poleMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const steel = STREET_PALETTE.steel, timber = STREET_PALETTE.timber;
  const poles = new THREE.InstancedMesh(poleGeometry, poleMaterial, limits.poleCap);
  const crossbars = new THREE.InstancedMesh(crossbarGeometry, poleMaterial, limits.crossbarCap);
  poles.name = 'Sports-ground poles: floodlights, fences and goalposts';
  crossbars.name = 'Sports-ground goalpost crossbars';
  for (const mesh of [poles, crossbars]) {
    mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count * 3), 3);
    scene.add(mesh);
  }
  const valid = grounds.filter(ground => [ground.x, ground.z, ground.kind].every(v => v !== undefined));
  const query = indexStreetlights(valid, 160);
  const stats = { grounds: 0, placedGrounds: valid.length, namedPitches: valid.length,
    ovals: valid.filter(ground => ground.kind === 'oval').length,
    tennis: valid.filter(ground => ground.kind === 'tennis').length,
    military: valid.filter(ground => ground.kind === 'military').length,
    poleInstances: 0, crossbarInstances: 0, drawCalls: 0, maxDrawCalls: limits.maxDrawCalls,
    queries: 0, matrixWrites: 0, geometries: 2, materials: 1, lights: 0, disposed: false };
  const pose = new THREE.Object3D(), color = new THREE.Color(), nearby = [];
  let lastX, lastZ, visible = [];

  function writePole(index, x, y, z, height, shade) {
    pose.position.set(x, y + height / 2, z); pose.rotation.set(0, 0, 0);
    pose.scale.set(1, height, 1); pose.updateMatrix();
    poles.setMatrixAt(index, pose.matrix);
    poles.setColorAt(index, color.setHex(shade));
    stats.matrixWrites++;
  }
  function writeBar(index, x, y, z, along, yaw, shade) {
    pose.position.set(x, y, z); pose.rotation.set(0, yaw, 0);
    pose.scale.set(along, .09, .09); pose.updateMatrix();
    crossbars.setMatrixAt(index, pose.matrix);
    crossbars.setColorAt(index, color.setHex(shade));
    stats.matrixWrites++;
  }

  function select(focus) {
    const ok = Number.isFinite(focus?.x) && Number.isFinite(focus?.z);
    const tx = ok ? Math.floor(focus.x / limits.refreshTile) : null;
    const tz = ok ? Math.floor(focus.z / limits.refreshTile) : null;
    if (tx === lastX && tz === lastZ) return false;
    lastX = tx; lastZ = tz;
    let poleCount = 0, barCount = 0;
    if (ok) {
      const x = (tx + .5) * limits.refreshTile, z = (tz + .5) * limits.refreshTile;
      nearby.length = 0; query(x, z, limits.range, nearby); stats.queries++;
      for (const ground of [...nearby].sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
        const y = heightAt(ground.x, ground.z);
        if (!Number.isFinite(y)) continue;
        const hx = ground.halfX || 30, hz = ground.halfZ || 30;
        if (ground.kind === 'oval') {
          // Four floodlight towers set just inside each bounding corner.
          for (const sx of [-1, 1]) for (const sz of [-1, 1])
            writePole(poleCount++, ground.x + sx * hx * .85, y, ground.z + sz * hz * .85, limits.floodHeight, steel);
        } else if (ground.kind === 'tennis') {
          // Low chain fence posts around the court bounding rectangle.
          for (let along = -hx; along <= hx; along += limits.fenceSpacing) {
            writePole(poleCount++, ground.x + along, y, ground.z - hz, limits.fenceHeight, steel);
            writePole(poleCount++, ground.x + along, y, ground.z + hz, limits.fenceHeight, steel);
          }
          for (let along = -hz + limits.fenceSpacing; along < hz; along += limits.fenceSpacing) {
            writePole(poleCount++, ground.x - hx, y, ground.z + along, limits.fenceHeight, steel);
            writePole(poleCount++, ground.x + hx, y, ground.z + along, limits.fenceHeight, steel);
          }
        } else if (ground.kind === 'military') {
          // Simple goalposts at each end of the long axis, crossbar between.
          const alongX = hx >= hz, half = Math.min(limits.goalWidth / 2, (alongX ? hz : hx) * .8);
          for (const end of [-1, 1]) {
            const ex = alongX ? ground.x + end * hx : ground.x;
            const ez = alongX ? ground.z : ground.z + end * hz;
            const ax = alongX ? 0 : half, az = alongX ? half : 0;
            writePole(poleCount++, ex - ax, y, ez - az, limits.goalHeight, timber);
            writePole(poleCount++, ex + ax, y, ez + az, limits.goalHeight, timber);
            writeBar(barCount++, ex, y + limits.goalHeight, ez, half * 2, alongX ? 0 : Math.PI / 2, timber);
          }
        }
      }
    }
    poles.count = Math.min(poleCount, limits.poleCap);
    crossbars.count = Math.min(barCount, limits.crossbarCap);
    poles.instanceMatrix.needsUpdate = poles.count > 0;
    crossbars.instanceMatrix.needsUpdate = crossbars.count > 0;
    poles.instanceColor.needsUpdate = poles.count > 0;
    crossbars.instanceColor.needsUpdate = crossbars.count > 0;
    poles.visible = poles.count > 0; crossbars.visible = crossbars.count > 0;
    stats.poleInstances = poles.count; stats.crossbarInstances = crossbars.count;
    stats.drawCalls = (poles.visible ? 1 : 0) + (crossbars.visible ? 1 : 0);
    stats.grounds = nearby.length;
    visible = nearby.slice();
    return true;
  }

  return {
    update(focus) {
      if (stats.disposed) return;
      select(focus);
    },
    get stats() { return Object.freeze({ ...stats }); },
    get visibleGroundIds() { return Object.freeze(visible.map(ground => String(ground.id))); },
    dispose() {
      if (stats.disposed) return;
      select(null);
      stats.disposed = true;
      for (const mesh of [poles, crossbars]) {
        mesh.removeFromParent(); mesh.dispose(); mesh.geometry.dispose();
      }
      poleMaterial.dispose(); nearby.length = 0; visible = [];
    },
  };
}
