import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const moduleURL = source => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;

// Part A: era records, district mixes and determinism (pure module).
const { suburbCharacter, buildingEra } = await import(new URL('../Games/Capital Drive/suburb-character.js', import.meta.url));
const profileAt = id => suburbCharacter({ landmarks: [{ id, x: 0, z: 0 }] }, 0, 0, {});
const DISTRICTS = ['redhill', 'griffith', 'narrabundah', 'kingston', 'barton', 'residential'];
const EXPECTED_MIXES = {
  redhill: ['tile-federation', 'melbourne-regional'],
  griffith: ['tile-federation', 'postwar-veneer', 'international-modernist'],
  narrabundah: ['postwar-veneer', 'melbourne-regional', 'international-modernist'],
  kingston: ['tile-federation', 'international-modernist'],
  barton: ['tile-federation', 'international-modernist', 'melbourne-regional'],
  residential: ['postwar-veneer', 'melbourne-regional', 'tile-federation', 'weatherboard'],
};
const FENCE_STYLES = new Set(['low-brick', 'cyclone', 'chain', 'mesh']);
const WINDOW_STYLES = new Set(['sash-pairs', 'aluminum-pairs', 'two-pane', 'mullion', 'glazing-band']);
for (const id of DISTRICTS) {
  const profile = profileAt(id);
  assert.equal(profile.id, id);
  const eras = new Set();
  for (let i = 0; i < 24; i++) {
    const era = buildingEra(profile, `building-${i}`);
    assert(EXPECTED_MIXES[id].includes(era.era), `${id} only yields documented mix eras, got ${era.era}`);
    assert.equal(era, buildingEra(profile, `building-${i}`), 'era selection is deterministic per building id');
    assert.ok(era.roofPitch >= 0 && era.roofPitch <= 1.2, 'roof pitch stays inside the existing pitched-roof factor range');
    assert.ok(era.eaves >= 0.05 && era.eaves <= 0.6, 'eave overhang stays inside the existing eave strip range');
    assert.ok(era.chimney.count <= 1, 'at most one chimney box per house');
    if (era.chimney.count) assert.ok(era.roofPitch > 0, 'chimneys only spawn on pitched-roof eras');
    assert(FENCE_STYLES.has(era.fenceStyle), `valid fence style ${era.fenceStyle}`);
    assert(WINDOW_STYLES.has(era.windowStyle), `valid window style ${era.windowStyle}`);
    assert.ok(era.paneCount >= 2 && era.paneCount <= 6, 'pane count inside the researched 2-6 range');
    if (['tile-federation', 'postwar-veneer', 'melbourne-regional'].includes(era.era)) assert.equal(era.driveway, 'concrete', 'subdued driveway only on the three documented driveway eras');
    else assert.equal(era.driveway, 'none', 'weatherboard and modernist fronts keep shared or no driveway');
    eras.add(era.era);
  }
  assert.ok(eras.size > 1, `${id} is a documented era mix, not one era per district (saw ${eras.size})`);
}
assert.equal(buildingEra(profileAt('redhill'), 'fed'), buildingEra(profileAt('redhill'), 'fed'), 'same building keeps its era across calls');
console.log('PASS era records: documented district mixes, deterministic picks, bounded fields');

// Era-forced building ids for the rendering suites below.
const findId = (district, eraName) => {
  const profile = profileAt(district);
  for (let i = 0; i < 500; i++) if (buildingEra(profile, `era-probe-${district}-${i}`).era === eraName) return `era-probe-${district}-${i}`;
  throw new Error(`no id found for ${eraName} in ${district}`);
};
const FEDERATION_ID = findId('redhill', 'tile-federation');
const MODERNIST_ID = findId('narrabundah', 'international-modernist');
const POSTWAR_ID = findId('narrabundah', 'postwar-veneer');
const WEATHERBOARD_ID = findId('residential', 'weatherboard');
assert([FEDERATION_ID, MODERNIST_ID, POSTWAR_ID, WEATHERBOARD_ID].every(id => typeof id === 'string'));

// Part B: world-view era rules (chimneys, roof form, LOD gate).
const threeURL = moduleURL(await readFile(new URL('../assets/car-arcade/vendor/three.module.js', import.meta.url), 'utf8'));
const THREE = await import(threeURL);
const source = await readFile(new URL('../Games/Capital Drive/world-view.js', import.meta.url), 'utf8');
const districtsURL = moduleURL(await readFile(new URL('../Games/Capital Drive/districts.js', import.meta.url), 'utf8'));
const characterURL = moduleURL(await readFile(new URL('../Games/Capital Drive/suburb-character.js', import.meta.url), 'utf8'));
const roadsURL = moduleURL(await readFile(new URL('../Games/Capital Drive/road-network.js', import.meta.url), 'utf8'));
const loadWorld = async text => import(moduleURL(text
  .replace('../../assets/car-arcade/vendor/three.module.js', threeURL)
  .replace('./covered-passage.js', moduleURL(await readFile(new URL('../Games/Capital Drive/covered-passage.js', import.meta.url), 'utf8')))
  .replace('./road-network.js', roadsURL)
  .replace('./districts.js', districtsURL)
  .replace('./suburb-character.js', characterURL)
  .replace('./national-architecture.js', moduleURL((await readFile(new URL('../Games/Capital Drive/national-architecture.js', import.meta.url), 'utf8')).replace('../../assets/car-arcade/vendor/three.module.js', threeURL)))
  .replace('./regional-architecture.js', moduleURL(await readFile(new URL('../Games/Capital Drive/regional-architecture.js', import.meta.url), 'utf8')))
  .replace('./disused-bridge.js', new URL('../Games/Capital Drive/disused-bridge.js', import.meta.url).href)
  .replace('./exterior-materials.js', moduleURL(await readFile(new URL('../Games/Capital Drive/exterior-materials.js', import.meta.url), 'utf8')))
  .replace('./foliage-placement.js', new URL('../Games/Capital Drive/foliage-placement.js', import.meta.url).href)
  .replace('./water-contact.js', new URL('../Games/Capital Drive/water-contact.js', import.meta.url).href)
  .replace('./terrain.js', moduleURL(await readFile(new URL('../Games/Capital Drive/terrain.js', import.meta.url), 'utf8')))));
const { createWorldView } = await loadWorld(source);
globalThis.document = { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, fillRect() {}, strokeRect() {}, fillText() {} }) }) };
const houseAt = (id, suburb) => ({ id, type: 'house', suburb, height: 4, points: [[20, 20], [60, 20], [60, 44], [20, 44]] });
const baseMap = house => ({ bounds: { minX: 0, maxX: 200, minZ: 0, maxZ: 200 }, terrain: { minX: 0, maxX: 200, minZ: 0, maxZ: 200, cols: 3, rows: 3, heights: [0, 0, 0, 0, 0, 0, 0, 0, 0] }, roads: [{ id: 'street', name: 'Test Street', width: 8, type: 'residential', points: [[0, 100], [200, 100]] }], buildings: [house], areas: [], landmarks: [], spawn: { x: 80, z: 100 } });
function roofHeights(scene) {
  // roofHeight(base) is 0.12 + 4 = 4.12; pitched federation rises above it.
  let flat = 0, ridges = [];
  scene.traverse(object => {
    if (!object.isMesh || !object.geometry.attributes.surfaceKind) return;
    const p = object.geometry.attributes.position.array, kinds = object.geometry.attributes.surfaceKind.array;
    for (let i = 0; i < p.length; i += 9) {
      if (kinds[i / 3] !== 2) continue;
      flat++;
      ridges.push(Math.max(p[i + 1], p[i + 4], p[i + 7]));
    }
  });
  return { flat, ridge: ridges.length ? Math.max(...ridges) : 0 };
}
const scene = new THREE.Scene();
const federation = createWorldView(scene, baseMap(houseAt(FEDERATION_ID, 'redhill')));
assert.equal(federation.stats.buildings, 1);
assert.equal(federation.stats.chimneys, 1, 'federation pitched house gets exactly one era chimney');
const fedRoof = roofHeights(scene);
assert.ok(fedRoof.flat > 0 && fedRoof.ridge > 4.9, `federation roof stays pitched (ridge ${fedRoof.ridge.toFixed(2)} > 4.12 slab top)`);
federation.dispose();
scene.clear();

const modernist = createWorldView(scene, baseMap(houseAt(MODERNIST_ID, 'narrabundah')));
assert.equal(modernist.stats.chimneys, 0, 'international-modernist houses never get chimneys');
const flatRoof = roofHeights(scene);
assert.ok(flatRoof.flat > 0 && flatRoof.ridge <= 4.13, `modernist roof stays flat (max ${flatRoof.ridge.toFixed(2)} at the 4.12 parapet line)`);
modernist.dispose();
scene.clear();

// lowGraphics emits zero chimney instances (same LOD gate the window frames use).
const lowScene = new THREE.Scene();
const low = createWorldView(lowScene, baseMap(houseAt(FEDERATION_ID, 'redhill')), { lowGraphics: true });
assert.equal(low.stats.chimneys, 0, 'lowGraphics path emits zero chimney instances');
low.dispose();

// Chimney triangle budget: one instanced box (12 triangles) per era house,
// bounded by the building count; every other detail reuses existing batches.
const many = [];
for (let i = 0; i < 12; i++) many.push({ ...houseAt(`mix-${i}`, 'redhill'), points: [[20 + (i % 4) * 40, 20 + Math.floor(i / 4) * 40], [56 + (i % 4) * 40, 20 + Math.floor(i / 4) * 40], [56 + (i % 4) * 40, 44 + Math.floor(i / 4) * 40], [20 + (i % 4) * 40, 44 + Math.floor(i / 4) * 40]] });
const mixMap = { ...baseMap(many[0]), buildings: many };
const mixView = createWorldView(scene, mixMap);
assert.ok(mixView.stats.chimneys <= mixView.stats.buildings, 'at most one 12-triangle chimney box per house');
assert.ok(mixView.stats.chimneys * 12 <= 24 * mixView.stats.buildings, 'era detail triangles stay within 24 per house');
mixView.dispose();
console.log('PASS world era rules: era chimneys, modernist flat roofs, lowGraphics gate, triangle budget');

// Part C: neighbourhood driveways and front-fence era rules.
const neighbourhoodSource = await readFile(new URL('../Games/Capital Drive/neighbourhood.js', import.meta.url), 'utf8');
const waterURL = moduleURL(await readFile(new URL('../Games/Capital Drive/water-contact.js', import.meta.url), 'utf8'));
const loadNeighbourhood = async text => import(moduleURL(text.replace('../../assets/car-arcade/vendor/three.module.js', threeURL).replace('./road-network.js', roadsURL).replace('./districts.js', districtsURL).replace('./suburb-character.js', characterURL).replace('./water-contact.js', waterURL)));
const { createNeighbourhoodDetails } = await loadNeighbourhood(neighbourhoodSource);
const frontHouse = (id, suburb) => ({ id, type: 'house', height: 4, suburb, points: [[-6, 20], [6, 20], [6, 32], [-6, 32], [-6, 20]] });
const frontMap = house => ({ roads: [{ id: '1', name: 'Test Street', type: 'residential', width: 8, points: [[-100, 0], [100, 0]] }], buildings: [house], areas: [], landmarks: [], spawn: { x: 0, z: 0 } });
const postwar = createNeighbourhoodDetails(new THREE.Scene(), frontMap(frontHouse(POSTWAR_ID, 'narrabundah')), () => 0);
assert.equal(postwar.stats.driveways, 1, 'postwar-veneer keeps its subdued driveway crossing');
assert.equal(postwar.stats.fences, 2, 'postwar front fences follow the cyclone/mesh era rule on both sides');
postwar.dispose();
const cottage = createNeighbourhoodDetails(new THREE.Scene(), frontMap(frontHouse(WEATHERBOARD_ID, '')), () => 0);
assert.equal(cottage.stats.driveways, 0, 'weatherboard cottages keep no driveway slab');
assert.equal(cottage.stats.fences, 0, 'weatherboard fronts keep the simple chain/hedge rule, no masonry fence');
assert.equal(cottage.stats.hedges, 2);
cottage.dispose();
const openFront = createNeighbourhoodDetails(new THREE.Scene(), frontMap(frontHouse(MODERNIST_ID, 'narrabundah')), () => 0);
assert.equal(openFront.stats.driveways, 0, 'modernist shared fronts emit no individual driveway');
assert.equal(openFront.stats.fences + openFront.stats.hedges, 0, 'international-modernist fronts stay open');
openFront.dispose();
const lowDetail = createNeighbourhoodDetails(new THREE.Scene(), frontMap(frontHouse(POSTWAR_ID, 'narrabundah')), () => 0, { lowGraphics: true });
assert.equal(lowDetail.stats.driveways, 0, 'lowGraphics emits zero driveway slabs');
lowDetail.dispose();
console.log('PASS neighbourhood era rules: era driveways, fence styles, open modernist fronts, lowGraphics gate');
console.log('PASS capital architecture templates');
