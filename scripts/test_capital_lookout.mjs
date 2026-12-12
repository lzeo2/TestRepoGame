import assert from 'node:assert/strict';
import {createInteriors} from '../Games/Capital Drive/interiors.js';
import {loadCapitalMap} from './capital-map-fixture.mjs';

// The tower lookout is original geometry over mapped data: it must open from its
// own doorway, stay enclosed, and put the real city ring behind its glazing.
const map = await loadCapitalMap();
const tower = map.landmarks.find(place => place.id === 'black-mountain-tower');
assert.ok(tower, 'tower landmark present');
const yaw = 0.42;
const interiors = createInteriors(map, { heightAt: () => 0, lookouts: [{
  id: 'interior-black-mountain-lookout', name: 'Black Mountain Tower lookout',
  x: tower.x, z: tower.z, yaw, deckHeight: 78,
}] });
assert.equal(interiors.entries.length, 1, 'one lookout descriptor');
const actor = { x: tower.x - Math.sin(yaw) * 1.2, z: tower.z - Math.cos(yaw) * 1.2, y: 0, yaw: 0 };
const found = interiors.findEntry(actor);
assert.equal(found?.id, 'interior-black-mountain-lookout', 'door is reachable from outside');
const plan = interiors.enter(found, actor);
assert.ok(plan, 'plan builds');
assert.equal(plan.type, 'lookout');
assert.ok(plan.glass.length >= 8, 'glass drum panels');
assert.ok(plan.glass.every(pane => pane.height > 1.5), 'glazing is tall enough to see out');
assert.ok(plan.panorama.buildings.length > 100, `skyline has mapped buildings (${plan.panorama.buildings.length})`);
assert.ok(plan.panorama.water.length > 20, 'lake ring projected');
assert.ok(plan.panorama.buildings.every(item => Math.hypot(item.x, item.z) > 80), 'skyline sits outside the room');
assert.ok(plan.footprint.length === 8, 'octagonal deck footprint');
const spawn = { x: actor.x, z: actor.z, y: actor.y };
assert.equal(interiors.moveActor(spawn, 0, 0, .45).blocked, false, 'spawn is walkable');
assert.ok(plan.spawn && Number.isFinite(plan.spawn.x) && Number.isFinite(plan.spawn.z), 'spawn pose');
const extras = plan.glass.length + plan.cylinders.length + plan.panorama.buildings.length;
assert.ok(extras <= 720, `extras stay bounded (${extras})`);
console.log(`lookout ok: glass ${plan.glass.length}, skyline ${plan.panorama.buildings.length}, lake ${plan.panorama.water.length}`);
