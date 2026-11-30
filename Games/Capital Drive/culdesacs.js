// Dead-end road analysis and turning-circle placement. The OSM snapshot
// carries residential spurs that stop in nothing; a small paved disc reads as
// a cul-de-sac cap instead of a broken road. Major classes are reported but
// never faked: arterials keep their surveyed ends.
import { STREET_PALETTE } from './street-palette.js';
import * as THREE from '../../assets/car-arcade/vendor/three.module.js';

export const CUL_DE_SAC_LIMITS = Object.freeze({
  isolationRadius: 18, cap: 40,
  residentialRadius: 4.5, serviceRadius: 3,
});

const MINOR = new Set(['residential', 'living_street', 'service']);
const MAJOR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);

function segmentDistance(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

// A dead end is a polyline endpoint with no OTHER road within the isolation
// radius. Grid-indexed so 5k roads x 2 ends stays cheap.
export function deadEnds(roads, limits = CUL_DE_SAC_LIMITS) {
  const cell = limits.isolationRadius * 2, grid = new Map();
  const segments = [];
  for (const road of roads || []) for (let i = 1; i < road.points.length; i++) {
    const a = road.points[i - 1], b = road.points[i];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.01) continue;
    segments.push({ id: road.id, a, b });
    const x0 = Math.floor((Math.min(a[0], b[0]) - limits.isolationRadius) / cell), x1 = Math.floor((Math.max(a[0], b[0]) + limits.isolationRadius) / cell);
    const z0 = Math.floor((Math.min(a[1], b[1]) - limits.isolationRadius) / cell), z1 = Math.floor((Math.max(a[1], b[1]) + limits.isolationRadius) / cell);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const key = x + ',' + z;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(segments.at(-1));
    }
  }
  const nearby = (x, z) => {
    const seen = new Set(), out = [];
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const segment of grid.get((Math.floor(x / cell) + dx) + ',' + (Math.floor(z / cell) + dz)) || []) {
        if (seen.has(segment)) continue;
        seen.add(segment); out.push(segment);
      }
    }
    return out;
  };
  const minor = [], major = [];
  for (const road of roads || []) {
    for (const end of [road.points[0], road.points.at(-1)]) {
      let nearest = Infinity, neighbour = null;
      for (const segment of nearby(end[0], end[1])) {
        if (segment.id === road.id) continue;
        const distance = segmentDistance(end[0], end[1], segment.a, segment.b);
        if (distance < nearest) { nearest = distance; neighbour = segment.id; }
      }
      if (nearest <= limits.isolationRadius) continue;
      const type = road.type || 'residential';
      const entry = { id: road.id, name: road.name || '', type, x: end[0], z: end[1], isolation: nearest, neighbour };
      if (MINOR.has(type)) minor.push(entry);
      else if (MAJOR.has(type)) major.push(entry);
    }
  }
  return { minor, major };
}

// Deterministic treatment order: residential ends read as broken streets first,
// then the most isolated ends, tie-broken by id so reloads pick the same set.
export function culDeSacCaps(roads, limits = CUL_DE_SAC_LIMITS) {
  const { minor, major } = deadEnds(roads, limits);
  const rank = { residential: 0, living_street: 1, service: 2 };
  const chosen = minor
    .sort((a, b) => rank[a.type] - rank[b.type] || b.isolation - a.isolation || String(a.id).localeCompare(String(b.id)))
    .slice(0, limits.cap);
  const byRoad = new Map((roads || []).map(road => [road.id, road]));
  const caps = chosen.map(end => {
    const road = byRoad.get(end.id), points = road?.points || [[end.x, end.z]];
    const near = end.x === points[0][0] && end.z === points[0][1] ? points[1] || points[0] : points.at(-2) || points[0];
    const length = Math.hypot(end.x - near[0], end.z - near[1]) || 1;
    // Centre sits back along the road so the disc overlaps the paved end.
    const x = end.x + (near[0] - end.x) / length * (end.type === 'service' ? 1.2 : 2.4);
    const z = end.z + (near[1] - end.z) / length * (end.type === 'service' ? 1.2 : 2.4);
    return { ...end, x, z, radius: end.type === 'service' ? limits.serviceRadius : limits.residentialRadius };
  });
  return Object.freeze({ caps: Object.freeze(caps.map(Object.freeze)), skippedMinor: minor.length - caps.length, major: Object.freeze(major.map(Object.freeze)) });
}

export function createCulDeSacView(scene, roads, heightAt = () => 0) {
  const { caps, skippedMinor, major } = culDeSacCaps(roads);
  // ponytail: single static instanced disc, no streaming; 40 caps never move.
  const geometry = new THREE.CylinderGeometry(1, 1, 0.04, 14);
  geometry.rotateX(0);
  const material = new THREE.MeshLambertMaterial({ color: STREET_PALETTE.asphalt,
    polygonOffset: true, polygonOffsetFactor: -2 });
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, caps.length));
  mesh.name = 'Cul-de-sac turning circles'; mesh.count = 0; mesh.visible = false;
  scene.add(mesh);
  const pose = new THREE.Object3D();
  let placed = 0;
  for (let i = 0; i < caps.length; i++) {
    const cap = caps[i], y = heightAt(cap.x, cap.z);
    if (!Number.isFinite(y)) continue;
    pose.position.set(cap.x, y + 0.09, cap.z);
    pose.scale.set(cap.radius, 1, cap.radius);
    pose.updateMatrix();
    mesh.setMatrixAt(placed, pose.matrix);
    placed++;
  }
  mesh.count = placed; mesh.visible = placed > 0;
  mesh.instanceMatrix.needsUpdate = true;
  const stats = { caps: caps.length, placed, skippedMinor, deadEnds: caps.length, majorsReported: major.length, drawCalls: placed > 0 ? 1 : 0, geometries: 1, materials: 1, disposed: false };
  if (major.length) console.info(`[culdesacs] ${major.length} major-class dead ends left as surveyed:`, major.map(m => `${m.name || m.id} (${m.type}) at ${m.x.toFixed(0)},${m.z.toFixed(0)}`).join('; '));
  return {
    update() {},
    get stats() { return Object.freeze({ ...stats }); },
    dispose() { if (stats.disposed) return; stats.disposed = true; mesh.removeFromParent(); mesh.dispose(); geometry.dispose(); material.dispose(); },
  };
}
