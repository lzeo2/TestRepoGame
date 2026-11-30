import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import * as THREE from '../assets/car-arcade/vendor/three.module.js';
import { createPedestrians } from '../Games/Capital Drive/pedestrians.js';
const bounds = { minX: -500, maxX: 500, minZ: -500, maxZ: 500 };
const road = { id: 'street', name: 'Example Street', type: 'residential', width: 8, points: [[-350, 0], [0, 0], [350, 0]] };
const fixture = { bounds, roads: [road], spawn: { x: 0, z: 0, yaw: 0 }, buildings: [
  { points: [[30, 4], [60, 4], [60, 20], [30, 20]] }
], landmarks: [] };
const heightAt = (x, z) => x * 0.001 + z * 0.002;
const scene = new THREE.Scene();
const pedestrians = createPedestrians(scene, fixture, heightAt);
assert.equal(pedestrians.stats.count, 36);
assert(pedestrians.stats.visible >= 20, 'population appears near the initial player');
assert.equal(scene.children[0].children.length, 10, 'body parts share ten instanced body/prop batches');
assert(pedestrians.stats.drawCalls <= 10);
assert(pedestrians.stats.detailed <= 20);
function checkFixture() {
  for (const p of pedestrians.snapshot()) {
    assert(Math.abs(Math.abs(p.z) - (5.2 + p.escape)) < 1e-8, 'walkers stay at road half-width plus 1.2m on straight sidewalks');
    assert(!(p.x > 30 && p.x < 60 && p.z > 4 && p.z < 20), 'building footprint is avoided');
    assert(Math.abs(p.y - heightAt(p.x, p.z) - 0.05) < 1e-8, 'feet follow terrain and pavement lift');
    assert(p.x > bounds.minX && p.x < bounds.maxX && p.z > bounds.minZ && p.z < bounds.maxZ);
    assert([p.x, p.y, p.z, p.yaw, p.phase].every(Number.isFinite));
  }
}
checkFixture();
const shoeBatch = scene.children[0].children.find(mesh => mesh.name === 'Pedestrian shoes');
const shoeMatrix = new THREE.Matrix4(), shoeCenter = new THREE.Vector3(), shoeScale = new THREE.Vector3(), shoeRotation = new THREE.Quaternion();
for (let i = 0; i < shoeBatch.count; i++) {
  shoeBatch.getMatrixAt(i, shoeMatrix);
  shoeMatrix.decompose(shoeCenter, shoeRotation, shoeScale);
  assert(Math.abs(shoeCenter.y - shoeScale.y / 2 - heightAt(shoeCenter.x, shoeCenter.z) - 0.05) < 1e-5,
    'each individual shoe sole rests on its own terrain sample');
}
const initial = pedestrians.snapshot();
assert(Object.isFrozen(initial) && Object.isFrozen(initial[0]), 'snapshots cannot mutate the simulation');
const repeated = createPedestrians(new THREE.Scene(), fixture, heightAt);
assert.deepEqual(repeated.snapshot(), initial, 'fixed seed reproduces population');
repeated.dispose();
for (let i = 0; i < 600; i++) pedestrians.update({ x: 0, z: -30, speed: 0 }, 1 / 30);
checkFixture();
assert.notDeepEqual(pedestrians.snapshot(), initial, 'walkers advance along the street');
const paused = pedestrians.snapshot();
const matrices = scene.children[0].children.map(mesh => [...mesh.instanceMatrix.array]);
for (let i = 0; i < 20; i++) pedestrians.update({ x: 400, z: 400, speed: 30 }, 0);
assert.deepEqual(pedestrians.snapshot(), paused, 'zero dt freezes movement, reactions and animation');
assert.deepEqual(scene.children[0].children.map(mesh => [...mesh.instanceMatrix.array]), matrices, 'pause freezes rendered poses too');
const near = pedestrians.snapshot().find(p => p.ambient === 'walk');
pedestrians.update({ x: near.x, z: near.z, speed: 0 }, 0.1);
const reacted = pedestrians.snapshot().find(p => p.id === near.id);
assert(reacted.stopped && reacted.escape > 0, 'nearby car stops walkers and they retreat into the pavement');
const contactsOut=[];
assert.equal(pedestrians.writeContacts(contactsOut),contactsOut,'contact output reuses its caller array');
const copy=pedestrians.snapshot(),records=contactsOut.slice();
assert.deepEqual(contactsOut,copy.map(p=>({id:`ped:${p.id}`,x:p.x,z:p.z,radius:.32,active:true})),'contacts copy every physical adult position');
contactsOut[0].x=999999;
assert.notEqual(pedestrians.snapshot()[0].x,999999,'external contact edits cannot mutate people');
pedestrians.writeContacts(contactsOut);
assert(contactsOut.every((record,i)=>record===records[i]),'steady updates reuse bounded contact records');
pedestrians.resetPopulation(fixture.spawn);
pedestrians.writeContacts(contactsOut);
assert.deepEqual(contactsOut,pedestrians.snapshot().map(p=>({id:`ped:${p.id}`,x:p.x,z:p.z,radius:.32,active:true})),'reset refreshes contacts from current physical positions');
pedestrians.dispose(); pedestrians.dispose();
assert.equal(scene.children.length, 0, 'dispose removes all pedestrian batches');
assert.equal(pedestrians.writeContacts([{}]).length, 0, 'disposed pedestrians clear caller contact records');
console.log('PASS deterministic sidewalk offsets, building avoidance, terrain, walking, car response, pause and disposal');

const map = JSON.parse(await readFile(new URL('../Games/Capital Drive/data/canberra.json', import.meta.url), 'utf8'));
const actual = createPedestrians(new THREE.Scene(), map, heightAt);
assert.equal(actual.stats.count, 36);
assert(actual.stats.visible >= 20, 'actual map starts with nearby pedestrians');
const initialStats = { ...actual.stats };
assert(actual.stats.triangles < 60000, 'population stays within a modest low-poly budget');
const outlines = map.buildings.map(building => ({ points: building.points,
  minX: Math.min(...building.points.map(p => p[0])), maxX: Math.max(...building.points.map(p => p[0])),
  minZ: Math.min(...building.points.map(p => p[1])), maxZ: Math.max(...building.points.map(p => p[1])) }));
function insideOutline(p, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j];
    if ((a[1] > p.z) !== (b[1] > p.z) && p.x < (b[0] - a[0]) * (p.z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
const named = new Map(map.roads.map(r => [r.id, r]));
function distanceToSegment(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a[0] - dx * t, p.z - a[1] - dz * t);
}
function checkActual() {
  for (const p of actual.snapshot()) {
    assert([p.x, p.y, p.z, p.yaw].every(Number.isFinite));
    assert(p.x > map.bounds.minX && p.x < map.bounds.maxX && p.z > map.bounds.minZ && p.z < map.bounds.maxZ);
    assert(!outlines.some(b => p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ && insideOutline(p, b.points)),
      'actual mapped building outlines are never occupied');
    const r = named.get(p.roadId);
    assert(r.name && ['residential', 'tertiary', 'living_street', 'unclassified'].includes(r.type));
    const distance = Math.min(...r.points.slice(1).map((b, i) => distanceToSegment(p, r.points[i], b)));
    assert(distance >= r.width / 2 + 0.5, 'actual-map walkers remain off asphalt');
    assert(distance <= r.width / 2 + 1.75, 'walkers remain within the pavement ribbon');
  }
}
checkActual();
function aheadCount(player) {
  const fx = -Math.sin(player.yaw || 0), fz = -Math.cos(player.yaw || 0);
  return actual.snapshot().filter(p => {
    const dx = p.x - player.x, dz = p.z - player.z;
    const forward = dx * fx + dz * fz, lateral = Math.abs(dx * fz - dz * fx);
    return forward >= 10 && forward <= 60 && lateral < forward * 0.5 + 3;
  }).length;
}
assert(aheadCount(map.spawn) >= 3, 'several pedestrians begin on sidewalks within the chase camera view ahead');
const manuka = { ...map.landmarks.find(p => p.id === 'manuka'), yaw: 0 };
actual.resetPopulation(manuka);
assert.equal(actual.stats.count, 36, 'teleports reuse the same population');
assert(actual.stats.visible >= 20, 'Manuka arrival immediately has nearby walkers');
assert(aheadCount(manuka) >= 2, 'Manuka arrival places walkers ahead as well as around the destination');
checkActual();
const arrived = actual.snapshot();
actual.update({ x: 3000, z: 2000, yaw: 0 }, 0);
assert.deepEqual(actual.snapshot(), arrived, 'pause still freezes an explicitly reset population');
actual.resetPopulation(manuka);
assert.deepEqual(actual.snapshot(), arrived, 'repeating the same teleport is deterministic');
actual.resetPopulation(map.spawn);
console.log('PASS immediate Manuka population reset, forward sidewalk visibility and deterministic paused arrivals');
for (let i = 0; i < 1800; i++) actual.update(map.spawn, 1 / 30);
checkActual();
const far = { x: map.spawn.x + 1300, z: map.spawn.z + 300, speed: 0 };
for (let i = 0; i < 35; i++) actual.update(far, 1 / 30);
assert(actual.stats.recycled > 0, 'far pedestrians are reused near the player');
checkActual();
for (const p of actual.snapshot()) {
  const gap = Math.hypot(p.x - far.x, p.z - far.z);
  assert(gap > 180, 'recycled pedestrians enter outside the visible radius');
}
console.log(`PASS actual Canberra map: ${actual.stats.count} adults, ${actual.stats.paths} safe paths, ${actual.stats.recycled} recycled, ${initialStats.visible} initially visible, ${initialStats.triangles} initial triangles, <=10 draws`);
actual.alert({ x: far.x, z: far.z, radius: 100, kind: 'gunshot' });
for (let i = 0; i < 120; i++) actual.update(far, 1 / 30);
checkActual();
actual.dispose();

const combat = createPedestrians(new THREE.Scene(), fixture, heightAt);
const origin = fixture.spawn;
const calmPopulation = combat.snapshot();
const target = calmPopulation[0];
const attack = { x: target.x, z: target.z + 1, yaw: 0, range: 1.2, damage: 40, kind: 'melee' };
assert.equal(combat.strike({ ...attack, hasLineOfSight: () => false }).hits, 0, 'occluded strikes cannot hit');
assert.equal(combat.strike({ ...attack, damage: NaN }).hits, 0, 'invalid damage cannot corrupt health');
const hit = combat.strike(attack);
assert.equal(hit.hits, 1, 'forward close melee hits only the nearby adult');
assert.equal(hit.people[0].health, 60);
assert.equal(combat.snapshot()[0].reaction, 'knockdown');
assert(combat.writeContacts().some(p=>p.id===`ped:${target.id}`&&p.active),'down adults remain physical contact bodies');
assert.equal(combat.strike(attack).hits, 0, 'hit cooldown prevents repeated same-frame damage');
const witnesses = combat.drainEvents();
assert(witnesses.some(event => event.type === 'witness'), 'nearby adults witness the strike');
assert.deepEqual(combat.drainEvents(), [], 'events drain exactly once');
combat.alert({ x: attack.x, z: attack.z, radius: 16, kind: 'gunshot' });
assert.deepEqual(combat.drainEvents(), [], 'witness cooldown prevents repeated instant reports');
const pausedCombat = combat.snapshot();
combat.update({ x: target.x, z: target.z, speed: 30 }, 0);
assert.deepEqual(combat.snapshot(), pausedCombat, 'zero dt freezes damage and every reaction timer');
for (let i = 0; i < 120; i++) combat.update({ x: 0, z: -100, speed: 0 }, 0.1);
assert.equal(combat.snapshot()[0].health, 100, 'bounded recovery restores health');
assert.equal(combat.snapshot()[0].reaction, 'calm');
combat.resetPopulation(origin);
assert.deepEqual(combat.snapshot(), calmPopulation, 'reset clears damage, timers and reactions deterministically');
assert.deepEqual(combat.drainEvents(), []);
assert(combat.alert({ x: target.x, z: target.z, radius: 30, kind: 'gunshot' }) > 0);
assert(combat.snapshot().some(p => p.reaction === 'panic'), 'firing immediately raises visible arms');
combat.update({ x: 0, z: -100 }, 0.1);
assert(combat.snapshot().some(p => p.reaction === 'flee'), 'panic turns into sidewalk fleeing');
for (let i = 0; i < 120; i++) combat.update({ x: 0, z: -100 }, 0.1);
for (const p of combat.snapshot()) {
  assert(p.x > bounds.minX && p.x < bounds.maxX && p.z > bounds.minZ && p.z < bounds.maxZ, 'fleeing stays inside the map');
  assert(!(p.x > 30 && p.x < 60 && p.z > 4 && p.z < 20), 'fleeing never enters buildings');
}
combat.resetPopulation(origin);
const angry = combat.snapshot()[0];
combat.strike({ x: angry.x, z: angry.z + 1, yaw: 0, range: 1.2, damage: 10 });
combat.drainEvents();
for (let i = 0; i < 8; i++) combat.update({ x: angry.x, z: angry.z + 1 }, 0.1);
const retaliation = combat.drainEvents().filter(event => event.type === 'retaliation');
assert.equal(retaliation.length, 1, 'occasional angry adult retaliates after stun');
assert.equal(retaliation[0].damage, 5);
for (let i = 0; i < 10; i++) combat.update({ x: angry.x, z: angry.z + 1 }, 0.1);
assert.equal(combat.drainEvents().filter(event => event.type === 'retaliation').length, 0, 'retaliation has cooldown');
combat.resetPopulation(origin);
const carTarget = combat.snapshot()[0];
combat.update({ x: carTarget.x, z: carTarget.z, speed: 20 }, 0.1);
assert.notEqual(combat.snapshot()[0].reaction, 'calm', 'reckless cars trigger panic');
combat.resetPopulation(origin);
combat.strike({ x: target.x, z: target.z + 1, yaw: 0, range: 1.2, damage: 100, kind: 'pistol' });
assert.equal(combat.snapshot()[0].health, 0);
for (let i = 0; i < 180; i++) combat.update({ x: 0, z: -100 }, 0.1);
assert.equal(combat.snapshot()[0].health, 0, 'lethal firearm casualties remain down while nearby');
combat.dispose();
assert.equal(combat.alert({ x: 0, z: 0 }), 0);
assert.equal(combat.strike(attack).hits, 0);
assert.deepEqual(combat.drainEvents(), []);
console.log('PASS street reactions: hit/LOS/cooldowns, witnesses drain once, panic/flee safe paths, recovery/reset, retaliation and disposal');

const crewFixture={...fixture,landmarks:[{id:'kingston',x:0,z:0}]};
const crews=createPedestrians(new THREE.Scene(),crewFixture,heightAt);
const harbour=crews.snapshot().filter(p=>p.crew==='Harbour Crew');
assert(harbour.length>=2 && harbour.length<=3,'one small crew is drawn from Kingston residents');
const [member,ally]=harbour;
const attacker={x:member.x-.5,z:member.z,yaw:-Math.PI/2};
const cleanHit=(offenderId,hasLineOfSight)=>crews.strike({...attacker,range:.65,damage:15,offenderId,hasLineOfSight});
const nearAlly={x:ally.x-.7,z:ally.z,yaw:0,speed:0};
assert.equal(cleanHit('npc:test',()=>true).hits,1);
crews.update(nearAlly,.05,[],()=>true);
assert(!crews.snapshot().some(p=>p.backing),'ambient blame cannot turn a crew against the player');
crews.resetPopulation(crewFixture.spawn);
assert.equal(cleanHit('player',(from,to)=>to.id===member.id && typeof from.id!=='number').hits,1);
crews.update(nearAlly,.05,[],()=>true);
assert(!crews.snapshot().some(p=>p.backing),'a crew member has to see the victim to answer a melee attack');
crews.resetPopulation(crewFixture.spawn);
assert.equal(cleanHit('player',()=>true).hits,1);
crews.drainEvents();
crews.update(nearAlly,.05,[],()=>false);
assert(!crews.snapshot().some(p=>p.backing));
assert.equal(crews.drainEvents().length,0,'cover blocks crew retaliation');
crews.update(nearAlly,.05,[],()=>true);
assert(crews.snapshot().find(p=>p.id===ally.id).backing);
assert(crews.drainEvents().some(event=>event.type==='retaliation'&&event.personId===ally.id&&event.targetId==='player'));
crews.update(nearAlly,.05,[],()=>true);
assert.equal(crews.drainEvents().length,0,'crew uses the same physical retaliation cooldown');
crews.dispose();
console.log('PASS bounded Kingston crew affiliation, attack attribution, mutual sight, physical retaliation and cooldown');

const attributed = createPedestrians(new THREE.Scene(), fixture, heightAt);
const bystander = attributed.snapshot()[0];
const innocent = { x: bystander.x, z: bystander.z + 1, speed: 0 };
attributed.update(innocent, 0.1, [{ id: 'traffic:7', x: bystander.x, z: bystander.z, speed: 20 }]);
assert.notEqual(attributed.snapshot()[0].reaction, 'calm', 'AI car still frightens nearby adults');
assert(attributed.drainEvents().every(event => event.offenderId === 'traffic:7'), 'AI driver owns every resulting witness report');
attributed.resetPopulation(origin);
attributed.strike({ x: bystander.x, z: bystander.z + 1, range: 1.2, damage: 10, offenderId: 'traffic:7' });
attributed.drainEvents();
for (let i = 0; i < 12; i++) attributed.update(innocent, 0.1);
assert.equal(attributed.drainEvents().filter(event => event.type === 'retaliation').length, 0, 'adult anger at NPC never attacks innocent player');
attributed.resetPopulation(origin);
attributed.update({ ...innocent, z: bystander.z, speed: 20 }, 0.1);
assert(attributed.drainEvents().some(event => event.offenderId === 'player'), 'genuine player reckless driving remains attributable');
attributed.dispose();
console.log('PASS AI panic preserves offender attribution and cannot redirect retaliation at innocent player');

const driving = createPedestrians(new THREE.Scene(), fixture, heightAt);
const driveOrigin = fixture.spawn;
// Ordinary 50 km/h road traffic beside the pavement may alarm but is not a crime.
for (let i = 0; i < 20; i++) driving.update({ x: 0, z: 0, speed: 50 / 3.6, yaw: -Math.PI / 2 }, 0.1);
assert.deepEqual(driving.drainEvents(), []);
driving.resetPopulation(driveOrigin);
const close = driving.snapshot()[0];
const threat = { x: close.x, z: close.z + 3, speed: 20, yaw: 0 };
for (let i = 0; i < 4; i++) driving.update(threat, 0.1);
assert(!driving.drainEvents().some(e => e.witnessId === close.id), 'brief close approach gets time before a report');
for (let i = 0; i < 20; i++) driving.update(threat, 0);
assert.deepEqual(driving.drainEvents(), [], 'pause cannot finish exposure');
for (let i = 0; i < 3; i++) driving.update(threat, 0.1);
assert(driving.drainEvents().some(e => e.witnessId === close.id && e.kind === 'reckless'), 'sustained close approach is reported');
for (let i = 0; i < 15; i++) driving.update(threat, 0.1);
assert(!driving.drainEvents().some(e => e.witnessId === close.id), 'driving report cooldown prevents repeated escalation');
driving.resetPopulation(driveOrigin);
for (let i = 0; i < 10; i++) driving.update(threat, 0.1, [], () => false);
assert.deepEqual(driving.drainEvents(), [], 'walls block driving witnesses');
driving.resetPopulation(driveOrigin);
driving.update({ x: close.x, z: close.z, speed: 8 }, 0.1);
assert(driving.drainEvents().some(e => e.witnessId === close.id && e.kind === 'vehicle assault'), 'actual moving vehicle contact reports immediately');
driving.resetPopulation(driveOrigin);
driving.update({ x: close.x, z: close.z + 2, speed: 28 }, 0.1);
assert(driving.drainEvents().some(e => e.witnessId === close.id && e.kind === 'reckless'), 'extreme close pass reports immediately');
driving.alert({ x: close.x, z: close.z, kind: 'gunshot' });
assert(driving.drainEvents().some(e => e.kind === 'gunshot'), 'driving cooldown never suppresses gunfire witnesses');
driving.dispose();
console.log('PASS forgiving road traffic, bounded close-threat exposure, contact/extreme-pass reporting, LOS and paused cooldowns');

const contacts = createPedestrians(new THREE.Scene(), fixture, heightAt);
const contactTarget = contacts.snapshot()[0];
const walker = Object.freeze({ x: contactTarget.x, z: contactTarget.z + 3 });
const swept = contacts.clipMovement(walker, 0, -6, 0.35);
assert(swept.blocked, 'a long step cannot tunnel through an adult');
assert(swept.dz > -3 && swept.dz < 0, 'sweep stops before the nearest disc');
assert(Math.hypot(walker.x + swept.dx - contactTarget.x, walker.z + swept.dz - contactTarget.z) >= 0.67,
  'clipped endpoint retains the combined body clearance');
assert(contacts.stats.collisionCandidates < 20, 'short movement queries only a local grid neighbourhood');
assert(contacts.snapshot()[0].yieldTimer > 0, 'body contact requests a short yield');
const yieldingPaused = contacts.snapshot();
contacts.update(walker, 0);
assert.deepEqual(contacts.snapshot(), yieldingPaused, 'pause freezes a requested yield');
for (let i = 0; i < 15; i++) contacts.update(walker, 0.1);
assert(Math.hypot(contacts.snapshot()[0].x - contactTarget.x, contacts.snapshot()[0].z - contactTarget.z) > 1.4,
  'calm adults walk aside instead of remaining stopped against the player');
assert.deepEqual(contacts.drainEvents(), [], 'ordinary walking contact never reports an offence');
contacts.resetPopulation(origin);
const slideTarget = contacts.snapshot()[0];
const slider = { x: slideTarget.x - 2, z: slideTarget.z + 0.4 };
const sliding = contacts.clipMovement(slider, 4, 0, 0.35);
assert(sliding.blocked && Math.abs(sliding.dz) > 0.1, 'oblique contact slides around the disc');
assert(Math.hypot(slider.x + sliding.dx - slideTarget.x, slider.z + sliding.dz - slideTarget.z) >= 0.67,
  'sliding endpoint remains outside the body');
const overlapping = { x: slideTarget.x + 0.2, z: slideTarget.z };
assert(Math.abs(contacts.clipMovement(overlapping, 0.2, 0, 0.35).dx - 0.2) < 1e-8, 'existing overlaps can always separate');
contacts.clipMovement({ x: 10000, z: 10000 }, 1, 1, 0.35);
assert.equal(contacts.stats.collisionCandidates, 0, 'distant movement performs zero person predicates');
contacts.dispose();
assert.deepEqual(contacts.clipMovement(walker, 1, 0), { dx: 0, dz: 0, blocked: false });
console.log('PASS swept adult contacts, tangent sliding, overlap escape, temporary yielding, walking attribution and local broad phase');

const expansionSource = await readFile(new URL('../Games/Capital Drive/map-expansion.js', import.meta.url), 'utf8');
const { applyMapExpansion } = await import(`data:text/javascript;base64,${Buffer.from(expansionSource).toString('base64')}`);
const north = JSON.parse(await readFile(new URL('../Games/Capital Drive/data/canberra-north.json', import.meta.url), 'utf8'));
const sourceBytes = JSON.stringify({ map, north });
const expanded = applyMapExpansion(map, north);
const civicAnchor = expanded.landmarks.find(p => p.id === 'canberra-centre');
const civicScene = new THREE.Scene();
const busy = createPedestrians(civicScene, expanded, heightAt);
busy.resetPopulation({ ...civicAnchor, yaw: 0 });
assert.equal(busy.stats.count, 64, 'Civic increases the bounded adult pool');
assert(busy.snapshot().filter(p=>p.crew==='Laneway Crew').length>=2,'the actual Civic overlay supports a local crew');
assert(busy.stats.visible >= 35, 'Civic has a substantially busier immediate pavement population');
assert(busy.stats.drawCalls <= 10 && busy.stats.detailed <= 20 && busy.stats.triangles < 100000,
  'Civic retains the same instanced draw and detail caps');
const expandedRoads = new Map(expanded.roads.map(r => [r.id, r]));
assert(busy.snapshot().some(p => expandedRoads.get(p.roadId).type === 'living_street'), 'Bunda shared-street edges support walkers');
for (const p of busy.snapshot()) {
  const r = expandedRoads.get(p.roadId);
  assert(Math.min(...r.points.slice(1).map((b, i) => distanceToSegment(p, r.points[i], b))) >= r.width / 2 + 0.5,
    'even shared-street pedestrians occupy safe edges outside the asphalt');
  assert(!expanded.buildings.some(b => insideOutline(p, b.points)), 'busy Civic avoids all retained source building outlines');
}
const contactCapacity=[];
assert.equal(busy.writeContacts(contactCapacity).length,64,'contact output includes the bounded Civic pool');
const civicPopulation = busy.snapshot();
busy.resetPopulation(civicAnchor);
assert.equal(new Set(busy.snapshot().map(p => p.id)).size, 64, 'Civic keeps stable unique IDs');
busy.resetPopulation(map.spawn);
assert.equal(busy.stats.count, 36, 'suburbs return to the quieter population without new batches');
assert.equal(busy.writeContacts(contactCapacity).length,36,'suburban reset truncates stale Civic contacts');
assert.equal(civicScene.children[0].children.length, 10);
for (let i = 0; i < 11; i++) busy.update(civicAnchor, 0.1);
assert.equal(busy.stats.count, 64, 'normal travel activates the Civic population without a teleport');
assert.equal(new Set(busy.snapshot().map(p => p.id)).size, 64, 'adaptive activation never duplicates an ID');
assert(busy.snapshot().filter(p => p.id >= 36).every(p => Math.hypot(p.x - civicAnchor.x, p.z - civicAnchor.z) > 180),
  'extra adults enter beyond the visible radius during normal travel');
busy.resetPopulation(civicAnchor);
assert.deepEqual(busy.snapshot(), civicPopulation, 'Civic arrivals remain deterministic');
assert.equal(JSON.stringify({ map, north }), sourceBytes, 'population does not rewrite the geographic sources');
busy.dispose();
console.log('PASS Civic64/suburban36 adaptation, source Bunda edges, stable IDs, offscreen activation and ten draw calls');

{
// Read the actual instance transforms: presentation must ease while physical
// positions, target headings and stopped flags remain immediately authoritative.
const motionScene = new THREE.Scene();
const motion = createPedestrians(motionScene, fixture, () => 0);
const motionPlayer = { x: 0, z: -30, speed: 0 };
const torsoInstances = motionScene.children[0].children.find(m => m.name === 'Pedestrian torso');
const legInstances = motionScene.children[0].children.find(m => m.name === 'Pedestrian legs');
const motionMatrix = new THREE.Matrix4(), motionPosition = new THREE.Vector3();
const motionScale = new THREE.Vector3(), torsoQuaternion = new THREE.Quaternion(), legQuaternion = new THREE.Quaternion();
function renderedMotion(person) {
  let index = -1;
  for (let i = 0; i < torsoInstances.count; i++) {
    torsoInstances.getMatrixAt(i, motionMatrix);
    motionPosition.setFromMatrixPosition(motionMatrix);
    if (Math.hypot(motionPosition.x - person.x, motionPosition.z - person.z) < 0.001) { index = i; break; }
  }
  assert(index >= 0, 'tracked adult remains visible at the authoritative contact');
  torsoInstances.getMatrixAt(index, motionMatrix);
  motionMatrix.decompose(motionPosition, torsoQuaternion, motionScale);
  const yaw = Math.atan2(motionMatrix.elements[8], motionMatrix.elements[10]);
  legInstances.getMatrixAt(index * 2, motionMatrix);
  motionMatrix.decompose(motionPosition, legQuaternion, motionScale);
  legQuaternion.premultiply(torsoQuaternion.clone().invert());
  return { yaw, stride: Math.abs(2 * Math.atan2(legQuaternion.x, legQuaternion.w)) };
}
const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
motion.update(motionPlayer, 1 / 60);
const walker = motion.snapshot().find(p => !p.stopped && Math.abs(Math.sin(p.phase)) > 0.6 && Math.hypot(p.x, p.z + 30) < 150);
assert(walker);
const walkingPose = renderedMotion(walker);
motion.setCrime({ type: 'mugging', targetId: `ped:${walker.id}`, phase: 'intimidation' });
motion.update(motionPlayer, 1 / 60);
let stoppedWalker = motion.snapshot().find(p => p.id === walker.id);
assert(stoppedWalker.stopped);
assert.equal(stoppedWalker.x, walker.x, 'stop contact applies on the first update');
const stoppingPose = renderedMotion(stoppedWalker);
assert(stoppingPose.stride > 0 && stoppingPose.stride < walkingPose.stride, 'stopping eases the rendered legs toward rest');
for (let i = 0; i < 60; i++) motion.update(motionPlayer, 1 / 60);
stoppedWalker = motion.snapshot().find(p => p.id === walker.id);
assert(renderedMotion(stoppedWalker).stride < 0.0001, 'stopped legs settle into rest');
const pausedMotion = Array.from(legInstances.instanceMatrix.array);
motion.update(motionPlayer, 0);
assert.deepEqual(Array.from(legInstances.instanceMatrix.array), pausedMotion, 'pause freezes the visual blend');
motion.setCrime(null);
motion.update(motionPlayer, 1 / 60);
const startingWalker = motion.snapshot().find(p => p.id === walker.id);
assert(!startingWalker.stopped && startingWalker.x !== stoppedWalker.x, 'movement restarts immediately');
assert(renderedMotion(startingWalker).stride < Math.abs(Math.sin(startingWalker.phase)) * 0.5,
  'restarting eases gait amplitude instead of snapping to a full stride');
let previousMotion = motion.snapshot(), foundTurn = false;
for (let frame = 0; frame < 1200 && !foundTurn; frame++) {
  motion.update(motionPlayer, 0.1);
  const current = motion.snapshot();
  for (const p of current) {
    const before = previousMotion.find(q => q.id === p.id);
    if (p.routine === 'walk' && angleGap(p.yaw, before.yaw) > 2 && Math.hypot(p.x, p.z + 30) < 150) {
      const pose = renderedMotion(p);
      assert(angleGap(pose.yaw, p.yaw) > 0.2, 'authoritative sidewalk reversal keeps a visibly intermediate heading');
      assert(angleGap(pose.yaw, p.yaw) < 2, 'rendered adult turns toward the new heading');
      foundTurn = true; break;
    }
  }
  previousMotion = current;
}
assert(foundTurn, 'fixture exercised a real sidewalk reversal');
motion.resetPopulation(fixture.spawn);
for (const p of motion.snapshot().filter(p => Math.hypot(p.x, p.z) < 150)) {
  assert(angleGap(renderedMotion(p).yaw, p.yaw) < 0.00001, 'population resets do not retain a previous visual heading');
}
motion.dispose(); motion.dispose();
console.log('PASS instanced pedestrian gait start/stop easing, immediate contacts, pause, sidewalk turns and reset');
}

const panic = createPedestrians(new THREE.Scene(), fixture, heightAt);
panic.resetPopulation(origin);
const D = { x: 0, z: 0 };
const affected = panic.snapshot().map(p => ({ id: p.id, distance: Math.hypot(p.x - D.x, p.z - D.z) })).filter(p => p.distance <= 80);
assert(affected.length >= 8, 'the fixture samples fleeing adults across a spread of distances');
assert(panic.alert({ x: D.x, z: D.z, radius: 80, kind: 'gunshot' }) >= affected.length, 'the danger alert reaches the whole sampled radius');
const firstReaction = new Map();
const positives = [], negatives = [];
let previous = panic.snapshot();
for (let frame = 0; frame < 90; frame++) {
  panic.update({ x: 0, z: -100, speed: 0 }, 1 / 30);
  const current = panic.snapshot();
  for (const p of current) {
    const before = previous.find(q => q.id === p.id);
    if (!before) continue;
    if (!firstReaction.has(p.id) && p.reaction !== 'calm') firstReaction.set(p.id, frame);
    const dx = p.x - before.x, dz = p.z - before.z;
    if (p.reaction === 'flee' && Math.hypot(dx, dz) > 0.01 && Math.hypot(before.x - D.x, before.z - D.z) > 0.5) {
      const radial = dx * (before.x - D.x) + dz * (before.z - D.z);
      (radial > 0 ? positives : negatives).push(radial);
    }
  }
  previous = current;
}
assert(positives.length >= 60, 'fleeing sampled enough movement to judge the scatter direction');
assert(positives.length / (positives.length + negatives.length) >= 0.7,
  'fleeing adults scatter away from the danger point instead of along their old walking line');
const alerted = affected.filter(sample => firstReaction.has(sample.id));
assert(alerted.length >= 8, 'every sampled adult eventually reacts');
for (const a of alerted) for (const b of alerted) {
  if (a === b || a.distance + 3 >= b.distance) continue;
  assert(firstReaction.get(a.id) <= firstReaction.get(b.id), 'reaction delay never grows with distance from the danger point');
}
panic.dispose();
console.log('PASS panic spread: ' + alerted.length + ' alerted adults, delay shrinks with proximity, ' + positives.length + '/' + (positives.length + negatives.length) + ' scatter samples move away from the danger');

// Use the rendered population's path count. Both sidewalks span the whole
// short road, so a missing or extra path identifies an actual clearance change.
function checkSidewalks(roadZ, footprint, isWater, expectedSides, message) {
  const road = { id: 'probe', name: 'Probe Street', type: 'residential', width: 8,
    points: [[-12, roadZ], [12, roadZ]] };
  const map = { bounds, roads: [road], spawn: { x: 0, z: roadZ, yaw: 0 },
    buildings: isWater ? [] : [{ points: footprint }],
    areas: isWater ? [{ type: 'water', points: footprint }] : [] };
  const people = createPedestrians(new THREE.Scene(), map, () => 0);
  const occupiedSides = new Set(people.snapshot().map(person => Math.sign(person.z - roadZ)));
  assert.equal(people.stats.paths, expectedSides.length, message);
  assert.deepEqual([...occupiedSides].sort(), expectedSides, message);
  people.dispose();
}

function subdivideRing(corners) {
  const points = [];
  for (let i = 0; i < corners.length; i++) {
    const start = corners[i], end = corners[(i + 1) % corners.length];
    for (let j = 0; j < 16; j++) {
      points.push([start[0] + (end[0] - start[0]) * j / 16, start[1] + (end[1] - start[1]) * j / 16]);
    }
  }
  return points;
}

for (const sign of [-1, 1]) {
  // The only close sample is the 0.45 m outer edge of the sidewalk. It
  // lies on the opposite side of a 32 m row boundary from the shoreline.
  const shore = sign * 31.9;
  const lake = subdivideRing([[-48, 0], [48, 0], [48, shore], [-48, shore]]);
  const outerOffset = 4 + 1.2 + 0.45;
  const roadAtGap = gap => shore + sign * (outerOffset + gap);
  checkSidewalks(roadAtGap(0.29), lake, true, [sign], 'shoreline rejects the nearby outer sidewalk edge across a row boundary');
  checkSidewalks(roadAtGap(0.31), lake, true, [-1, 1], 'shoreline leaves both sidewalks open beyond the clearance');
}

// The lower sidewalk crosses the building. The upper one stays inside
// the open courtyard cutout, which lies inside the bounding box.
const courtyard = [[-48,-12],[48,-12],[48,20],[16,20],[16,0],[-16,0],[-16,20],[-48,20]];
for (const ring of [courtyard, subdivideRing(courtyard)]) {
  checkSidewalks(0, ring, false, [1], 'concave building keeps its courtyard sidewalk open');
  checkSidewalks(0, ring.slice().reverse(), false, [1], 'reversing the footprint preserves the courtyard');
}
console.log('PASS shoreline clearance across positive and negative grid rows and compact/segmented concave courtyards');

// Bold civilians retaliate: one in six adults, chosen deterministically from
// the stable id, witnesses a player punch-up and shoves back at 2 HP through
// the same retaliation event the crew backup path already uses.
const brawl = createPedestrians(new THREE.Scene(), fixture, heightAt);
brawl.resetPopulation(origin);
const crowd = brawl.snapshot();
assert(crowd.every(p => p.bold === (p.id % 6 === 0)), 'bravery is deterministic from the stable ped id');
assert.equal(crowd.filter(p => p.bold).length, 6, 'roughly one in six of the 36 adults is bold');
const boldOne = crowd.find(p => p.bold && p.health > 0);
brawl.drainEvents();
brawl.alert({ x: boldOne.x, z: boldOne.z, radius: 3, kind: 'melee', offenderId: 'player' });
const turned = brawl.snapshot().find(p => p.id === boldOne.id);
assert.equal(turned.retaliate, true, 'a bold witness of a player punch-up enters the retaliate state at once');
assert.equal(turned.reaction, 'angry');
assert(brawl.snapshot().filter(p => !p.bold).every(p => !p.retaliate), 'non-bold adults never retaliate');
const playerPose = { x: boldOne.x + 6, z: boldOne.z, speed: 0 };
brawl.update(playerPose, 1 / 30);
assert.equal(brawl.stats.retaliatorCount, brawl.snapshot().filter(p => p.retaliate).length, 'retaliatorCount matches the pool');
// The retaliator closes on a standing player and lands periodic 2 HP shoves.
for (let i = 0; i < 240; i++) { brawl.update(playerPose, 1 / 30); brawl.drainEvents(); }
const closed = brawl.snapshot().find(p => p.id === boldOne.id);
assert(Math.hypot(closed.x - playerPose.x, closed.z - playerPose.z) <= 2.2, 'the bold retaliator closes to melee range');
const shoveFrames = [];
for (let i = 0; i < 300; i++) {
  brawl.update(playerPose, 1 / 30);
  if (brawl.drainEvents().some(e => e.type === 'retaliation' && e.personId === boldOne.id)) shoveFrames.push(i);
}
assert(shoveFrames.length >= 3, 'shove pulses repeat while the retaliator stays in range');
for (let i = 1; i < shoveFrames.length; i++) assert(shoveFrames[i] - shoveFrames[i - 1] >= 55, 'shoves land roughly every two seconds');
// Re-running the approach collects the same melee-channel events with 2 HP damage.
brawl.drainEvents();
const freshEvents = [];
for (let i = 0; i < 90; i++) {
  brawl.update(playerPose, 1 / 30);
  freshEvents.push(...brawl.drainEvents().filter(e => e.type === 'retaliation' && e.personId === boldOne.id));
}
assert(freshEvents.length >= 1 && freshEvents.every(e => e.targetId === 'player' && e.kind === 'melee' && e.damage === 2),
  'shoves route through the existing melee retaliation channel at 2 HP');
// A struck bold adult flees instead of retaliating.
brawl.strike({ x: closed.x, z: closed.z, range: 2, damage: 20, kind: 'melee', offenderId: 'player' });
const hurt = brawl.snapshot().find(p => p.id === boldOne.id);
assert.equal(hurt.health, 80);
assert.equal(hurt.retaliate, false, 'a struck bold adult drops the retaliate state');
brawl.update(playerPose, 1 / 30);
const fled = brawl.snapshot().find(p => p.id === boldOne.id);
assert(!fled.retaliate && fled.reaction !== 'angry', 'the struck retaliator flees or reels, never keeps attacking');
// Heavy police heat owns the endgame: no bold retaliation at wanted 3+.
brawl.resetPopulation(origin);
brawl.update({ x: 0, z: -30, speed: 0 }, 1 / 30, [], null, 3);
const boldTwo = brawl.snapshot().find(p => p.bold && p.health > 0);
brawl.alert({ x: boldTwo.x, z: boldTwo.z, radius: 3, kind: 'melee', offenderId: 'player' });
assert.equal(brawl.snapshot().find(p => p.id === boldTwo.id).retaliate, false, 'no bold retaliation while the player is wanted at three stars');
// An active retaliator stands down and flees when the wanted level climbs to 3.
brawl.update({ x: 0, z: -30, speed: 0 }, 1 / 30, [], null, 0);
brawl.alert({ x: boldTwo.x, z: boldTwo.z, radius: 3, kind: 'melee', offenderId: 'player' });
assert.equal(brawl.snapshot().find(p => p.id === boldTwo.id).retaliate, true, 'the same bold adult retaliates once heat clears');
brawl.update({ x: boldTwo.x, z: boldTwo.z, speed: 0 }, 1 / 30, [], null, 3);
const stoodDown = brawl.snapshot().find(p => p.id === boldTwo.id);
assert.equal(stoodDown.retaliate, false, 'three stars make the retaliator stand down');
assert(['flee', 'panic', 'stunned'].includes(stoodDown.reaction), 'the stand-down flees the player');
// reset clears retaliation state everywhere.
brawl.resetPopulation(origin);
assert(brawl.snapshot().every(p => !p.retaliate), 'resetPopulation clears every retaliate flag');
brawl.update({ x: 0, z: -30, speed: 0 }, 1 / 30);
assert.equal(brawl.stats.retaliatorCount, 0, 'retaliatorCount resets with the population');
brawl.dispose(); brawl.dispose();
console.log('PASS bold civilian retaliation: deterministic 1-in-6 bravery, melee-channel 2 HP shoves on a ~2s pulse, flee when struck, no retaliation at wanted 3+, reset clears');
