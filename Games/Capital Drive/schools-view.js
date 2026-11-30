// School identity overlays: one small hall + wing + flagpole + signage
// per school, all schools sharing four instanced geometries (4 draw calls
// total for the whole layer, <= 40 tris per school). Day-only detail, no
// lights, no collision: schools sit on grass areas already in the world.
// Cross-referenced schools (Telopea campus, St Edmund's chapel, Garran
// building) keep their existing meshes and get a marker only.
// Fence height and signage art are original procedural artwork; anchors and
// provenance live in schools.js.
import * as THREE from '../../assets/car-arcade/vendor/three.module.js';
import { STREET_PALETTE } from './street-palette.js';

export const SCHOOLS_VIEW_LIMITS = Object.freeze({
  maxDrawCalls: 4, range: 900, refreshTile: 120,
  hallSize: Object.freeze([14, 7, 9]), wingSize: Object.freeze([8, 4.5, 6]),
  poleHeight: 9, signSize: Object.freeze([3.4, 1.5]),
});

const PALETTES = Object.freeze({
  'warm-brick': Object.freeze({ hall: 0xa9604a, wing: 0x9b5a45, sign: STREET_PALETTE.signage }),
  'grey-stone': Object.freeze({ hall: 0x8f8d86, wing: 0x7d7b74, sign: STREET_PALETTE.signage }),
  'cream-weatherboard': Object.freeze({ hall: 0xe8e0c9, wing: 0xd9cfae, sign: STREET_PALETTE.signage }),
});

export function createSchoolsView(scene, schools = [], heightAt = () => 0) {
  const limits = SCHOOLS_VIEW_LIMITS;
  const hallGeometry = new THREE.BoxGeometry(...limits.hallSize);
  const wingGeometry = new THREE.BoxGeometry(...limits.wingSize);
  const poleGeometry = new THREE.CylinderGeometry(.12, .16, 1, 6, 1, true);
  const signGeometry = new THREE.PlaneGeometry(...limits.signSize);
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const cap = Math.max(1, schools.length * 4);
  const hall = new THREE.InstancedMesh(hallGeometry, material, cap);
  const wing = new THREE.InstancedMesh(wingGeometry, material, cap);
  const pole = new THREE.InstancedMesh(poleGeometry, material, cap);
  const sign = new THREE.InstancedMesh(signGeometry, material, cap);
  hall.name = 'School halls'; wing.name = 'School classroom wings';
  pole.name = 'School flagpoles'; sign.name = 'School signage planes';
  const meshes = [hall, wing, pole, sign];
  for (const mesh of meshes) {
    mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    scene.add(mesh);
  }
  const stats = { schools: 0, placedSchools: schools.length, drawCalls: 0, maxDrawCalls: limits.maxDrawCalls,
    instances: 0, matrixWrites: 0, geometries: 4, materials: 1, lights: 0, disposed: false };
  const pose = new THREE.Object3D(), color = new THREE.Color();
  let lastX, lastZ;

  function write(mesh, index, x, y, z, shade, sx = 1, sy = 1, yaw = 0) {
    pose.position.set(x, y, z); pose.rotation.set(0, yaw, 0);
    pose.scale.set(sx, sy, sx); pose.updateMatrix();
    mesh.setMatrixAt(index, pose.matrix);
    mesh.setColorAt(index, color.setHex(shade));
    stats.matrixWrites++;
  }

  function select(focus) {
    const ok = Number.isFinite(focus?.x) && Number.isFinite(focus?.z);
    const tx = ok ? Math.floor(focus.x / limits.refreshTile) : null;
    const tz = ok ? Math.floor(focus.z / limits.refreshTile) : null;
    if (tx === lastX && tz === lastZ) return false; // same focus tile: no re-upload
    lastX = tx; lastZ = tz;
    const counts = [0, 0, 0, 0]; // hall, wing, pole, sign
    if (ok) {
      for (const school of schools) {
        if ((school.x - focus.x) ** 2 + (school.z - focus.z) ** 2 > limits.range ** 2) continue;
        const palette = PALETTES[school.palette] || PALETTES['warm-brick'];
        const y = heightAt(school.x, school.z);
        if (!Number.isFinite(y)) continue;
        if (!school.crossRef) {
          // Hall fronting the entrance hint, wing set back to its side.
          write(hall, counts[0]++, school.x, y + limits.hallSize[1] / 2, school.z, palette.hall);
          write(wing, counts[1]++, school.x + 11, y + limits.wingSize[1] / 2, school.z + 5, palette.wing);
        }
        write(pole, counts[2]++, school.x + 8, y + limits.poleHeight / 2, school.z - 6, 0xd8d8d2, 1, limits.poleHeight);
        write(sign, counts[3]++, school.entranceHint.x ?? school.x, y + 2.6, school.entranceHint.z ?? school.z, palette.sign);
      }
    }
    let visibleMeshes = 0;
    meshes.forEach((mesh, i) => {
      mesh.count = counts[i];
      mesh.instanceMatrix.needsUpdate = counts[i] > 0;
      mesh.instanceColor.needsUpdate = counts[i] > 0;
      mesh.visible = counts[i] > 0;
      if (mesh.visible) visibleMeshes++;
    });
    stats.schools = counts[2]; // every school places a flagpole, cross-referenced or not
    stats.instances = counts[0] + counts[1] + counts[2] + counts[3];
    stats.drawCalls = visibleMeshes;
  }

  return {
    update(focus) {
      if (stats.disposed) return;
      select(focus);
    },
    get stats() { return Object.freeze({ ...stats }); },
    dispose() {
      if (stats.disposed) return;
      select(null);
      stats.disposed = true;
      for (const mesh of meshes) {
        mesh.removeFromParent(); mesh.dispose(); mesh.geometry.dispose();
      }
      material.dispose();
    },
  };
}
