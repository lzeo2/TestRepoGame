import * as THREE from '../../assets/car-arcade/vendor/three.module.js';
import { appearanceForPerson, createPersonGeometries, emitPersonParts, PERSON_MODEL } from './person-model.js';
import { rayTargetDistance } from './ballistics.js';
import { blastLimits } from './ordnance.js';

const POPULATION = 36;
const MAX_POPULATION = 64;
const COFFEE_CAP = 6;
const WORKER_CAP = 6;
const PERSON_RADIUS = 0.32;
const PEOPLE_CELL = 8;
const VIEW_DISTANCE = 180;
const DETAIL_COUNT = 20;
const PAVEMENT_LIFT = 0.05;
const CELL = 32;
const RAGDOLL_DURATION = 2.8;
const RAGDOLL_SPEED = 8;
const CREWS = Object.freeze({
  kingston: Object.freeze({ name: 'Harbour Crew', color: 0x277d77 }),
  'canberra-centre': Object.freeze({ name: 'Laneway Crew', color: 0x976335 }),
});
const CREW_RADIUS = 18;
const ALERT_IMMEDIATE_REACH = 2.5;
const ALERT_MAX_DELAY = 0.8;
const ALERT_QUEUE_CAP = 96;
const STRIDE_PHASE_RATE = 5.2;

function indexBoxes(items) {
  const cells = new Map();
  for (const item of items) {
    for (let x = Math.floor(item.minX / CELL); x <= Math.floor(item.maxX / CELL); x++) {
      for (let z = Math.floor(item.minZ / CELL); z <= Math.floor(item.maxZ / CELL); z++) {
        const key = `${x},${z}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(item);
      }
    }
  }
  const empty = [];
  let lastX, lastZ, lastList = empty;
  return (x,z) => {
    const ix=Math.floor(x/CELL), iz=Math.floor(z/CELL);
    if(ix!==lastX || iz!==lastZ){
      lastX=ix;lastZ=iz;lastList=cells.get(ix+','+iz)||empty;
    }
    return lastList;
  };
}

function distanceSquared(x,z,ax,az,dx,dz,lengthSquared) {
  const qx=x-ax,qz=z-az;
  const t=Math.max(0,Math.min(1,(qx*dx+qz*dz)/(lengthSquared||1)));
  const ex=qx-t*dx,ez=qz-t*dz;
  return ex*ex+ez*ez;
}

function sidewalkFootprint(points,margin) {
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
  // A lake can have thousands of shoreline vertices. Ray crossings only use
  // edges spanning this latitude. Include the edge clearance on both sides
  // of a band so near-boundary samples still reject exactly as before.
  const bands=points.length>48?new Map():null;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j];
    minX=Math.min(minX,a[0]);maxX=Math.max(maxX,a[0]);minZ=Math.min(minZ,a[1]);maxZ=Math.max(maxZ,a[1]);
    if(!bands)continue;
    const first=Math.floor((Math.min(a[1],b[1])-.3)/CELL),last=Math.floor((Math.max(a[1],b[1])+.3)/CELL);
    for(let band=first;band<=last;band++){
      if(!bands.has(band))bands.set(band,[]);
      bands.get(band).push(i);
    }
  }
  return {points,bands,minX:minX-margin,maxX:maxX+margin,minZ:minZ-margin,maxZ:maxZ+margin};
}

function inFootprint(x,z,shape) {
  if(x<shape.minX||x>shape.maxX||z<shape.minZ||z>shape.maxZ)return false;
  const points=shape.points,edges=shape.bands?.get(Math.floor(z/CELL));
  if(shape.bands&&!edges)return false;
  let inside=false;
  for(let n=0,limit=edges?edges.length:points.length;n<limit;n++){
    const i=edges?edges[n]:n,a=points[i],b=points[i?i-1:points.length-1];
    if(z<Math.min(a[1],b[1])-.3||z>Math.max(a[1],b[1])+.3)continue;
    const dx=b[0]-a[0],dz=b[1]-a[1];
    if(x>=Math.min(a[0],b[0])-.3&&x<=Math.max(a[0],b[0])+.3&&
       distanceSquared(x,z,a[0],a[1],dx,dz,dx*dx+dz*dz)<.09)return true;
    if((a[1]>z)!==(b[1]>z)&&x<dx*(z-a[1])/dz+a[0])inside=!inside;
  }
  return inside;
}

// Split at junctions, obstructions and sharp bends rather than walking across them.
function sidewalkPaths(map) {
  const roadSegments = [];
  for (const road of map.roads || []) {
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i], clearance = road.width / 2 + 0.55;
      const dx=b[0]-a[0],dz=b[1]-a[1];
      roadSegments.push({ a, dx, dz, lengthSquared:dx*dx+dz*dz, clearanceSquared:clearance*clearance, minX: Math.min(a[0], b[0]) - clearance,
        maxX: Math.max(a[0], b[0]) + clearance, minZ: Math.min(a[1], b[1]) - clearance,
        maxZ: Math.max(a[1], b[1]) + clearance });
    }
  }
  const roadsAt = indexBoxes(roadSegments);
  const buildingsAt=indexBoxes((map.buildings||[]).map(building=>sidewalkFootprint(building.points,.3)));
  const waterAt=indexBoxes((map.areas||[]).filter(area=>area.type==='water').map(area=>sidewalkFootprint(area.points,1)));
  const {minX,maxX,minZ,maxZ}=map.bounds;
  function safe(x,z) {
    if(!(x>minX+1&&x<maxX-1&&z>minZ+1&&z<maxZ-1))return false;
    for(const water of waterAt(x,z))if(inFootprint(x,z,water))return false;
    for(const road of roadsAt(x,z)){
      if(x<road.minX||x>road.maxX||z<road.minZ||z>road.maxZ)continue;
      if(distanceSquared(x,z,road.a[0],road.a[1],road.dx,road.dz,road.lengthSquared)<road.clearanceSquared)return false;
    }
    for(const building of buildingsAt(x,z))if(inFootprint(x,z,building))return false;
    return true;
  }
  const paths = [];
  for (const road of map.roads || []) {
    if (!road.name || !['residential', 'tertiary', 'living_street', 'unclassified'].includes(road.type) ||
      road.sourceTags?.foot === 'no' || road.sourceTags?.access === 'private') continue;
    for (const side of [-1, 1]) {
      let points = [], lengths = [0];
      function finish() {
        if(!points.length)return;
        const length = lengths[lengths.length - 1];
        if (length >= 12) paths.push({ roadId: road.id, name: road.name, offset: road.width / 2 + 1.2,
          side, points, lengths, length });
        points = []; lengths = [0];
      }
      for (let i = 1; i < road.points.length; i++) {
        const a = road.points[i - 1], b = road.points[i];
        const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
        if (length < 0.01) continue;
        const nx = -dz / length * side, nz = dx / length * side, offset = road.width / 2 + 1.2;
        // Each straight offset segment stays on the actual pavement. At gentle
        // joins connect only when the entire short connector is still safe.
        const steps = Math.max(1, Math.ceil(length / 2));
        for (let j = 0; j <= steps; j++) {
          const t = j / steps, x = a[0] + dx * t + nx * offset, z = a[1] + dz * t + nz * offset;
          const last = points[points.length - 1];
          const gap = last ? Math.hypot(x - last.x, z - last.z) : 0;
          if (!safe(x, z) || !safe(x + nx * 0.45, z + nz * 0.45)) { finish(); continue; }
          if (last && (gap > 3 || !safe((x + last.x) / 2, (z + last.z) / 2))) finish();
          if (points.length) lengths.push(lengths[lengths.length - 1] + Math.hypot(x - points[points.length - 1].x, z - points[points.length - 1].z));
          points.push({ x, z, nx, nz });
        }
      }
      finish();
    }
  }
  return { paths, safe };
}

function pointAlong(path, distance) {
  let lo = 0, hi = path.points.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (path.lengths[mid] <= distance) lo = mid; else hi = mid;
  }
  const a = path.points[lo], b = path.points[hi];
  const t = (distance - path.lengths[lo]) / (path.lengths[hi] - path.lengths[lo] || 1);
  const nx = a.nx + (b.nx - a.nx) * t, nz = a.nz + (b.nz - a.nz) * t;
  const n = Math.hypot(nx, nz) || 1;
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t,
    nx: nx / n, nz: nz / n, yaw: Math.atan2(-(b.x - a.x), -(b.z - a.z)) };
}

export function createPedestrians(scene, map, heightAt, { entrances = [], moveActor } = {}) {
  const { paths, safe } = sidewalkPaths(map);
  const doors = [...(map.entrances || []), ...(map.doors || []), ...entrances].filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.z));
  function safeSite(path, distance) {
    if (distance < 3 || distance > path.length - 3) return false;
    const p = pointAlong(path, distance);
    if (doors.some(door => Math.hypot(p.x - door.x, p.z - door.z) < 3)) return false;
    // Standing routines retain a clear body footprint. Sample a slightly larger
    // circle: an axis-aligned square rejects diagonal pavements unnecessarily.
    if (!safe(p.x, p.z)) return false;
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      if (!safe(p.x + Math.cos(angle) * 0.45, p.z + Math.sin(angle) * 0.45)) return false;
    }
    return true;
  }
  const pathCells = new Map();
  for (const path of paths) {
    const center = pointAlong(path, path.length / 2);
    path.center = center;
    const key = `${Math.floor(center.x / CELL)},${Math.floor(center.z / CELL)}`;
    if (!pathCells.has(key)) pathCells.set(key, []);
    pathCells.get(key).push(path);
  }
  function nearbyPaths(target, maximum) {
    const found = [];
    for (let x = Math.floor((target.x - maximum) / CELL); x <= Math.floor((target.x + maximum) / CELL); x++) {
      for (let z = Math.floor((target.z - maximum) / CELL); z <= Math.floor((target.z + maximum) / CELL); z++) {
        found.push(...(pathCells.get(`${x},${z}`) || []));
      }
    }
    return found;
  }
  let seed = 0x4ca7b23, disposed = false;
  function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
  const group = new THREE.Group();
  group.name = 'Capital Drive sidewalk pedestrians';
  scene.add(group);
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const { capsule, sphere, box } = createPersonGeometries();
  const cup = new THREE.CylinderGeometry(1, 0.8, 1, 7);
  const batches = {};
  for (const [name, geometry, capacity] of [['torso', capsule, MAX_POPULATION], ['head', sphere, MAX_POPULATION],
    ['hair', sphere, MAX_POPULATION], ['arms', capsule, MAX_POPULATION * 2], ['legs', capsule, MAX_POPULATION * 2],
    ['shoes', box, MAX_POPULATION * 2], ['hands', sphere, DETAIL_COUNT * 2], ['bags', box, DETAIL_COUNT],
    ['cups', cup, COFFEE_CAP * 2], ['tools', box, MAX_POPULATION]]) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.name = `Pedestrian ${name}`;
    group.add(mesh); batches[name] = mesh;
  }
  const stats = { count: paths.length ? POPULATION : 0, visible: 0, detailed: 0, paths: paths.length,
    drawCalls: 0, triangles: 0, recycled: 0, capacity: MAX_POPULATION, collisionCandidates: 0, collisionQueries: 0, localPathCandidates: 0, seated: 0, drinking: 0, working: 0, routineSites: 0,
    seatedCapacity: 0, drinkingCapacity: COFFEE_CAP, workerCapacity: WORKER_CAP, retaliatorCount: 0 };
  const spawn = map.spawn || { x: 0, z: 0, yaw: 0 };
  const anchors = (map.landmarks || []).filter(p => ['manuka', 'kingston', 'telopea'].includes(p.id));
  const civic = (map.landmarks || []).find(p => p.id === 'canberra-centre');
  const crewZones = (map.landmarks || []).filter(p => Object.hasOwn(CREWS, p.id) && [p.x, p.z].every(Number.isFinite));
  const populationAt = target => paths.length ? (civic && Math.hypot(target.x - civic.x, target.z - civic.z) < 650 ? MAX_POPULATION : POPULATION) : 0;
  const pool = [], residents = [], events = [];
  const peopleCells = new Map(), peopleById = new Map();
  let crime = null, clock = 0, wantedLevel = 0;
  const pendingAlerts = [];
  function rebuildPeopleGrid() {
    peopleCells.clear(); peopleById.clear();
    for (const p of pool) {
      peopleById.set(p.id, p);
      if (p.dead) continue;
      const key = `${Math.floor(p.x / PEOPLE_CELL)},${Math.floor(p.z / PEOPLE_CELL)}`;
      if (!peopleCells.has(key)) peopleCells.set(key, []);
      peopleCells.get(key).push(p);
    }
  }
  function peopleIn(minX, maxX, minZ, maxZ) {
    const found = [];
    for (let x = Math.floor(minX / PEOPLE_CELL); x <= Math.floor(maxX / PEOPLE_CELL); x++) {
      for (let z = Math.floor(minZ / PEOPLE_CELL); z <= Math.floor(maxZ / PEOPLE_CELL); z++) {
        found.push(...(peopleCells.get(`${x},${z}`) || []));
      }
    }
    return found;
  }
  const emit = event => { if (events.length < 160) events.push(Object.freeze(event)); };
  function choosePath(target, minimum = 0, maximum = 300) {
    const candidates = [];
    const local = nearbyPaths(target, maximum);
    stats.localPathCandidates = local.length;
    for (const path of local) {
      const p = path.center, distance = Math.hypot(p.x - target.x, p.z - target.z);
      if (distance >= minimum && distance < maximum) candidates.push(path);
    }
    if (!candidates.length) return null;
    return candidates[Math.floor(random() * candidates.length)];
  }
  function place(person, path, distance = random() * path.length) {
    person.direction = person.initialDirection;
    person.path = path; person.distance = distance; person.escape = 0; person.stopped = false; person.yieldTimer = 0;
    person.health = 100; person.dead = false; person.deathTime = 0; person.reaction = 'calm'; person.fear = 0; person.anger = 0;
    person.angerOffender = null;
    person.reactionTimer = 0; person.stun = 0; person.knockdown = 0;
    person.recklessExposure = 0; person.drivingReportCooldown = 0;
    person.hitCooldown = 0; person.witnessCooldown = 0; person.retaliationCooldown = 0; person.retaliate = false;
    person.playerHitTimer = 0; person.crimePhase = null; person.pendingAlert = false;
    person.crew = null; person.backupTimer = 0; person.backupCooldown = 0; person.backupYaw = null;
    person.impactTime = 0; person.impactSerial = 0; person.impactStrength = 0;
    person.impactVX = 0; person.impactVZ = 0; person.impactVY = 0; person.impactHeight = 0;
    person.impactCooldown = 0; person.offsetX = 0; person.offsetZ = 0; person.isPedestrian = true;
    Object.assign(person, pointAlong(path, distance));
    person.y = heightAt(person.x, person.z) + PAVEMENT_LIFT;
    person.site = safeSite(path, distance) && person.ambient !== 'walk' ? { ...pointAlong(path, distance), distance, yaw: person.yaw + (person.direction < 0 ? Math.PI : 0) } : null;
    person.routine = person.site ? person.ambient : 'walk';
    person.stopped = Boolean(person.site);
    person.routineClock = 7 + (person.id * 7) % 11;
    person.returning = false;
    person.visualYaw = person.site && person.routine === 'coffee' ? person.site.yaw : person.yaw + (person.direction < 0 ? Math.PI : 0);
    person.visualStride = person.stopped ? 0 : 0.5;
  }
  function assignCrews(player) {
    for (const zone of crewZones) {
      if (Math.hypot(zone.x - player.x, zone.z - player.z) > 165) continue;
      const crew = CREWS[zone.id];
      if (pool.some(p => p.crew === crew)) continue;
      const local = pool.filter(p => !p.crew && p.health > 0 && p.ambient === 'walk' && Math.hypot(p.x - zone.x, p.z - zone.z) < 105)
        .sort((a,b) => Math.hypot(a.x - zone.x, a.z - zone.z) - Math.hypot(b.x - zone.x, b.z - zone.z));
      for (const leader of local) {
        const allies = local.filter(p => p !== leader && Math.hypot(p.x - leader.x, p.z - leader.z) < CREW_RADIUS).slice(0,2);
        if (!allies.length) continue;
        leader.crew = crew;
        for (const ally of allies) ally.crew = crew;
        break;
      }
    }
  }
  for (let i = 0; i < (paths.length ? MAX_POPULATION : 0); i++) {
    const direction = random() < 0.5 ? -1 : 1, speed = 0.85 + random() * 0.6, phase = random() * Math.PI * 2;
    // Keep the legacy height/palette/bag draws so crowd movement keeps its random stream.
    for (let draw = 0; draw < 6; draw++) random();
    const appearance = appearanceForPerson(i);
    residents.push({ ...appearance, id: i, appearance, direction, speed, phase,
      personality: i % 5 === 0 ? 'assertive' : i % 3 === 0 ? 'wary' : 'reserved',
      // Deterministic bravery from the stable id hash: one in six adults shoves back.
      bold: i % 6 === 0,
      ambient: i % 12 === 0 ? 'coffee' : i % 12 === 1 ? 'work' : i % 12 === 2 ? 'phone' : i % 12 === 3 ? 'wait' : 'walk',
    });
  }
  for (const p of residents) p.initialDirection = p.direction;
  function resetPopulation(player) {
    if (disposed) return;
    crime = null;
    pendingAlerts.length = 0; clock = 0;
    pool.length = 0;
    pool.push(...residents.slice(0, populationAt(player)));
    stats.count = pool.length;
    // Explicit teleports need a fresh local street population immediately.
    // Position-derived seed makes repeating the same arrival reproducible.
    seed = (0x4ca7b23 ^ Math.imul(Math.round(player.x * 10), 73856093) ^ Math.imul(Math.round(player.z * 10), 19349663)) >>> 0;
    const fx = -Math.sin(player.yaw || 0), fz = -Math.cos(player.yaw || 0);
    const slots = [], ahead = [], occupied = [];
    for (const path of nearbyPaths(player, 400)) {
      for (let j = 0; j < path.points.length; j += 2) {
        const p = path.points[j], dx = p.x - player.x, dz = p.z - player.z;
        const gap = Math.hypot(dx, dz);
        if (gap < 9 || gap > 175) continue;
        const forward = dx * fx + dz * fz, lateral = Math.abs(dx * fz - dz * fx);
        const slot = { path, distance: path.lengths[j], x: p.x, z: p.z, forward, lateral };
        slots.push(slot);
        if (forward >= 10 && forward <= 58 && lateral < forward * 0.5 + 3) ahead.push(slot);
      }
    }
    function separated(slot) { return occupied.every(p => Math.hypot(p.x - slot.x, p.z - slot.z) > 6); }
    const routineSlots = slots.filter(slot => safeSite(slot.path, slot.distance));
    for (let i = 0; i < pool.length; i++) {
      let slot;
      if (pool[i].ambient !== 'walk' && routineSlots.length) {
        const preferred = routineSlots.filter(candidate => separated(candidate));
        if (i < 2) preferred.sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z));
        if (preferred.length) slot = preferred[Math.floor(random() * (i < 2 ? Math.min(5, preferred.length) : preferred.length))];
      }
      if (!slot && i < 8 && ahead.length) {
        const desired = 16 + (i % 4) * 10;
        ahead.sort((a, b) => Math.abs(a.forward - desired) + a.lateral * 0.25 - Math.abs(b.forward - desired) - b.lateral * 0.25);
        slot = ahead.find(separated);
      }
      if (!slot && i < Math.ceil(pool.length * 0.85) && slots.length) {
        for (let attempt = 0; attempt < 40; attempt++) {
          const candidate = slots[Math.floor(random() * slots.length)];
          if (separated(candidate)) { slot = candidate; break; }
        }
      }
      const target = i < Math.ceil(pool.length * 0.85) || !anchors.length ? player : anchors[i % anchors.length];
      const path = slot?.path || choosePath(target, 0, 250) || choosePath(target, 0, 1000) || paths[i % paths.length];
      let distance = slot?.distance ?? random() * path.length;
      if (!slot) {
        for (let attempt = 0; attempt < 80; attempt++) {
          const candidate = pointAlong(path, distance);
          if (occupied.every(p => Math.hypot(candidate.x - p.x, candidate.z - p.z) > 2)) break;
          distance = random() * path.length;
        }
      }
      place(pool[i], path, distance);
      pool[i].phase = random() * Math.PI * 2;
      occupied.push(pool[i]);
    }
    recycleTimer = 0; events.length = 0;
    assignCrews(player); rebuildPeopleGrid(); render(player);
  }
  const transform = new THREE.Object3D(), color = new THREE.Color(), rootRotation = new THREE.Quaternion();
  const tumbleRotation = new THREE.Quaternion();
  const axis = new THREE.Vector3(0, 1, 0), limbRotation = new THREE.Quaternion(), limbAxis = new THREE.Vector3(1, 0, 0);
  function part(name, person, x, y, z, sx, sy, sz, tint, swing = 0) {
    const mesh = batches[name], index = mesh.count++;
    transform.position.set(x, y, z).multiplyScalar(person.height);
    if (person.dead || person.impactTime > 0) transform.position.applyQuaternion(tumbleRotation);
    transform.position.applyQuaternion(rootRotation);
    if (!person.dead && person.impactTime <= 0 && person.knockdown > 0) {
      transform.position.z += transform.position.y * 0.65;
      transform.position.y *= 0.22;
    } else if (!person.dead && person.impactTime <= 0 && person.stun > 0) transform.position.y *= 0.82;
    transform.position.x += person.x; transform.position.y += person.y; transform.position.z += person.z;
    if (person.dead || person.impactTime > 0) transform.position.y += 0.16 * person.height * (person.dead ? Math.min(1, person.deathTime / .22) : Math.min(1,
      (RAGDOLL_DURATION - person.impactTime) / 0.22, person.impactTime / 0.6));
    limbRotation.setFromAxisAngle(limbAxis, swing);
    transform.quaternion.copy(rootRotation);
    if (person.dead || person.impactTime > 0) transform.quaternion.multiply(tumbleRotation);
    transform.quaternion.multiply(limbRotation);
    transform.scale.set(sx * person.height, sy * person.height, sz * person.height);
    transform.updateMatrix(); mesh.setMatrixAt(index, transform.matrix); mesh.setColorAt(index, color.setHex(tint));
  }
  function render(player, dt = 0) {
    // Presentation follows supplied simulation time without delaying body contacts.
    const strideBlend = -Math.expm1(-12 * dt), turnBlend = -Math.expm1(-10 * dt);
    for (const p of pool) {
      const falling = p.dead || p.impactTime > 0;
      const yaw = p.backupYaw ?? (p.routine === 'coffee' && p.reaction === 'calm' && !p.crimePhase
        ? p.site.yaw : p.yaw + (p.direction < 0 ? Math.PI : 0));
      const stride = p.stopped || falling ? 0 : p.reaction === 'flee' ? 0.85 : 0.5;
      if (falling) { p.visualYaw = yaw; p.visualStride = 0; }
      else {
        const turn = Math.atan2(Math.sin(yaw - p.visualYaw), Math.cos(yaw - p.visualYaw));
        p.visualYaw += turn * turnBlend;
        p.visualStride += (stride - p.visualStride) * strideBlend;
      }
    }
    for (const mesh of Object.values(batches)) mesh.count = 0;
    const visible = pool.filter(p => Math.hypot(p.x - player.x, p.z - player.z) < VIEW_DISTANCE)
      .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z));
    stats.seated = 0; stats.drinking = 0; stats.working = 0;
    stats.routineSites = pool.filter(p => p.site).length;
    for (let i = 0; i < visible.length; i++) {
      const p = visible[i], detailed = i < DETAIL_COUNT;
      const falling = p.dead || p.impactTime > 0;
      const coerced = !falling && p.crimePhase && p.health > 0;
      const drinking = !falling && !coerced && p.routine === 'coffee' && p.reaction === 'calm';
      const working = !falling && !coerced && p.routine === 'work' && p.reaction === 'calm';
      const phone = !falling && !coerced && p.routine === 'phone' && p.reaction === 'calm';
      stats.drinking += Number(drinking); stats.working += Number(working);
      const swing = Math.sin(p.phase) * p.visualStride;
      const yaw = p.visualYaw;
      rootRotation.setFromAxisAngle(axis, falling ? Math.atan2(-p.impactVX, -p.impactVZ) : yaw);
      const fallBlend = p.dead ? Math.min(1, p.deathTime / .22) : falling ? Math.min(1, (RAGDOLL_DURATION - p.impactTime) / 0.22, p.impactTime / 0.6) : 0;
      tumbleRotation.setFromAxisAngle(limbAxis, -1.42 * fallBlend);
      const armAction = coerced ? (p.crimePhase === 'intimidation' ? -2.4 : p.crimePhase === 'emptying' ? -0.65 : -1.4) : phone ? -1.1 : working ? -0.8 + Math.sin(p.phase) * 0.25 : null;
      emitPersonParts(p.appearance, { kind: 'standing', stride: swing }, (name, x, y, z, sx, sy, sz, tint, rotation = 0) => {
        const side = x < 0 ? -1 : 1;
        if (name === 'hands' && !detailed) return;
        if (name === 'arms') {
          if (drinking && side > 0) { z = -0.13; rotation = -1.1; }
          if (armAction !== null) z = -0.13;
          rotation = coerced ? armAction : p.reaction === 'angry' ? -1.1 : p.reaction === 'panic' ? -2.1 : armAction ?? rotation;
        }
        if (name === 'hands') {
          if (coerced) y = p.crimePhase === 'intimidation' ? 1.59 : p.crimePhase === 'emptying' ? 0.86 : PERSON_MODEL.torso.y;
          if (drinking && side > 0) { y = 1.15; z = -0.32; }
          if (armAction !== null) z = -0.32;
        }
        if (falling && (name === 'arms' || name === 'legs' || name === 'hands')) {
          const flutter = Math.sin((RAGDOLL_DURATION - p.impactTime) * 13 + side * 1.7) * Math.min(0.4, p.impactHeight * 0.25);
          rotation = (name === 'arms' ? side * 0.9 : side * 0.3) * fallBlend + flutter;
          if (name === 'hands') { y += 0.28 * fallBlend; z += side * 0.2 * fallBlend; }
        }
        if (!falling && (name === 'legs' || name === 'shoes')) {
          const footLocalZ = Math.sin(swing * side) * 0.22 + PERSON_MODEL.shoes.z;
          const footX = p.x + (Math.cos(yaw) * side * PERSON_MODEL.legs.x + Math.sin(yaw) * footLocalZ) * p.height;
          const footZ = p.z + (-Math.sin(yaw) * side * PERSON_MODEL.legs.x + Math.cos(yaw) * footLocalZ) * p.height;
          const ground = (heightAt(footX, footZ) + PAVEMENT_LIFT - p.y) / p.height;
          if (name === 'legs') {
            y += ground;
          } else { y += ground; z = footLocalZ; }
        }
        const crewColor = p.crew && (name === 'torso' || name === 'arms') ? p.crew.color : tint;
        part(name, p, x, y, z, sx, sy, sz, crewColor, rotation);
      });
      if (drinking) {
        part('cups', p, 0.28, 1.20, -0.32, 0.065, 0.085, 0.065, 0xf1e7d1);
        part('cups', p, 0.28, 1.245, -0.32, 0.05, 0.008, 0.05, 0x65412d);
      }
      if (coerced && p.crimePhase === 'handover') part('tools', p, 0.28, 1.05, -0.35, 0.18, 0.2, 0.12, 0x9e8159);
      if (phone || working) part('tools', p, 0.28, working ? 0.96 : 1.23, -0.28, working ? 0.2 : 0.075, working ? 0.28 : 0.14, 0.025, working ? 0xc9b796 : 0x242a32);
      if (detailed && (p.bag || p.ambient === 'work')) part('bags', p, 0, 1.13, 0.19, 0.31, 0.39, 0.15, 0x544b3e);
    }
    stats.visible = visible.length; stats.detailed = Math.min(DETAIL_COUNT, visible.length);
    stats.drawCalls = 0; stats.triangles = 0;
    for (const mesh of Object.values(batches)) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      if (mesh.count) { stats.drawCalls++; stats.triangles += mesh.count * (mesh.geometry.index.count / 3); }
    }
  }
  function clipMovement(actor, dx, dz, radius = 0.35) {
    if (disposed || ![actor?.x, actor?.z, dx, dz, radius].every(Number.isFinite)) return { dx: 0, dz: 0, blocked: false };
    radius = Math.max(0, Math.min(4, radius));
    const reach = radius + PERSON_RADIUS + 0.02;
    // A slide can leave the original segment bounds but never travel farther
    // than the requested step. Include that envelope in the local broad phase.
    const envelope = reach + Math.hypot(dx, dz);
    const candidates = peopleIn(actor.x - envelope, actor.x + envelope, actor.z - envelope, actor.z + envelope);
    stats.collisionQueries++; stats.collisionCandidates = candidates.length;
    let x = actor.x, z = actor.z, remainingX = dx, remainingZ = dz, blocked = false;
    // Swept circles prevent tunnelling; remove only the inward component to slide.
    for (let iteration = 0; iteration < 3; iteration++) {
      let first = 1, hit = null;
      const length2 = remainingX * remainingX + remainingZ * remainingZ;
      if (length2 < 1e-12) break;
      for (const p of candidates) {
        if (p.dead) continue;
        if (p.id === actor.id && actor.isPedestrian) continue;
        const ox = x - p.x, oz = z - p.z, dot = ox * remainingX + oz * remainingZ;
        const c = ox * ox + oz * oz - reach * reach;
        if (dot >= 0) continue; // An existing overlap can always move apart.
        const discriminant = dot * dot - length2 * c;
        if (discriminant < 0) continue;
        const t = c <= 0 ? 0 : (-dot - Math.sqrt(discriminant)) / length2;
        if (t >= 0 && t <= first) { first = t; hit = p; }
      }
      if (!hit) { x += remainingX; z += remainingZ; break; }
      blocked = true;
      const t = Math.max(0, first - 0.001 / Math.sqrt(length2));
      x += remainingX * t; z += remainingZ * t;
      remainingX *= 1 - t; remainingZ *= 1 - t;
      const nx = x - hit.x, nz = z - hit.z, n = Math.hypot(nx, nz) || 1;
      const inward = (remainingX * nx + remainingZ * nz) / n;
      if (inward < 0) { remainingX -= nx / n * inward; remainingZ -= nz / n * inward; }
      hit.yieldTimer = 1.4;
      const before = pointAlong(hit.path, Math.max(0, hit.distance - 0.5));
      const after = pointAlong(hit.path, Math.min(hit.path.length, hit.distance + 0.5));
      const away = (after.x - before.x) * (hit.x - actor.x) + (after.z - before.z) * (hit.z - actor.z);
      hit.direction = away === 0 ? hit.initialDirection : away > 0 ? 1 : -1;
    }
    return { dx: x - actor.x, dz: z - actor.z, blocked };
  }
  function descriptor(p) { return Object.freeze({ id: p.id, x: p.x, z: p.z, health: p.health, reaction: p.reaction }); }
  function shotDescriptor(p) {
    return Object.freeze({ id: p.id, x: p.x, z: p.z, feetY: heightAt(p.x, p.z) + PAVEMENT_LIFT + p.impactHeight,
      height: p.impactTime > 0 ? .7 : 1.8 * p.height, radius: .36, interiorId: null, health: p.health });
  }
  function shotTargets() { return Object.freeze(disposed ? [] : pool.filter(p => p.health > 0).map(shotDescriptor)); }
  function rallyCrew(victim, source) {
    if (!victim.crew || source.offenderId !== 'player' || Math.hypot(victim.x - source.x, victim.z - source.z) > CREW_RADIUS) return;
    for (const ally of peopleIn(victim.x-CREW_RADIUS, victim.x+CREW_RADIUS, victim.z-CREW_RADIUS, victim.z+CREW_RADIUS)) {
      if (ally === victim || ally.crew !== victim.crew || ally.health <= 0 || ally.backupCooldown > 0 ||
        Math.hypot(ally.x - victim.x, ally.z - victim.z) > CREW_RADIUS ||
        (source.hasLineOfSight && !source.hasLineOfSight(ally,victim))) continue;
      ally.backupTimer = 6; ally.backupCooldown = 10;
    }
  }
  function damagePerson(p, dealt, source, kind, report = true) {
    p.health = Math.max(0, p.health - dealt); p.hitCooldown = 0.4;
    if (p.health === 0) p.crimePhase = null;
    if (source.offenderId === 'player' && kind === 'melee') p.playerHitTimer = 12;
    react(p, source, kind, true, report);
    if (kind !== 'explosion') rallyCrew(p,source);
    if (p.health === 0 && ['pistol', 'gunshot', 'firearm', 'shot', 'fire', 'explosion'].includes(kind)) {
      p.dead = true; p.deathTime = 0; p.stopped = true; p.anger = 0; p.angerOffender = null;
      p.impactTime = 0; p.impactHeight = 0; p.impactVX = p.impactVZ = p.impactVY = 0;
      p.y = heightAt(p.x, p.z) + PAVEMENT_LIFT;
    }
    p.stun = 0.65;
    if (p.health === 0 || dealt >= 35) { p.knockdown = 2.8; p.reaction = p.dead ? 'dead' : 'knockdown'; }
    else p.reaction = 'stunned';
    return descriptor(p);
  }
  function hitByShot(id, damage, ray) {
    const result = { hits: 0, people: [] }, p = disposed ? null : peopleById.get(id);
    if (!p || p.health <= 0 || p.hitCooldown > 0 || !ray || !Number.isFinite(damage) || damage <= 0 ||
      !Number.isFinite(rayTargetDistance(ray, shotDescriptor(p)))) return result;
    result.people.push(damagePerson(p, Math.min(100, damage),
      { x: ray.x, z: ray.z, offenderId: typeof ray.offenderId === 'string' ? ray.offenderId : 'player' }, 'gunshot'));
    result.hits = 1;
    return result;
  }
  function react(p, source, kind, hit = false, report = true) {
    const gun = ['pistol', 'gunshot', 'firearm', 'shot', 'fire'].includes(kind);
    // Bold bystanders (one in six) shoulder the player back after a witnessed
    // punch-up or vehicle assault instead of scattering. They still flee from
    // gunfire, once struck themselves, or while heavy police heat owns the endgame.
    if (!hit && !gun && p.bold && p.playerHitTimer <= 0 && wantedLevel < 3 && p.health >= 60 &&
      source.offenderId === 'player' && (kind === 'melee' || kind === 'vehicle assault')) {
      p.retaliate = true; p.anger = 1; p.angerOffender = 'player'; p.fear = 0;
      p.reactionTimer = 0; p.reaction = 'angry'; p.routine = 'walk'; p.returning = Boolean(p.site); p.stopped = false;
      return;
    }
    if (gun || hit) p.retaliate = false;
    p.fear = Math.max(p.fear, gun ? 1 : 0.65);
    p.fleeX = source.x; p.fleeZ = source.z;
    // Gunfire, crashes and explosions scatter bodies off the walking line; an
    // approaching car only speeds the sidewalk exit along the path.
    p.fleeScatter = kind !== 'traffic alarm';
    p.anger = gun ? 0 : hit ? (p.personality === 'assertive' && Math.hypot(p.x - source.x, p.z - source.z) <= 2.6 ? 1 : 0) : p.anger;
    if (gun || hit) p.angerOffender = p.anger ? source.offenderId : null;
    p.reaction = p.knockdown > 0 ? 'knockdown' : p.stun > 0 ? 'stunned' : p.anger ? 'angry' : 'panic';
    p.reactionTimer = gun ? 8 : 5;
    p.routine = 'interrupted';
    p.returning = Boolean(p.site);
    const before = pointAlong(p.path, Math.max(0, p.distance - 0.5));
    const after = pointAlong(p.path, Math.min(p.path.length, p.distance + 0.5));
    const dot = (after.x - before.x) * (p.x - source.x) + (after.z - before.z) * (p.z - source.z);
    if (Math.abs(dot) > 0.001) p.direction = dot > 0 ? 1 : -1;
    if (report && p.witnessCooldown <= 0) {
      emit({ type: 'witness', kind, x: source.x, z: source.z, witnessId: p.id, offenderId: source.offenderId });
      p.witnessCooldown = 0.8;
    }
  }
  function alert({ x, z, radius = 28, kind = 'gunshot', hasLineOfSight, offenderId = 'player' } = {}) {
    if (disposed || !Number.isFinite(x) || !Number.isFinite(z)) return 0;
    const reach = Number.isFinite(radius) ? Math.max(0, Math.min(100, radius)) : 28;
    let count = 0;
    for (const p of peopleIn(x - reach, x + reach, z - reach, z + reach)) {
      if (p.dead || p.knockdown > 0 || (hasLineOfSight && !hasLineOfSight({ x, z }, p))) continue;
      const distance = Math.hypot(p.x - x, p.z - z);
      if (distance > reach) continue;
      // Panic spreads outward from the danger: the closest adults react at
      // once and the rest follow after a delay that shrinks with proximity.
      if (p.reactionTimer > 0 || distance <= ALERT_IMMEDIATE_REACH) { react(p, { x, z, offenderId }, kind); count++; }
      else if (!p.pendingAlert && pendingAlerts.length < ALERT_QUEUE_CAP) {
        p.pendingAlert = true; count++;
        pendingAlerts.push({ p, kind, source: { x, z, offenderId },
          at: clock + ALERT_MAX_DELAY * (distance - ALERT_IMMEDIATE_REACH) / Math.max(ALERT_IMMEDIATE_REACH, reach - ALERT_IMMEDIATE_REACH) });
      }
    }
    return count;
  }
  function strike({ x, z, yaw = 0, range = 2, damage = 20, kind = 'melee', blastKind, hasLineOfSight, offenderId = 'player' } = {}) {
    const people = [];
    if (disposed || ![x, z, yaw, range, damage].every(Number.isFinite)) return { hits: 0, people };
    const explosion = kind === 'explosion';
    if (explosion && typeof hasLineOfSight !== 'function') return { hits: 0, people };
    const limits = explosion ? blastLimits(blastKind) : null;
    const reach = Math.max(0, Math.min(limits?.radius ?? 100, range)), power = Math.max(0, Math.min(limits?.maxDamage ?? 100, damage));
    const gun = ['pistol', 'gunshot', 'firearm', 'shot', 'fire'].includes(kind);
    const candidates = peopleIn(x - reach, x + reach, z - reach, z + reach).map(p => ({ p, distance: Math.hypot(p.x - x, p.z - z) }))
      .filter(({ p, distance }) => {
        const forward = (p.x - x) * -Math.sin(yaw) + (p.z - z) * -Math.cos(yaw);
        const lateral = Math.abs((p.x - x) * Math.cos(yaw) - (p.z - z) * Math.sin(yaw));
        return power > 0 && p.health > 0 && p.hitCooldown <= 0 && distance <= reach &&
          (explosion ? distance < reach : forward >= -0.3 && (gun ? lateral <= 0.55 : forward >= distance * 0.25)) &&
          (explosion || !hasLineOfSight || hasLineOfSight({ x, z }, p));
      }).sort((a, b) => a.distance - b.distance);
    for (const { p, distance } of candidates.slice(0, explosion ? 12 : gun ? 1 : 3)) {
      if (explosion && hasLineOfSight({ x, z }, p) !== true) continue;
      const dealt = explosion ? power * (1 - distance / reach) : power;
      people.push(damagePerson(p, dealt, { x, z, offenderId, hasLineOfSight }, kind, !explosion || p.health > dealt));
    }
    if (people.length && !explosion) alert({ x, z, radius: gun ? 40 : 16, kind, hasLineOfSight, offenderId });
    return { hits: people.length, people };
  }
  function applyVehicleImpacts(contacts, dt) {
    if (disposed || !(dt > 0) || !Array.isArray(contacts)) return 0;
    let accepted = 0;
    for (const contact of contacts) {
      if (!contact || typeof contact.targetId !== 'string' || !/^ped:\d+$/.test(contact.targetId) ||
        typeof contact.offenderId !== 'string' || contact.interiorId != null ||
        ![contact.speed, contact.vx, contact.vz].every(Number.isFinite) || contact.speed < RAGDOLL_SPEED) continue;
      const p = peopleById.get(Number(contact.targetId.slice(4)));
      const velocity = Math.hypot(contact.vx, contact.vz), strength = Math.min(34, contact.speed);
      if (!p || p.health <= 0 || !Number.isFinite(velocity) || velocity < 1e-6 || p.impactCooldown > 0 ||
        (p.impactTime > 0 && strength <= p.impactStrength)) continue;
      const impulse = Math.min(14, 2.5 + (strength - 8) * 0.45);
      p.impactVX = contact.vx / velocity * impulse; p.impactVZ = contact.vz / velocity * impulse;
      p.impactVY = Math.min(8, 3.5 + (strength - 8) * 0.17);
      p.impactStrength = strength; p.impactTime = RAGDOLL_DURATION; p.impactCooldown = 0.8; p.impactSerial++;
      p.knockdown = Math.max(p.knockdown, RAGDOLL_DURATION); p.reactionTimer = Math.max(p.reactionTimer, 5);
      p.reaction = 'knockdown'; p.stopped = true; p.routine = 'interrupted'; p.returning = Boolean(p.site);
      accepted++;
    }
    return accepted;
  }
  function moveImpactBody(p, dx, dz) {
    const actor = p;
    const clipped = clipMovement(actor, dx, dz, PERSON_RADIUS);
    if (moveActor) moveActor(actor, clipped.dx, clipped.dz, PERSON_RADIUS);
    else {
      // Component-only fallback retains the safe sidewalk; production injects
      // Simulation's swept static/water/vehicle owner.
      const steps = Math.max(1, Math.ceil(Math.hypot(clipped.dx, clipped.dz) / 0.15));
      for (let i = 0; i < steps; i++) {
        const x = actor.x + clipped.dx / steps, z = actor.z + clipped.dz / steps;
        if (!safe(x, z)) break;
        actor.x = x; actor.z = z;
      }
    }
    p.x = actor.x; p.z = actor.z;
  }
  function scatterFromDanger(p, dt) {
    const step = dt * p.speed * 2.7;
    let dx = p.x - p.fleeX, dz = p.z - p.fleeZ;
    const radial = Math.hypot(dx, dz);
    if (radial > 0.001) { dx /= radial; dz /= radial; }
    else { dx = Math.sin(p.visualYaw); dz = Math.cos(p.visualYaw); }
    const beforeX = p.x, beforeZ = p.z;
    moveImpactBody(p, dx * step, dz * step);
    let moved = Math.hypot(p.x - beforeX, p.z - beforeZ);
    if (moved < step * 0.35) {
      // The straight escape is blocked: take the nearest traversable
      // heading instead of grinding against the obstruction or teleporting.
      for (const bend of [0.7, -0.7, 1.4, -1.4, 2.1, -2.1]) {
        const bx = dx * Math.cos(bend) - dz * Math.sin(bend), bz = dx * Math.sin(bend) + dz * Math.cos(bend);
        const probeX = p.x, probeZ = p.z;
        moveImpactBody(p, bx * step, bz * step);
        const probed = Math.hypot(p.x - probeX, p.z - probeZ);
        if (probed > step * 0.35) { dx = bx; dz = bz; moved += probed; break; }
      }
    }
    if (moved > 0.002) {
      // Face the escape route; the render turn blend keeps heading smooth.
      p.yaw = Math.atan2(-dx, -dz);
      p.direction = 1;
    }
  }
  let recycleTimer = 0;
  function update(player, dt, traffic = [], hasLineOfSight, wanted = 0) {
    if (disposed || !(dt > 0)) return;
    dt = Math.min(dt, 0.1); recycleTimer += dt; clock += dt;
    wantedLevel = Number.isFinite(wanted) ? Math.max(0, Math.min(5, Math.floor(wanted))) : wantedLevel;
    for (let i = pendingAlerts.length - 1; i >= 0; i--) {
      const entry = pendingAlerts[i];
      if (entry.at > clock) continue;
      pendingAlerts.splice(i, 1); entry.p.pendingAlert = false;
      if (peopleById.get(entry.p.id) === entry.p && !entry.p.dead && entry.p.health > 0) react(entry.p, entry.source, entry.kind);
    }
    for (const p of pool) {
      const gap = Math.hypot(p.x - player.x, p.z - player.z);
      // A lethal casualty stays down until the existing distant crowd recycler
      // can reuse its slot out of sight. Fist knockouts keep their recovery.
      if (p.dead) {
        p.deathTime = Math.min(.22, p.deathTime + dt);
        p.reaction = 'dead'; p.stopped = true;
        continue;
      }
      for (const key of ['drivingReportCooldown', 'hitCooldown', 'witnessCooldown', 'retaliationCooldown', 'stun', 'knockdown', 'reactionTimer', 'yieldTimer', 'playerHitTimer', 'impactCooldown', 'backupTimer', 'backupCooldown']) p[key] = Math.max(0, p[key] - dt);
      p.backupYaw = null;
      if (p.impactTime > 0) {
        p.impactTime = Math.max(0, p.impactTime - dt);
        moveImpactBody(p, p.impactVX * dt, p.impactVZ * dt);
        const drag = Math.exp(-(p.impactHeight > 0 ? 1.2 : 7) * dt);
        p.impactVX *= drag; p.impactVZ *= drag;
        p.impactVY -= 12 * dt;
        p.impactHeight = Math.max(0, p.impactHeight + p.impactVY * dt);
        if (p.impactHeight === 0) p.impactVY = 0;
        const base = pointAlong(p.path, p.distance);
        p.offsetX = p.x - base.x - p.nx * p.escape; p.offsetZ = p.z - base.z - p.nz * p.escape;
        p.y = heightAt(p.x, p.z) + PAVEMENT_LIFT + p.impactHeight;
        p.reaction = 'knockdown'; p.stopped = true;
        if (p.impactTime === 0) { p.impactHeight = 0; p.impactVY = 0; p.y = heightAt(p.x, p.z) + PAVEMENT_LIFT; }
        continue;
      }
      if (p.reactionTimer <= 0 && p.knockdown <= 0 && p.stun <= 0) {
        p.reaction = 'calm'; p.fear = 0; p.anger = 0; p.angerOffender = null; p.health = Math.min(100, p.health + dt * 20);
      } else if (p.knockdown > 0) p.reaction = 'knockdown';
      else if (p.stun > 0) p.reaction = 'stunned';
      else p.reaction = p.anger ? 'angry' : 'flee';
      const speed = Math.abs(player.speed || 0);
      const dx = p.x - player.x, dz = p.z - player.z;
      const forward = (player.speed < 0 ? -1 : 1);
      const fx = -Math.sin(player.yaw || 0) * forward, fz = -Math.cos(player.yaw || 0) * forward;
      const along = dx * fx + dz * fz, lateral = Math.abs(dx * fz - dz * fx);
      const seen = gap < 9 && (!hasLineOfSight || hasLineOfSight(player, p));
      const impact = speed > 4 && gap < 1.4 && seen;
      const dangerous = speed > 16 && gap < 3.6 && along > -1.5 && lateral < 2.5 && seen;
      p.recklessExposure = dangerous ? Math.min(0.6, p.recklessExposure + dt) : 0;
      if ((impact || p.recklessExposure >= 0.5 || (dangerous && speed > 25 && gap < 2.5)) && p.drivingReportCooldown <= 0) {
        emit({ type: 'witness', kind: impact ? 'vehicle assault' : 'reckless', x: player.x, z: player.z,
          witnessId: p.id, offenderId: 'player' });
        p.drivingReportCooldown = 8;
      }
      const frightening = speed > 9 && gap < 9 && seen;
      const dangerousCar = traffic.find(car => Math.abs(car.speed || 0) > 9 && Math.hypot(car.x - p.x, car.z - p.z) < 9 &&
        (!hasLineOfSight || hasLineOfSight(car, p)));
      if ((frightening || dangerousCar) && p.reactionTimer <= 0) {
        const source = frightening ? player : dangerousCar;
        // Alarm is visible feedback; it does not itself establish an offence.
        react(p, { x: source.x, z: source.z, offenderId: frightening ? 'player' : String(source.id || 'npc:traffic') }, 'traffic alarm', false, false);
      }
      const coerced = p.crimePhase && p.health > 0;
      if (coerced) {
        p.routine = 'interrupted'; p.returning = Boolean(p.site); p.fear = Math.max(p.fear, 0.8);
        if (p.knockdown <= 0 && p.stun <= 0) p.reaction = 'compliant';
      }
      if (p.retaliate && (wantedLevel >= 3 || p.health < 60 || p.playerHitTimer > 0)) {
        p.retaliate = false;
        // Police own the endgame: bold holdouts scatter once stars climb to 3.
        if (wantedLevel >= 3 && p.knockdown <= 0 && p.stun <= 0 && p.reactionTimer <= 0)
          react(p, { x: player.x, z: player.z, offenderId: 'player' }, 'melee', false, false);
      }
      const backing = p.backupTimer > 0 && !coerced && p.health > 0 && p.knockdown <= 0 && p.stun <= 0 &&
        speed < 3 && gap < CREW_RADIUS && (!hasLineOfSight || hasLineOfSight(p,player));
      // A bold retaliator closes on the player and lands 2 HP shove pulses
      // through the same retaliation event the crew backup path already uses.
      const avenging = p.retaliate && !coerced && p.health > 0 && p.knockdown <= 0 && p.stun <= 0 &&
        speed < 3 && gap < 40 && (!hasLineOfSight || hasLineOfSight(p,player));
      if (backing || avenging) {
        p.reaction = 'angry'; p.backupYaw = Math.atan2(dx,dz);
      }
      if (!coerced && p.reaction === 'angry' && (backing || avenging || p.angerOffender === 'player') && gap < 2.1 && p.retaliationCooldown <= 0 &&
        (!hasLineOfSight || hasLineOfSight(p, player))) {
        emit({ type: 'retaliation', kind: 'melee', x: p.x, z: p.z, personId: p.id, targetId: 'player', damage: avenging ? 2 : 5 });
        p.retaliationCooldown = avenging ? 2 : 2.2;
      }
      if (backing || avenging) {
        const beforeX = p.x, beforeZ = p.z;
        const stride = Math.min(2.2 * dt, Math.max(0,gap - 1.55));
        if (stride > 0) moveImpactBody(p, -dx / gap * stride, -dz / gap * stride);
        p.stopped = Math.hypot(p.x - beforeX,p.z - beforeZ) < .001;
        const base = pointAlong(p.path,p.distance);
        p.offsetX = p.x - base.x - p.nx * p.escape; p.offsetZ = p.z - base.z - p.nz * p.escape;
        p.y = heightAt(p.x,p.z) + PAVEMENT_LIFT;
        if (!p.stopped) p.phase += dt * 8;
        continue;
      }
      if (p.reaction === 'calm') {
        if (p.routine === 'interrupted') { p.routine = 'walk'; p.returning = Boolean(p.site); }
        if (p.site) {
          if (p.returning) {
            const toSite = p.site.distance - p.distance;
            if (Math.abs(toSite) < 0.16 && p.yieldTimer <= 0) {
              p.distance = p.site.distance; p.escape = 0; p.routine = p.ambient;
              p.returning = false; p.routineClock = 8 + p.id % 8;
            } else p.direction = toSite >= 0 ? 1 : -1;
          } else {
            p.routineClock = Math.max(0, p.routineClock - dt);
            if (p.routineClock <= 0) {
              if (p.routine === 'walk') p.returning = true;
              else { p.routine = 'walk'; p.routineClock = 5 + p.id % 4; }
            }
          }
        }
        if (p.yieldTimer > 0) { p.routine = 'walk'; p.returning = false; p.routineClock = 3; }
      }
      const ambientStop = p.reaction === 'calm' && ['coffee', 'work', 'phone', 'wait'].includes(p.routine);
      if (p.reaction === 'flee' && p.reactionTimer > 0 && !coerced && p.health > 0 && p.fleeScatter &&
        Number.isFinite(p.fleeX) && Number.isFinite(p.fleeZ)) {
        // Scatter straight away from the danger point, leaving the walking
        // line when needed, through the same swept body movement as impacts.
        p.stopped = false;
        const stepX = p.x, stepZ = p.z;
        scatterFromDanger(p, dt);
        // Stride advances only with real ground covered: blocked feet never
        // slide and the gait rate matches calm walking per metre.
        p.phase += Math.hypot(p.x - stepX, p.z - stepZ) * STRIDE_PHASE_RATE;
        const base = pointAlong(p.path, p.distance);
        p.offsetX = p.x - base.x - p.nx * p.escape; p.offsetZ = p.z - base.z - p.nz * p.escape;
        p.y = heightAt(p.x, p.z) + PAVEMENT_LIFT;
        continue;
      }
      const caution = Math.min(11, 5 + Math.abs(player.speed || 0) * 0.12);
      p.stopped = coerced || ambientStop || p.knockdown > 0 || p.stun > 0 || p.reaction === 'angry' || (p.reaction === 'calm' && p.yieldTimer <= 0 && gap < caution) || traffic.some(car => Math.hypot(car.x - p.x, car.z - p.z) < 4.5);
      const escape = coerced ? p.escape : ambientStop ? 0 : gap < 7 ? 0.45 : 0;
      p.escape += Math.max(-dt * 0.6, Math.min(dt * 0.9, escape - p.escape));
      if (!p.stopped) {
        const previousDistance = p.distance;
        p.distance += p.direction * p.speed * (p.reaction === 'flee' ? 2.7 : p.yieldTimer > 0 ? 2.2 : 1) * dt;
        if (p.distance > p.path.length) { p.distance = p.path.length; p.direction = -1; }
        if (p.distance < 0) { p.distance = 0; p.direction = 1; }
        const candidate = pointAlong(p.path, p.distance);
        const blocked = peopleIn(candidate.x - 1, candidate.x + 1, candidate.z - 1, candidate.z + 1)
          .some(other => other !== p && Math.hypot(candidate.x - other.x, candidate.z - other.z) < 0.82);
        if (blocked) { p.distance = previousDistance; p.direction *= -1; }
        p.phase += Math.abs(p.distance - previousDistance) * STRIDE_PHASE_RATE;
      }
      if (coerced) p.phase += dt;
      if (ambientStop) p.phase += dt * (p.routine === 'work' ? 2 : 0.6);
      const base = pointAlong(p.path, p.distance);
      if (Math.hypot(p.offsetX, p.offsetZ) > 0.001) {
        const previousX = p.x, previousZ = p.z;
        // Rejoin the sidewalk through the same sweep instead of snapping the
        // launched body through a wall, another adult or the striking car.
        const decay = Math.exp(-dt * 0.8);
        moveImpactBody(p, base.x + base.nx * p.escape + p.offsetX * decay - p.x,
          base.z + base.nz * p.escape + p.offsetZ * decay - p.z);
        const x = p.x, z = p.z;
        Object.assign(p, base); p.x = x; p.z = z;
        p.offsetX = x - base.x - p.nx * p.escape; p.offsetZ = z - base.z - p.nz * p.escape;
        if (Math.hypot(x - previousX, z - previousZ) < 0.001) p.stopped = true;
      } else {
        p.offsetX = 0; p.offsetZ = 0;
        Object.assign(p, base); p.x += p.nx * p.escape; p.z += p.nz * p.escape;
      }
      p.y = heightAt(p.x, p.z) + PAVEMENT_LIFT;
    }
    if (recycleTimer >= 1) {
      recycleTimer = 0;
      const desired = populationAt(player);
      if (pool.length < desired) {
        const activeIds = new Set(pool.map(p => p.id));
        for (const person of residents) {
          if (pool.length >= desired) break;
          if (activeIds.has(person.id)) continue;
          const path = choosePath(player, 210, 410);
          if (!path) break;
          const distance = random() * path.length, candidate = pointAlong(path, distance);
          if (Math.hypot(candidate.x - player.x, candidate.z - player.z) <= 200 ||
            pool.some(other => Math.hypot(other.x - candidate.x, other.z - candidate.z) < 2)) continue;
          place(person, path, distance); pool.push(person);
        }
      } else if (pool.length > desired) {
        for (let i = pool.length - 1; i >= desired; i--) {
          if (Math.hypot(pool[i].x - player.x, pool[i].z - player.z) > VIEW_DISTANCE) pool.splice(i, 1);
        }
      }
      stats.count = pool.length;
      for (const p of pool) {
        if (Math.hypot(p.x - player.x, p.z - player.z) <= 550) continue;
        const path = choosePath(player, 210, 410);
        if (!path) continue;
        const distance = random() * path.length, candidate = pointAlong(path, distance);
        const gap = Math.hypot(candidate.x - player.x, candidate.z - player.z);
        if (gap > 200 && gap < 460 && pool.every(other => other === p || Math.hypot(other.x - candidate.x, other.z - candidate.z) >= 2)) {
          place(p, path, distance); stats.recycled++;
        }
      }
      assignCrews(player);
    }
    rebuildPeopleGrid(); render(player, dt);
    stats.retaliatorCount = pool.reduce((total, p) => total + (p.retaliate ? 1 : 0), 0);
  }
  function getCrimeTarget(id) {
    if (!(typeof id === 'number' && Number.isInteger(id)) && !(typeof id === 'string' && /^(ped:)?\d+$/.test(id))) return null;
    const key = typeof id === 'number' ? id : Number(id.replace(/^ped:/, ''));
    const p = peopleById.get(key);
    return p ? Object.freeze({ id: `ped:${p.id}`, kind: 'pedestrian', x: p.x, z: p.z, health: p.health,
      threatened: p.playerHitTimer > 0, lastPlayerHit: p.playerHitTimer > 0 }) : null;
  }
  function setCrime(activity) {
    crime = activity && ['robbery', 'mugging'].includes(activity.type) && ['intimidation', 'emptying', 'handover'].includes(activity.phase)
      ? { targetId: String(activity.targetId), phase: activity.phase } : null;
    for (const p of pool) p.crimePhase = p.health > 0 && crime?.targetId === `ped:${p.id}` ? crime.phase : null;
  }
  // Reuse caller-owned records for the simulation broad phase. Internal people
  // and their appearance/routine state never cross this position-only boundary.
  function writeContacts(target = []) {
    const count = disposed ? 0 : pool.length;
    for (let i = 0; i < count; i++) {
      const p = pool[i], record = target[i] || (target[i] = {});
      record.id = p.appearance.id; record.x = p.x; record.z = p.z;
      record.radius = PERSON_RADIUS; record.active = !p.dead;
    }
    target.length = count;
    return target;
  }
  resetPopulation(spawn);
  return { update, applyVehicleImpacts, resetPopulation, clipMovement, writeContacts, stats, alert, strike, setCrime, getCrimeTarget, shotTargets, hitByShot,
    drainEvents() { return events.splice(0); },
    snapshot() { return Object.freeze(pool.map(p => Object.freeze({ id: p.id, appearanceKey: p.appearance.key, appearance: p.appearance, x: p.x, y: p.y, z: p.z,
      yaw: p.backupYaw ?? (p.routine === 'coffee' && p.reaction === 'calm' ? p.site.yaw : p.yaw + (p.direction < 0 ? Math.PI : 0)), roadId: p.path.roadId, roadName: p.path.name,
      sidewalkOffset: p.path.offset, yieldTimer: p.yieldTimer, escape: p.escape, stopped: p.stopped, phase: p.phase,
      routine: p.routine, ambient: p.ambient, routineClock: p.routineClock, returning: p.returning, personality: p.personality, bold: p.bold, retaliate: p.retaliate,
      seat: null, crew: p.crew?.name ?? null, backing: p.backupYaw !== null,
      routineSite: p.site ? Object.freeze({ x: p.site.x, z: p.site.z, roadId: p.path.roadId }) : null,
      threatened: p.playerHitTimer > 0, lastPlayerHit: p.playerHitTimer > 0, crimePhase: p.health > 0 ? p.crimePhase : null,
      health: p.health, dead: p.dead, deathTime: p.deathTime, reaction: p.reaction, fear: p.fear, anger: p.anger,
      stun: p.stun, knockdown: p.knockdown, reactionTimer: p.reactionTimer,
      impactTime: p.impactTime, impactSerial: p.impactSerial, impactStrength: p.impactStrength, impactHeight: p.impactHeight,
      impactVX: p.impactVX, impactVZ: p.impactVZ }))); },
    dispose() {
      if (disposed) return;
      disposed = true; events.length = 0; crime = null; pendingAlerts.length = 0; peopleCells.clear(); peopleById.clear(); pathCells.clear(); scene.remove(group); capsule.dispose(); sphere.dispose(); box.dispose(); cup.dispose(); material.dispose();
      for (const mesh of Object.values(batches)) mesh.dispose();
    } };
}
