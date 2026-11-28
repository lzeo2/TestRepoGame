import * as THREE from '../../assets/car-arcade/vendor/three.module.js';
import { roadProfile } from './road-network.js';
import { retailDistrict } from './districts.js';
import { suburbCharacter, rearGarden, buildingEra } from './suburb-character.js';
import { prepareWaterRing } from './water-contact.js';

// Original procedural streetscape details, anchored to the supplied footprints.
const CHUNK = 350;
const CELL = 100;
const MAX_FRONTAGES = 4200;
const PALETTE = { concrete: 0xaaa899, timber: 0x8a8068, hedge: 0x536d42, frame: 0xc9c6ac, pole: 0x747c75 };

// Positions/UVs stay float32. Static lighting inputs need only bounded byte
// precision; Three normalizes these attributes before the shader uses them.
function compactAttribute(values, itemSize, signed = false) {
  const scale = signed ? 127 : 255;
  const output = signed ? new Int8Array(values.length) : new Uint8Array(values.length);
  for (let i = 0; i < values.length; i++) output[i] = Math.round(Math.max(signed ? -1 : 0, Math.min(1, values[i])) * scale);
  return new THREE.BufferAttribute(output, itemSize, true);
}

export function createNeighbourhoodDetails(scene, map, heightAt, { lowGraphics = false, streaming = false } = {}) {
  const root = new THREE.Group();
  root.name = 'Neighbourhood details';
  scene.add(root);
  const chunks = new Map(), roadIndex = new Map(), buildingIndex = new Map(), parkIndex = new Map();
  const materials = [], textures = [], entries = [], backyardBarriers = [];
  // Planning stores source recipes and spatial keys, never distant vertex buffers.
  const sources = new Map(), gardenPlans = new Map();
  let planning = streaming, replaying = false, recipe = null, targetKey = null;
  const MAX_RESIDENT = 49, LOAD_RANGE = 525, EVICT_RANGE = 900;
  let queue = [], disposed = false;
  const managedShops = new Set(map.shoppingManagedBuildingIds || []);
  const managedCampus = new Set(map.campusBuildingIds || []);
  const gardenIndex = new Map(), drivewayIndex = new Map();
  const BACKYARD_TRIANGLE_LIMIT = 60000;
  let backyardBudgetTriangles = 0;
  const stats = { lowGraphics, streaming, residentBytes: 0, residentTriangles: 0, peakResidentBytes: 0, residentChunks: 0, loads: 0, evictions: 0, queue: 0, sourceChunks: 0, bufferBytes: 0, backyards: 0, backyardTriangles: 0, lawns: 0, rearGates: 0, clotheslines: 0, gardenBeds: 0, gardenSeats: 0, sheds: 0, apartmentEntries: 0, frontages: 0, driveways: 0, hedges: 0, fences: 0, letterboxes: 0, doors: 0, verandahs: 0, lamps: 0, benches: 0, bins: 0, stopPoles: 0, shopSigns: 0, retailAprons: 0, apronTriangles: 0, pavedArea: 0, chunks: 0, meshes: 0, triangles: 0 };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  materials.push(material);
  const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const bush = new THREE.IcosahedronGeometry(1, 0);
  const geometrySources = [box, bush];
  const matrix = new THREE.Matrix4(), normalMatrix = new THREE.Matrix3();
  const rotation = new THREE.Quaternion(), axis = new THREE.Vector3(0, 1, 0);
  const position = new THREE.Vector3(), size = new THREE.Vector3(), vertex = new THREE.Vector3(), normal = new THREE.Vector3(), color = new THREE.Color();
  const edgeAB = new THREE.Vector3(), edgeAC = new THREE.Vector3();
  const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const clamp = THREE.MathUtils.clamp;
  const cellKey = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  const nearby = (index, x, z) => index.get(cellKey(x, z)) || [];

  function indexItem(index, item, points, margin = 0) {
    if (replaying) return;
    const minX = Math.min(...points.map(p => p[0])) - margin, maxX = Math.max(...points.map(p => p[0])) + margin;
    const minZ = Math.min(...points.map(p => p[1])) - margin, maxZ = Math.max(...points.map(p => p[1])) + margin;
    for (let x = Math.floor(minX / CELL); x <= Math.floor(maxX / CELL); x++) for (let z = Math.floor(minZ / CELL); z <= Math.floor(maxZ / CELL); z++) {
      const key = `${x},${z}`;
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(item);
    }
  }
  let preparedRings=new WeakMap();
  function inside(x, z, points) {
    // Keep tiny inferred rectangles cheap; large immutable source outlines use
    // the shared exact parity narrow phase with a bounded per-view index.
    if(points.length>=32){
      let ring=preparedRings.get(points);
      if(!ring){ring=prepareWaterRing(points);preparedRings.set(points,ring);}
      return ring.contains(x,z);
    }
    let result = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i], b = points[j];
      if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) result = !result;
    }
    return result;
  }
  function project(x, z, a, b, min = 0, max = 1) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), min, max);
    const px = a[0] + t * dx, pz = a[1] + t * dz;
    return { x: px, z: pz, distance: Math.hypot(x - px, z - pz), t };
  }
  const inPark = (x, z) => nearby(parkIndex, x, z).some(a => inside(x, z, a.points));
  const inBuilding = (x, z, except) => nearby(buildingIndex, x, z).some(b => b !== except && inside(x, z, b.points));
  const inRoad = (x, z, margin = 0) => nearby(roadIndex, x, z).some(s => project(x, z, s.a, s.b).distance < s.width / 2 + margin);
  function batchAt(x, z, kind = 'solid') {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), key = `${cx},${cz}`;
    if (planning) { recipe?.keys.add(key); return null; }
    if (streaming && targetKey !== key) return null;
    if (!chunks.has(key)) {
      const group = new THREE.Group();
      group.name = `Frontages ${key}`;
      root.add(group);
      chunks.set(key, { x: (cx + 0.5) * CHUNK, z: (cz + 0.5) * CHUNK, group, batches: new Map() });
    }
    const chunk = chunks.get(key);
    if (kind === 'garden' && !chunk.detail) {
      chunk.detail = new THREE.Group(); chunk.detail.name = 'Nearby gardens'; chunk.group.add(chunk.detail);
    }
    if (!chunk.batches.has(kind)) chunk.batches.set(kind, { positions: [], normals: [], colors: [], uvs: [] });
    return chunk.batches.get(kind);
  }
  function triangle(batch, a, b, c, tint, shade = 1) {
    if (!batch) { stats.triangles++; return; }
    edgeAB.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    edgeAC.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    normal.crossVectors(edgeAB, edgeAC).normalize(); color.set(tint).multiplyScalar(shade);
    for (const p of [a, b, c]) { batch.positions.push(...p); batch.normals.push(normal.x, normal.y, normal.z); batch.colors.push(color.r, color.g, color.b); }
    stats.triangles++;
  }
  function solid(source, x, y, z, sx, sy, sz, tint, yaw = 0, kind = 'solid') {
    const batch = batchAt(x, z, kind);
    if (!batch) { stats.triangles += source.attributes.position.count / 3; return; }
    matrix.compose(position.set(x, y, z), rotation.setFromAxisAngle(axis, yaw), size.set(sx, sy, sz));
    normalMatrix.getNormalMatrix(matrix); color.set(tint);
    const p = source.attributes.position, n = source.attributes.normal;
    // Existing vertices carry a restrained weathered foot / cleaner cap. Keep
    // the pooled material and buffers unchanged, including on Performance/Low.
    const weather = 0.97 + hash(x * 0.13 + z * 0.19) * 0.06;
    for (let i = 0; i < p.count; i++) {
      vertex.fromBufferAttribute(p, i).applyMatrix4(matrix);
      normal.fromBufferAttribute(n, i).applyMatrix3(normalMatrix).normalize();
      const shade = weather * (source === box ? 0.92 + (p.getY(i) + 0.5) * 0.12 : 0.97 + (p.getY(i) + 1) * 0.03);
      batch.positions.push(vertex.x, vertex.y, vertex.z); batch.normals.push(normal.x, normal.y, normal.z); batch.colors.push(color.r * shade, color.g * shade, color.b * shade);
    }
    stats.triangles += p.count / 3;
  }
  function groundBox(x, z, sx, sy, sz, tint, yaw = 0) { solid(box, x, heightAt(x, z) + sy / 2, z, sx, sy, sz, tint, yaw); }
  function groundStrip(a, b, width, tint) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.2) return;
    const nx = -(b[1] - a[1]) / length * width / 2, nz = (b[0] - a[0]) / length * width / 2;
    const steps = Math.ceil(length / 2);
    for (let i = 0; i < steps; i++) {
      const x0 = THREE.MathUtils.lerp(a[0], b[0], i / steps), z0 = THREE.MathUtils.lerp(a[1], b[1], i / steps);
      const x1 = THREE.MathUtils.lerp(a[0], b[0], (i + 1) / steps), z1 = THREE.MathUtils.lerp(a[1], b[1], (i + 1) / steps);
      const p = (x, z) => [x, heightAt(x, z) + 0.12, z];
      const q = [p(x0 - nx, z0 - nz), p(x1 - nx, z1 - nz), p(x1 + nx, z1 + nz), p(x0 + nx, z0 + nz)];
      // Existing two-metre panels read as poured concrete, without extra seams
      // or geometry. Matching corners retain the exact terrain/approach surface.
      const shade = 0.96 + hash(a[0] * 0.17 + a[1] * 0.23 + i) * 0.08;
      const batch = batchAt(x0, z0); triangle(batch, q[0], q[2], q[1], tint, shade); triangle(batch, q[0], q[3], q[2], tint, shade);
    }
  }
  function planSource(build) {
    if (!streaming) { build(); return; }
    // Only these counters decide whether source detail is admitted. Replay uses
    // its original budget position, independent of the player's travel order.
    const before = { backyards: stats.backyards, backyardTriangles: stats.backyardTriangles, apronTriangles: stats.apronTriangles };
    const backyardBudget = backyardBudgetTriangles;
    const item = { build, before, backyardBudget, keys: new Set() };
    recipe = item; build(); recipe = null;
    for (const key of item.keys) {
      if (!sources.has(key)) sources.set(key, []);
      sources.get(key).push(item);
    }
    item.keys.clear();
  }
  const segments = [];
  for (const road of map.roads || []) {
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.2) continue;
      const profile = roadProfile(road);
      const width = profile.driveWidth, length = Math.hypot(b[0]-a[0],b[1]-a[1]);
      const ox = -(b[1]-a[1])/length*(width/2+2.5), oz = (b[0]-a[0])/length*(width/2+2.5);
      const item = { a, b, road, width, profile, points: [[a[0]-ox,a[1]-oz],[b[0]-ox,b[1]-oz],[b[0]+ox,b[1]+oz],[a[0]+ox,a[1]+oz]] };
      segments.push(item); indexItem(roadIndex, item, [a, b], 15);
    }
  }
  for (const b of map.buildings || []) if (b.points?.length >= 3) indexItem(buildingIndex, b, b.points, 3);
  for (const a of map.areas || []) if (a.points?.length >= 3 && /park|pitch|golf|nature_reserve|water|wood|forest/.test(a.type)) indexItem(parkIndex, a, a.points);

  function nearestStreet(x, z) {
    let best = null;
    const visited = new Set();
    for (let cx = -1; cx <= 1; cx++) for (let cz = -1; cz <= 1; cz++) for (const s of nearby(roadIndex, x + cx * CELL, z + cz * CELL)) {
      if (visited.has(s)) continue; visited.add(s);
      if (/motorway|trunk|service|link/.test(s.road.type)) continue;
      const p = project(x, z, s.a, s.b);
      if (!best || p.distance < best.distance) best = { ...p, segment: s };
    }
    return best;
  }
  function frontage(building) {
    let points = building.points;
    if (!points?.length) return null;
    const x = points.reduce((sum, p) => sum + p[0], 0) / points.length, z = points.reduce((sum, p) => sum + p[1], 0) / points.length;
    const street = nearestStreet(x, z);
    if (!street || street.distance > 85) return null;
    let face = null;
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 2) continue;
      const p = project(street.x, street.z, a, b, 0.2, 0.8);
      if (!face || p.distance < face.distance) face = { ...p, a, b };
    }
    if (!face || face.distance < street.segment.width / 2 + 3 || face.distance > 60) return null;
    const kerbPoint = project(face.x, face.z, street.segment.a, street.segment.b);
    street.x = kerbPoint.x; street.z = kerbPoint.z;
    const distance = Math.hypot(face.x - street.x, face.z - street.z), nx = (face.x - street.x) / distance, nz = (face.z - street.z) / distance;
    const start = { x: street.x + nx * (street.segment.width / 2 + 0.3), z: street.z + nz * (street.segment.width / 2 + 0.3) };
    for (let d = 1; d < distance - street.segment.width / 2 - 1; d += 2) {
      for (const side of [-1.4, 0, 1.4]) {
        const px = start.x + nx * d + nz * side, pz = start.z + nz * d - nx * side;
        if (inRoad(px, pz) || inPark(px, pz) || inBuilding(px, pz, building)) return null;
      }
    }
    return { face, street, nx, nz, start, distance, x, z };
  }
  // Broad paved forecourts are a district treatment for mapped commercial
  // footprints, not a claim about a particular shop or its surveyed paving.
  function overlapsOutline(quad, samples, index) {
    const outlines = new Set(samples.flatMap(p => nearby(index, ...p)));
    const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (const outline of outlines) {
      if (outline.points.some(p => inside(...p, quad))) return true;
      for (let i = 0; i < quad.length; i++) for (let j = 0; j < outline.points.length; j++) {
        const a = quad[i], b = quad[(i + 1) % quad.length];
        const c = outline.points[j], d = outline.points[(j + 1) % outline.points.length];
        if (turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0) return true;
      }
    }
    return false;
  }
  const retailCentres = (map.landmarks || []).filter(l => /^(manuka|kingston)$/.test(l.id));
  const APRON_LIMIT = 18000;
  const apronColors = [0x9b7965, 0xa17e68, 0x95745f, 0xa48370];
  const retailBuildings = (map.buildings || []).filter(b => !managedShops.has(b.id) && /^(commercial|retail)$/.test(b.type || '') && b.points?.length);
  const centreDistance = building => {
    const x = building.points.reduce((sum, p) => sum + p[0], 0) / building.points.length;
    const z = building.points.reduce((sum, p) => sum + p[1], 0) / building.points.length;
    return Math.min(...retailCentres.map(l => Math.hypot(x - l.x, z - l.z)));
  };
  retailBuildings.sort((a, b) => centreDistance(a) - centreDistance(b));
  function retailApron(building) {
    const points = building.points;
    const cx = points.reduce((sum, p) => sum + p[0], 0) / points.length;
    const cz = points.reduce((sum, p) => sum + p[1], 0) / points.length;
    if (!retailDistrict(map, cx, cz, { aprons: true })) return;
    if (String(building.id).startsWith('osm-') && nearby(buildingIndex, cx, cz).some(b => String(b.id).startsWith('act-') && inside(cx, cz, b.points))) return;
    let added = false;
    for (let edge = 0; edge < points.length && stats.apronTriangles < APRON_LIMIT; edge++) {
      const a = points[edge], b = points[(edge + 1) % points.length];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 3 || length > 90) continue;
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      const street = nearestStreet(mx, mz);
      if (!street || street.distance < street.segment.width / 2 + 1.7 || street.distance > 26) continue;
      let nx = -(b[1] - a[1]) / length, nz = (b[0] - a[0]) / length;
      if (nx * (street.x - mx) + nz * (street.z - mz) < 0) { nx = -nx; nz = -nz; }
      if (inside(mx + nx * 0.2, mz + nz * 0.2, points)) continue;
      if ((nx * (street.x - mx) + nz * (street.z - mz)) / street.distance < 0.8) continue;
      const clear = (x, z) => !inRoad(x, z, 0.35) && !inPark(x, z) && !inBuilding(x, z) &&
        (!map.bounds || (x >= map.bounds.minX && x <= map.bounds.maxX && z >= map.bounds.minZ && z <= map.bounds.maxZ));
      const columns = Math.ceil(length / 1.6);
      for (let column = 0; column < columns && stats.apronTriangles < APRON_LIMIT; column++) {
        const u0 = column / columns, u1 = (column + 1) / columns;
        const endpoints = [u0, u1].map(u => {
          const x = THREE.MathUtils.lerp(a[0], b[0], u), z = THREE.MathUtils.lerp(a[1], b[1], u);
          const kerb = project(x, z, street.segment.a, street.segment.b);
          const d = kerb.distance;
          if (d < street.segment.width / 2 + 1.7 || d > 26) return null;
          // Meet the outer portion of the shared profile sidewalk.
          const stop = street.segment.width / 2 + (street.segment.profile.hasKerb ? 0.18 : 0) + street.segment.profile.pavementWidth * 0.8;
          const endX = kerb.x + (x - kerb.x) / d * stop;
          const endZ = kerb.z + (z - kerb.z) / d * stop;
          if (Math.hypot(endX - x, endZ - z) > 20) return null;
          return { x: x + nx * 0.08, z: z + nz * 0.08, endX, endZ };
        });
        if (endpoints.some(p => !p)) continue;
        const [left, right] = endpoints;
        const rows = Math.ceil(Math.max(Math.hypot(left.endX - left.x, left.endZ - left.z), Math.hypot(right.endX - right.x, right.endZ - right.z)) / 1.0);
        for (let row = 0; row < rows && stats.apronTriangles < APRON_LIMIT; row++) {
          const point = (p, t) => [THREE.MathUtils.lerp(p.x, p.endX, t), THREE.MathUtils.lerp(p.z, p.endZ, t)];
          const q = [point(left, row / rows), point(right, row / rows), point(right, (row + 1) / rows), point(left, (row + 1) / rows)];
          const samples = [...q, ...q.map((p, i) => [(p[0] + q[(i + 1) % 4][0]) / 2, (p[1] + q[(i + 1) % 4][1]) / 2]),
            [q.reduce((sum, p) => sum + p[0], 0) / 4, q.reduce((sum, p) => sum + p[1], 0) / 4]];
          if (samples.some(p => !clear(...p)) || overlapsOutline(q, samples, buildingIndex) || overlapsOutline(q, samples, parkIndex)) continue;
          const vertices = q.map(p => [p[0], heightAt(...p) + 0.14, p[1]]);
          const tint = apronColors[(column + row * 3 + edge) % apronColors.length];
          const batch = batchAt(q[0][0], q[0][1], 'retail-apron');
          // Keep both terrain-draped triangles front-facing on either winding.
          for (const ids of [[0, 1, 2], [0, 2, 3]]) {
            const [p, r, t] = ids.map(i => vertices[i]);
            const up = (r[2] - p[2]) * (t[0] - p[0]) - (r[0] - p[0]) * (t[2] - p[2]);
            triangle(batch, p, up > 0 ? r : t, up > 0 ? t : r, tint);
            stats.apronTriangles++;
            stats.pavedArea += Math.abs(up) / 2;
          }
          added = true;
        }
      }
    }
    if (added) stats.retailAprons++;
  }
  for (const building of retailBuildings) planSource(() => retailApron(building));
  const shopping = (x, z) => Boolean(retailDistrict(map, x, z));
  const shopLabels = ['CAFE', 'GROCER', 'BAKERY', 'BOOKS'];
  const shopSigns = [];
  const candidates = (map.buildings || []).filter(b => !managedShops.has(b.id) && !managedCampus.has(b.id) && !/shed|garage|carport|roof|industrial|school|education|community|diplomatic|defence/.test(b.type || '')).map((b, i) => ({ b, seed: i })).sort((a, b) => hash(a.seed + 19) - hash(b.seed + 19));
  function buildingFrontage(building, seed) {
    const f = frontage(building);
    if (!f) return;
    if (String(building.id).startsWith('osm-') && nearby(buildingIndex, f.x, f.z).some(b => String(b.id).startsWith('act-') && inside(f.x, f.z, b.points))) return;
    const isShop = shopping(f.x, f.z) && /commercial|retail|yes|apartments/.test(building.type || '');
    const character = suburbCharacter(map, f.x, f.z, building);
    const era = buildingEra(character, building.id ?? seed);
    const apartment = /apartments/.test(building.type || '');
    const yaw = Math.atan2(f.nx, f.nz), tangentX = f.nz, tangentZ = -f.nx;
    const roadEdge = f.street.segment.width / 2;
    const gardenDistance = Math.min(f.distance - 2, roadEdge + (character.id === 'redhill' ? 8 : 6.5));
    const gx = f.street.x + f.nx * gardenDistance, gz = f.street.z + f.nz * gardenDistance;
    const floor = Math.max(...building.points.map(p => heightAt(...p))) + 0.12;
    // A narrow pavement connects a real kerb to a real building face. The
    // wide era driveway crossing (subdued bitumen or concrete) is only emitted
    // where the era record expects one, and never on low detail.
    const drive = !isShop && !lowGraphics && era.driveway === 'concrete';
    groundStrip([f.start.x, f.start.z], [f.face.x, f.face.z], drive ? 2.8 : 1.8,
      drive ? (era.era === 'tile-federation' ? (seed % 3 ? PALETTE.concrete : 0xa39481) : 0x5a5a52) : seed % 3 ? PALETTE.concrete : 0xa39481);
    if (drive) stats.driveways++;
    const drivePoints = [[f.start.x-tangentX*1.6,f.start.z-tangentZ*1.6],[f.face.x-tangentX*1.6,f.face.z-tangentZ*1.6],[f.face.x+tangentX*1.6,f.face.z+tangentZ*1.6],[f.start.x+tangentX*1.6,f.start.z+tangentZ*1.6]];
    indexItem(drivewayIndex, { a: [f.start.x,f.start.z], b: [f.face.x,f.face.z], points: drivePoints }, drivePoints, 1);
    // Doors sit just outside the imported facade, with a light frame behind.
    const dx = f.face.x - f.nx * 0.08, dz = f.face.z - f.nz * 0.08;
    solid(box, dx, floor + 1.06, dz, 1.13, 2.16, 0.12, PALETTE.frame, yaw);
    solid(box, dx - f.nx * 0.08, floor + 1.02, dz - f.nz * 0.08, 0.88, 1.98, 0.13, [0x667465, 0x876651, 0x596f76][seed % 3], yaw);
    stats.doors++;
    if (!replaying) entries.push(Object.freeze({ id: building.id, buildingId: building.id, x: dx - f.nx * 0.08, z: dz - f.nz * 0.08, nx: f.nx, nz: f.nz, width: 0.88 }));
    if (apartment && !isShop) {
      solid(box, dx - f.nx * 0.65, floor + 2.7, dz - f.nz * 0.65, 2.5, 0.16, 1.4, 0x72776f, yaw);
      stats.apartmentEntries++;
    }
    if (isShop) {
      solid(box, dx - f.nx * 0.6, floor + 2.65, dz - f.nz * 0.6, 3.6, 0.18, 1.3, 0x414b48, yaw);
      if (!replaying) shopSigns.push({ x: dx - f.nx * 0.24, z: dz - f.nz * 0.24, y: floor + 3.1, yaw, label: seed % shopLabels.length });
      if (!lowGraphics && seed % 2 === 0) {
        const px = dx - f.nx * 2 + tangentX * 2.1, pz = dz - f.nz * 2 + tangentZ * 2.1;
        if (!inRoad(px, pz, 2.3) && !inBuilding(px, pz)) {
          groundBox(px, pz, 0.8, 0.65, 0.8, 0x797c6f);
          solid(bush, px, heightAt(px, pz) + 0.95, pz, 0.65, 0.5, 0.65, 0x59754c);
        }
      }
      stats.verandahs++;
    } else if (seed % 4 === 0) {
      solid(box, dx - f.nx * 0.9, floor + 2.5, dz - f.nz * 0.9, character.id === 'narrabundah' ? 4.2 : 3.2, 0.18, 2, character.id === 'narrabundah' ? 0x786b5d : 0x998b75, yaw);
      for (const side of [-1, 1]) {
        const px = dx - f.nx * 1.6 + tangentX * side * 1.35, pz = dz - f.nz * 1.6 + tangentZ * side * 1.35;
        solid(box, px, floor + 1.2, pz, 0.1, 2.4, 0.1, PALETTE.frame);
      }
      stats.verandahs++;
    }
    if (!isShop && f.distance - roadEdge > 7) {
      for (const side of [-1, 1]) {
        const px = gx + tangentX * side * 4.1, pz = gz + tangentZ * side * 4.1;
        if (inPark(px, pz) || inRoad(px, pz, 2.5) || inBuilding(px, pz, building)) continue;
        // Fence era rules, cost-neutral: federation keeps a low brick wall,
        // postwar gets a thin cyclone mesh panel, weatherboard and
        // mid-century keep an open hedge, modernist fronts stay open. One box
        // per segment, so the whole-map detail budget never grows.
        // ponytail: no piers/rails; whole-map triangle cap forbids them,
        // revisit only with a dedicated fence-detail budget.
        if (era.fenceStyle === 'low-brick') {
          groundBox(px, pz, 4.5, 0.85, 0.2, seed % 2 ? 0xc7c1ab : 0xb9af99, yaw); stats.fences++;
        } else if (era.fenceStyle === 'cyclone') {
          groundBox(px, pz, 4.5, 0.7, 0.08, 0x777d73, yaw); stats.fences++;
        } else if (era.fenceStyle === 'chain') {
          groundBox(px, pz, 4.6, character.id === 'redhill' ? 1.15 : 0.85 + hash(seed) * 0.25, 0.95, PALETTE.hedge, yaw); stats.hedges++;
        }
        if (!lowGraphics && seed % 5 === 0) {
          const bx = px + f.nx * 2.2, bz = pz + f.nz * 2.2;
          if (!inBuilding(bx, bz, building)) {
            groundBox(bx, bz, 2, 0.2, 0.7, 0x9a725a, yaw);
            for (let k = -1; k <= 1; k++) solid(bush, bx + tangentX * k * 0.6, heightAt(bx, bz) + 0.4, bz + tangentZ * k * 0.6, 0.3, 0.24, 0.3, [0x9d8b58, 0xb08b7e, 0x677d4e][k + 1]);
          }
        }
      }
      const mx = gx + tangentX * 2.1, mz = gz + tangentZ * 2.1;
      if (!lowGraphics && !inPark(mx, mz) && !inBuilding(mx, mz, building)) {
        groundBox(mx, mz, 0.11, 0.85, 0.11, PALETTE.timber);
        solid(box, mx, heightAt(mx, mz) + 0.9, mz, 0.42, 0.3, 0.28, [0x8d6654, 0x647362, 0x999c8d][seed % 3], yaw); stats.letterboxes++;
      }
    }
    if (!isShop && !apartment && /^(house|residential|detached|yes)$/.test(building.type || '') && stats.backyards < 650 && backyardBudgetTriangles < BACKYARD_TRIANGLE_LIMIT - 206) {
      const clear = (x, z) => !inRoad(x, z, 2.5) && !inPark(x, z) && !inBuilding(x, z) &&
        !nearby(gardenIndex, x, z).some(a => inside(x, z, a.points)) &&
        !nearby(drivewayIndex, x, z).some(a => inside(x, z, a.points)) &&
        !(map.landmarkTreeExclusions || []).some(points => inside(x, z, points)) &&
        (!map.bounds || (x > map.bounds.minX && x < map.bounds.maxX && z > map.bounds.minZ && z < map.bounds.maxZ));
      let garden = replaying ? gardenPlans.get(building) : null;
      if (!replaying) {
        // No parcel data is available: trim an inferred rear rectangle against
        // source obstacles instead of discarding every partially constrained lot.
        const initial = rearGarden(building, f, character, () => true);
        if (initial) fit: for (const scale of [1, .8, .6]) {
          const width = initial.width * scale;
          if (width < 4) continue;
          for (let depth = initial.depth; depth >= 3; depth -= 1) {
            const point = initial.point, corners = [point(-width/2,0),point(width/2,0),point(width/2,depth),point(-width/2,depth)];
            const envelope = [point(-width/2-.1,-.1),point(width/2+.1,-.1),point(width/2+.1,depth+.1),point(-width/2-.1,depth+.1)];
            const samples = [...envelope];
            for (let u=0;u<=Math.ceil(width);u++) for (let v=0;v<=Math.ceil(depth);v++) samples.push(point(-width/2+width*u/Math.ceil(width),depth*v/Math.ceil(depth)));
            if (samples.some(p => !clear(...p))) continue;
            if ([buildingIndex,parkIndex,roadIndex,gardenIndex,drivewayIndex].some(index => overlapsOutline(envelope,samples,index))) continue;
            garden = { width, depth, corners, point }; break fit;
          }
        }
      }
      if (planning) gardenPlans.set(building, garden);
      if (garden) {
        const before = stats.triangles;
        const gardenBox = (u, v, sx, sy, sz, tint, lift = 0) => {
          const [x, z] = garden.point(u, v);
          solid(box, x, heightAt(x, z) + lift + sy / 2, z, sx, sy, sz, tint, yaw, 'garden');
        };
        // The same four rectangles render and block movement. The rear gate is
        // a real 1.8m opening; the house side remains open for the front return.
        const fence = (id, u, v, width, depth) => {
          // Pale masonry suits the recorded Red Hill setback; restrained
          // weathered timber/grey fencing remains an interpretation elsewhere.
          const masonry = character.id === 'redhill' || (character.id === 'kingston' && seed % 3 === 0);
          const tint = masonry ? [0xc7c1ab,0xb9af99][seed%2] : [0x827d6d,PALETTE.timber,0x777d73][seed%3];
          gardenBox(u, v, width, masonry ? character.fenceHeight : Math.max(1.2,character.fenceHeight), depth, tint);
          if (!replaying) backyardBarriers.push(Object.freeze({
            id: `backyard-${building.id}-${id}`, buildingId: building.id, type: 'fence',
            points: Object.freeze([[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b]) => Object.freeze(garden.point(u+a*width/2,v+b*depth/2)))),
          }));
        };
        const rearSpan = garden.width / 2 - 0.9;
        for (const side of [-1, 1]) {
          fence(`rear-${side}`, side * (garden.width / 2 + 0.9) / 2, garden.depth, rearSpan, 0.16);
          fence(`side-${side}`, side * garden.width / 2, garden.depth / 2, 0.16, garden.depth);
        }
        stats.rearGates++;
        // Drape the lawn in short strips, rather than floating one plane over
        // sloped terrain. It shares the existing streamed garden draw.
        const lawnColor = [0x68794c, 0x738154, 0x7c865b][seed % 3];
        const columns = Math.ceil(garden.width / 2), rows = Math.ceil(garden.depth / 2);
        // Reserve Standard's full cost on every quality so physical yard
        // admission cannot change with the amount of decorative furniture.
        backyardBudgetTriangles += 48 + columns*rows*2 + 36 + (seed%3===0?48:0) + (seed%4===0&&garden.width>7?24:0);
        for (let column=0;column<columns;column++) for(let row=0;row<rows;row++) {
          const point = (du,dv) => {
            const [x,z] = garden.point(-garden.width/2+.1+(garden.width-.2)*(column+du)/columns,.1+(garden.depth-.2)*(row+dv)/rows);
            return [x,heightAt(x,z)+.035,z];
          };
          const q = [point(0,0),point(1,0),point(1,1),point(0,1)], batch = batchAt(q[0][0],q[0][2],'garden');
          // Muted dry/green patches use the already-draped lawn cells. These
          // remain inferred garden treatments, not surveyed private planting.
          const shade = 0.94 + hash(seed * 7 + column * 0.73 + row * 1.31) * 0.12;
          triangle(batch,q[0],q[2],q[1],lawnColor,shade);triangle(batch,q[0],q[3],q[2],lawnColor,shade);
        }
        stats.lawns++;
        if (seed % 3 === 0) {
          const u=-garden.width*.27, span=Math.min(2,garden.depth*.35), middle=garden.depth*.5;
          for(const side of [-1,1]) gardenBox(u,middle+side*span/2,.055,1.65,.055,0x8c9188);
          gardenBox(u,middle,.035,.035,span,0xa9aba0,1.58);
          gardenBox(u,middle,.65,.42,.025,[0xb9b7a2,0x879aa0,0xb0917c][seed%3],1.11);
          stats.clotheslines++;
        }
        // Keep the same garden boundary and route clearance on Low. Beds,
        // seats and decorative sheds do not affect movement or entry.
        if (!lowGraphics) {
          gardenBox(-garden.width * 0.25, garden.depth - 1, garden.width * 0.4, 0.25, 0.8, 0x92775d); stats.gardenBeds++;
          gardenBox(garden.width * 0.2, 1.5, 1.6, 0.48, 0.5, PALETTE.timber);
          gardenBox(garden.width * 0.2, 1.7, 1.6, 0.8, 0.1, PALETTE.timber); stats.gardenSeats++;
          if (seed % 4 === 0 && garden.width > 7) {
            // An original small rear utility shelter, within the validated garden.
            // It does not replace or invent a mapped garage footprint.
            const shelter = character.id === 'narrabundah' ? 2 : 1.3;
            gardenBox(garden.width * 0.25, garden.depth - 1.3, shelter, 1.7, shelter, 0x8b9182);
            gardenBox(garden.width * 0.25, garden.depth - 1.3, shelter + 0.2, 0.12, shelter + 0.2, 0x646e65, 1.7); stats.sheds++;
          }
        }
        indexItem(gardenIndex, { points: garden.corners }, garden.corners, 1);
        stats.backyards++; stats.backyardTriangles += stats.triangles - before;
      }
    }
    stats.frontages++;
  }
  for (const { b: building, seed } of candidates) {
    if (stats.frontages >= MAX_FRONTAGES) break;
    planSource(() => buildingFrontage(building, seed));
  }

  // Public reference observations place a fenced setback and parking apron
  // in front of the heritage school. This is bounded by its real frontage.
  const school = (map.landmarks || []).find(l => l.id === 'telopea');
  const campus = school && (map.buildings || []).filter(b => /education|school/.test(b.type || '') && b.points?.length && Math.hypot(b.points[0][0] - school.x, b.points[0][1] - school.z) < 220).sort((a, b) => b.points.length - a.points.length)[0];
  const schoolFront = campus && !managedCampus.has(campus.id) && frontage(campus);
  if (schoolFront) planSource(() => {
    const f = schoolFront, tx = f.nz, tz = -f.nx, setback = f.street.segment.width / 2 + 5.5;
    const cx = f.street.x + f.nx * setback, cz = f.street.z + f.nz * setback, yaw = Math.atan2(f.nx, f.nz);
    for (let u = -17; u <= 17; u += 0.6) {
      if (Math.abs(u) < 2) continue;
      const x = cx + tx * u, z = cz + tz * u;
      if (inRoad(x, z, 2) || inBuilding(x, z) || inPark(x, z)) continue;
      groundBox(x, z, 0.045, 1.15, 0.045, 0x363d36);
      solid(box, x, heightAt(x, z) + 0.3, z, 0.64, 0.04, 0.04, 0x363d36, yaw);
      solid(box, x, heightAt(x, z) + 0.9, z, 0.64, 0.04, 0.04, 0x363d36, yaw);
    }
    if (f.distance - setback > 10) {
      const depth = Math.min(13, f.distance - setback - 3);
      for (let u = -10; u <= 10; u += 2) {
        const ax = cx + tx * u + f.nx * 1.8, az = cz + tz * u + f.nz * 1.8;
        const bx = ax + f.nx * depth, bz = az + f.nz * depth;
        if (!inBuilding(ax, az) && !inBuilding(bx, bz) && !inPark(ax, az) && !inPark(bx, bz)) groundStrip([ax, az], [bx, bz], 2.02, 0x848983);
      }
    }
  });

  // Furniture uses widely spaced verges, with benches restricted to park/shop edges.
  const furnitureCells = new Set();
  const furnitureSegments = segments.filter(s => !/service|motorway|trunk|link/.test(s.road.type) && s.profile.hasKerb && s.profile.trafficAllowed && s.road.name).sort((a, b) => hash(Number(a.road.id) || a.a[0]) - hash(Number(b.road.id) || b.a[0]));
  function streetFurniture(s, i) {
    const length = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    if (length < 12) return;
    const nx = -(s.b[1] - s.a[1]) / length, nz = (s.b[0] - s.a[0]) / length;
    const x = (s.a[0] + s.b[0]) / 2 + nx * (s.width / 2 + s.profile.pavementWidth + 1.5), z = (s.a[1] + s.b[1]) / 2 + nz * (s.width / 2 + s.profile.pavementWidth + 1.5);
    const key = `${Math.floor(x / 100)},${Math.floor(z / 100)}`;
    if ((!replaying && furnitureCells.has(key)) || inRoad(x, z, 1) || inBuilding(x, z) || nearby(drivewayIndex, x, z).some(d => project(x, z, d.a, d.b).distance < 2.1)) return;
    furnitureCells.add(key);
    const y = heightAt(x, z), yaw = Math.atan2(nx, nz);
    solid(box, x, y + 2.6, z, 0.09, 5.2, 0.09, PALETTE.pole);
    solid(box, x - nx * 0.4, y + 5.2, z - nz * 0.4, 0.09, 0.1, 0.9, PALETTE.pole, yaw);
    solid(box, x - nx * 0.8, y + 5.15, z - nz * 0.8, 0.3, 0.12, 0.55, 0xb8bdaf, yaw); stats.lamps++;
    if (i % 4 === 0) { groundBox(x + nx, z + nz, 0.5, 0.8, 0.5, 0x627159); stats.bins++; }
    if (i % 5 === 0 && (inPark(x + nx * 2, z + nz * 2) || shopping(x, z))) {
      const bx = x + nx * 2, bz = z + nz * 2, by = heightAt(bx, bz);
      solid(box, bx, by + 0.5, bz, 1.9, 0.12, 0.5, PALETTE.timber, yaw);
      solid(box, bx + nx * 0.23, by + 0.85, bz + nz * 0.23, 1.9, 0.55, 0.08, PALETTE.timber, yaw);
      for (const side of [-1, 1]) groundBox(bx + nz * side * 0.7, bz - nx * side * 0.7, 0.12, 0.5, 0.4, PALETTE.pole, yaw);
      stats.benches++;
    }
    if (i % 37 === 0 && /secondary|tertiary/.test(s.road.type)) {
      const bx = x + nz * 2, bz = z - nx * 2;
      if (!inRoad(bx, bz, 1) && !inBuilding(bx, bz)) {
        groundBox(bx, bz, 0.06, 2.6, 0.06, PALETTE.pole);
        solid(box, bx, heightAt(bx, bz) + 2.3, bz, 0.42, 0.55, 0.08, 0x477589, yaw); stats.stopPoles++;
      }
    }
  }
  for (let i = 0; i < furnitureSegments.length && stats.lamps < 500; i++) {
    planSource(() => streetFurniture(furnitureSegments[i], i));
  }
  if (shopSigns.length && typeof document !== 'undefined') {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#d0c6ab'; ctx.fillRect(0, 0, 512, 256); ctx.fillStyle = '#33483d';
    ctx.font = 'bold 40px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    shopLabels.forEach((text, i) => ctx.fillText(text, 256, i * 64 + 32));
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; textures.push(texture);
    const signs = new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide }); materials.push(signs);
    for (const p of shopSigns) planSource(() => {
      const batch = batchAt(p.x, p.z, 'sign'), tx = Math.cos(p.yaw) * 1.5, tz = -Math.sin(p.yaw) * 1.5;
      const a = [p.x - tx, p.y - 0.25, p.z - tz], b = [p.x + tx, p.y - 0.25, p.z + tz], c = [b[0], p.y + 0.25, b[2]], d = [a[0], p.y + 0.25, a[2]];
      triangle(batch, a, b, c, 0xffffff); triangle(batch, a, c, d, 0xffffff);
      const v1 = 1 - p.label / 4, v0 = v1 - 0.25;
      if (batch) batch.uvs.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1); stats.shopSigns++;
    });
  }
  function finishChunk(chunk) {
    for (const [kind, batch] of chunk.batches) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(batch.positions, 3));
      geometry.setAttribute('normal', compactAttribute(batch.normals, 3, true));
      if (kind === 'sign') geometry.setAttribute('uv', new THREE.Float32BufferAttribute(batch.uvs, 2));
      else geometry.setAttribute('color', compactAttribute(batch.colors, 3));
      geometry.computeBoundingSphere();
      stats.residentTriangles += geometry.attributes.position.count / 3;
      for (const attribute of Object.values(geometry.attributes)) stats.bufferBytes += attribute.array.byteLength;
      const mesh = new THREE.Mesh(geometry, kind === 'sign' ? materials.at(-1) : material);
      mesh.name = `Neighbourhood ${kind}`;
      mesh.matrixAutoUpdate = false; mesh.updateMatrix(); (kind === 'garden' ? chunk.detail : chunk.group).add(mesh); stats.meshes++;
    }
    chunk.batches.clear();
  }
  planning = false;
  for (const chunk of chunks.values()) finishChunk(chunk);
  if (!streaming) for (const source of geometrySources) source.dispose();
  stats.chunks = streaming ? sources.size : chunks.size;
  stats.sourceChunks = stats.chunks;
  stats.residentBytes = stats.bufferBytes;
  stats.peakResidentBytes = stats.bufferBytes;
  stats.residentChunks = chunks.size;
  // Feature counts/triangles describe the complete source plan. Buffer/mesh
  // counters above describe only resident geometry when streaming is enabled.
  const sourceStats = Object.freeze(Object.fromEntries(Object.entries(stats).filter(([key]) =>
    !['bufferBytes', 'residentBytes', 'residentTriangles', 'peakResidentBytes', 'residentChunks', 'loads', 'evictions', 'queue', 'meshes'].includes(key))));
  function evict(key) {
    const chunk = chunks.get(key);
    if (!chunk) return;
    let bytes = 0, meshes = 0;
    chunk.group.traverse(o => {
      if (!o.isMesh) return;
      for (const attribute of Object.values(o.geometry.attributes)) bytes += attribute.array.byteLength;
      stats.residentTriangles -= o.geometry.attributes.position.count / 3;
      o.geometry.dispose(); meshes++;
    });
    chunk.group.removeFromParent(); chunks.delete(key);
    stats.bufferBytes -= bytes; stats.residentBytes = stats.bufferBytes;
    stats.meshes -= meshes; stats.residentChunks = chunks.size; stats.evictions++;
  }
  function load(key) {
    const current = { ...stats };
    const currentBackyardBudget = backyardBudgetTriangles;
    targetKey = key; replaying = true;
    for (const item of sources.get(key) || []) {
      Object.assign(stats, item.before); backyardBudgetTriangles = item.backyardBudget; item.build();
    }
    replaying = false; targetKey = null;
    Object.assign(stats, current);
    backyardBudgetTriangles = currentBackyardBudget;
    const chunk = chunks.get(key);
    if (chunk) finishChunk(chunk);
    stats.residentBytes = stats.bufferBytes;
    stats.peakResidentBytes = Math.max(stats.peakResidentBytes, stats.residentBytes);
    stats.residentChunks = chunks.size; stats.loads++;
  }
  function distance(key, x, z) {
    const [cx, cz] = key.split(',').map(Number);
    return Math.max(Math.abs((cx + 0.5) * CHUNK - x), Math.abs((cz + 0.5) * CHUNK - z));
  }
  function streamAround(x, z) {
    for (const key of chunks.keys()) if (distance(key, x, z) > EVICT_RANGE) evict(key);
    const wanted = [];
    // A bounded grid lookup avoids scanning every source on a moving frame.
    for (let cx = Math.floor((x - LOAD_RANGE) / CHUNK); cx <= Math.floor((x + LOAD_RANGE) / CHUNK); cx++) {
      for (let cz = Math.floor((z - LOAD_RANGE) / CHUNK); cz <= Math.floor((z + LOAD_RANGE) / CHUNK); cz++) {
        const key = `${cx},${cz}`;
        if (sources.has(key) && !chunks.has(key)) wanted.push(key);
      }
    }
    queue = wanted.sort((a, b) => distance(a, x, z) - distance(b, x, z) || a.localeCompare(b));
    if (queue.length) {
      if (chunks.size >= MAX_RESIDENT) {
        const farthest = [...chunks.keys()].sort((a, b) => distance(b, x, z) - distance(a, x, z))[0];
        evict(farthest);
      }
      load(queue.shift());
    }
    stats.queue = queue.length;
  }
  function update(player) {
    if (disposed) return;
    const x = player.x ?? player.position?.x ?? 0, z = player.z ?? player.position?.z ?? 0;
    if (streaming) streamAround(x, z);
    for (const chunk of chunks.values()) {
      const range = lowGraphics ? 420 : 650, gardenRange = lowGraphics ? 180 : 260;
      chunk.group.visible = Math.abs(chunk.x - x) < range + CHUNK / 2 && Math.abs(chunk.z - z) < range + CHUNK / 2;
      if (chunk.detail) chunk.detail.visible = Math.abs(chunk.x - x) < gardenRange + CHUNK / 2 && Math.abs(chunk.z - z) < gardenRange + CHUNK / 2;
    }
  }
  function dispose() {
    if (disposed) return; disposed = true;
    root.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    for (const m of materials) m.dispose(); for (const t of textures) t.dispose();
    if (streaming) for (const source of geometrySources) source.dispose();
    root.clear(); root.removeFromParent(); chunks.clear(); sources.clear(); gardenPlans.clear(); preparedRings=new WeakMap(); queue = [];
    stats.bufferBytes = 0; stats.residentBytes = 0; stats.residentChunks = 0; stats.residentTriangles = 0; stats.meshes = 0; stats.queue = 0;
  }
  update(map.spawn || { x: 0, z: 0 });
  return { update, stats, sourceStats, entries: Object.freeze(entries), backyardBarriers: Object.freeze(backyardBarriers), dispose };
}
