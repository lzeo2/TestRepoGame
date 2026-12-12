import assert from 'node:assert/strict';
import * as THREE from '../assets/car-arcade/vendor/three.module.js';
import {createInteriors} from '../Games/Capital Drive/interiors.js';
import {createInteriorView} from '../Games/Capital Drive/interior-view.js';
import {loadCapitalMap} from './capital-map-fixture.mjs';

// Builds the real lookout plan and the real room view in a headless scene, so a
// broken glazing/panorama path fails here instead of at the tower.
const map = await loadCapitalMap();
const tower = map.landmarks.find(place => place.id === 'black-mountain-tower');
const yaw = 0.42;
const interiors = createInteriors(map, { heightAt: () => 0, lookouts: [{
  id: 'interior-black-mountain-lookout', name: 'Black Mountain Tower lookout',
  x: tower.x, z: tower.z, yaw, deckHeight: 78,
}] });
const actor = { x: tower.x - Math.sin(yaw) * 1.2, z: tower.z - Math.cos(yaw) * 1.2, y: 0, yaw: 0 };
const plan = interiors.enter(interiors.findEntry(actor), actor);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xccc3ad);
const view = createInteriorView(scene);
assert.equal(view.load(plan), true);
const names = scene.children.flatMap(child => child.children.map(grand => grand.name)).filter(Boolean);
assert.ok(names.includes('Lookout glazing'), 'glazing meshes present');
assert.ok(names.includes('Canberra skyline') || names.includes('Mapped Canberra skyline'), 'skyline instanced mesh present');
assert.ok(names.includes('Canberra sky'), 'sky dome present');
assert.ok(names.includes('Lake Burley Griffin'), 'lake present');
const glass = scene.children.flatMap(child => child.children).filter(mesh => mesh.name === 'Lookout glazing');
assert.ok(glass.every(mesh => mesh.material.transparent && mesh.material.opacity < .5), 'panes are transparent');
assert.ok(view.stats.draws >= 8, `lookout draws ${view.stats.draws}`);
assert.ok(view.stats.triangles < 40000, `lookout triangles ${Math.round(view.stats.triangles)}`);
assert.notEqual(scene.background.getHex(), 0xccc3ad, 'sky background applied');
view.clear();
assert.equal(scene.background.getHex(), 0xccc3ad, 'background restored');
assert.equal(view.stats.draws, 0, 'extras disposed');
view.dispose();
console.log(`lookout view ok: draws ${view.stats.draws}, glazing ${glass.length}`);
