import assert from 'node:assert/strict';
import { ROAD_TEXTURE_SIZE, SURFACE_TEXTURE_SIZE, ATLAS_INSET, ATLAS_SPAN, createRoadPixels, createSurfacePixels } from '../Games/Capital Drive/exterior-materials.js';
const road = createRoadPixels(), atlas = createSurfacePixels();
assert.equal(ROAD_TEXTURE_SIZE, 64); assert.equal(SURFACE_TEXTURE_SIZE, 1024);
assert.equal(road.byteLength + atlas.byteLength, (64 ** 2 + 1024 ** 2) * 4, 'existing texture storage budget retained');
assert.deepEqual(createRoadPixels(), road); assert.deepEqual(createSurfacePixels(), atlas);
assert.equal(ATLAS_INSET * SURFACE_TEXTURE_SIZE, 8); assert.equal(ATLAS_SPAN * SURFACE_TEXTURE_SIZE, 240);
for (const pixels of [road, atlas]) for (let i = 3; i < pixels.length; i += 4) assert.equal(pixels[i], 255);
const at = (x, y) => Array.from(atlas.slice((y * SURFACE_TEXTURE_SIZE + x) * 4, (y * SURFACE_TEXTURE_SIZE + x) * 4 + 4));
// Kinds 0-6 live in a 4x4 slot grid; each tile keeps the wrapped 8px gutters.
for (let kind = 0; kind <= 6; kind++) {
  const tx = (kind % 4) * 256, ty = Math.floor(kind / 4) * 256;
  for (let i = 0; i < 256; i++) for (let g = 0; g < 8; g++) {
    assert.deepEqual(at(tx + g, ty + i), at(tx + 240 + g, ty + i), 'left gutter wraps same material');
    assert.deepEqual(at(tx + 248 + g, ty + i), at(tx + 8 + g, ty + i), 'right gutter wraps same material');
    assert.deepEqual(at(tx + i, ty + g), at(tx + i, ty + 240 + g), 'upper gutter wraps same material');
    assert.deepEqual(at(tx + i, ty + 248 + g), at(tx + i, ty + 8 + g), 'lower gutter wraps same material');
  }
}
const tones = new Set(); for (let i = 0; i < road.length; i += 4) tones.add(road[i]);
assert(tones.size > 20, 'baked asphalt retains fine aggregate variation');
assert(at(8, 8)[0] < at(30, 15)[0], 'brick mortar is darker than its face');
assert(at(512 + 8, 8)[0] < at(512 + 20, 15)[0], 'roof lap is darker than its tile face');
// Facade tiles: recessed window glass reads darker than its wall, carries a
// cool pane tint, a mullion, a protruding sill and spandrel band shading.
const facade = (kind, px, py) => at((kind % 4) * 256 + 8 + px, Math.floor(kind / 4) * 256 + 8 + py);
assert(facade(4, 50, 60)[0] < facade(4, 10, 9)[0] - 60, 'brick facade window glass is recessed dark');
assert(facade(4, 50, 60)[2] > facade(4, 50, 60)[0], 'residential panes keep a cool tint');
assert(facade(4, 60, 60)[0] > facade(4, 50, 60)[0] + 60, 'mullion bars read against the pane');
assert(facade(4, 60, 90)[0] > facade(4, 60, 95)[0], 'sills protrude above their own shadow');
assert(facade(6, 15, 60)[2] > facade(6, 15, 60)[0], 'commercial glazing keeps a cool tint');
assert(facade(6, 60, 18)[0] < facade(6, 60, 5)[0], 'spandrel recess shadow is darker than its band');
assert(facade(6, 0, 60)[0] > facade(6, 15, 60)[0] + 60, 'curtain-wall mullions read against the pane');
console.log('Capital exterior materials PASS: deterministic 64/1024 baked textures, opaque pixels, wrapped 8px atlas gutters, aggregate/mortar/roof detail, facade window/mullion/sill/spandrel detail');

const THREE = await import('../assets/car-arcade/vendor/three.module.js');
const { createWorldView } = await import('../Games/Capital Drive/world-view.js');
let canvases = 0;
globalThis.document = { createElement: () => {
  canvases++;
  return { getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, fillRect() {}, strokeRect() {}, fillText() {} }) };
} };
const scene = new THREE.Scene();
const map = {
  bounds: { minX: -100, minZ: -100, maxX: 100, maxZ: 100 },
  roads: [{ id: 'road', type: 'residential', width: 8, points: [[-80, 0], [80, 0]] }],
  buildings: [{ id: 'house', type: 'house', points: [[-8, 20], [8, 20], [8, 32], [-8, 32]], height: 5 }],
  areas: [], landmarks: [], spawn: { x: 0, z: 0 }
};
const view = createWorldView(scene, map, { lowGraphics: true });
let roadMaterial, pavementMaterial, pavementUVBytes = 0, atlasMaterial;
scene.traverse(mesh => {
  if (mesh.name === 'Canberra road') roadMaterial = mesh.material;
  if (mesh.name === 'Canberra pavement') {
    pavementMaterial = mesh.material;
    pavementUVBytes += mesh.geometry.attributes.uv.array.byteLength;
    const { position, uv } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      assert.equal(uv.getX(i), position.getX(i) / 2);
      assert.equal(uv.getY(i), position.getZ(i) / 2);
    }
  }
  if (mesh.name === 'Canberra surface') atlasMaterial = mesh.material;
});
assert(roadMaterial && pavementMaterial && pavementUVBytes > 0);
assert.equal(roadMaterial, pavementMaterial, 'concrete reuses the existing road material and texture');
assert(roadMaterial.isMeshLambertMaterial, 'matte streets retain inexpensive diffuse lighting');
assert.equal(roadMaterial.roughnessMap, undefined, 'matte streets have no second roughness lookup');
const shader = { vertexShader: '#include <begin_vertex>', fragmentShader: '#include <map_fragment>' };
atlasMaterial.onBeforeCompile(shader);
assert(shader.fragmentShader.includes('0.234375') && shader.fragmentShader.includes('0.0078125'));
assert.equal(canvases, 2, 'fixture allocates only the existing road and facade atlas canvases');
view.dispose();
console.log(`Capital exterior adapter PASS: shared road/concrete material, 2m world UVs, diffuse-only shading, dielectric glazing, inset atlas; fixture concrete UV storage ${pavementUVBytes} bytes`);

const detailedScene = new THREE.Scene(), detailedView = createWorldView(detailedScene, map);
// Baked facade windows replaced the house's geometric panes: the surface batch
// must carry the facade tile kinds with real window-bay UVs instead.
let facadeVertices = 0, facadeKinds = new Set();
detailedScene.traverse(mesh => {
  if (mesh.name !== 'Canberra surface') return;
  const kinds = mesh.geometry.attributes.surfaceKind.array, uv = mesh.geometry.attributes.uv.array;
  for (let i = 0; i < kinds.length; i++) {
    if (kinds[i] >= 4 && kinds[i] <= 6) { facadeVertices++; facadeKinds.add(kinds[i]); }
    if (kinds[i] >= 4) for (const value of [uv[i * 2], uv[i * 2 + 1]]) assert(Number.isFinite(value) && value >= 0, 'facade UVs stay finite and positive');
  }
});
assert(facadeVertices > 0 && facadeKinds.size >= 1, 'Standard fixture exercises the baked facade tiles');
assert(detailedView.stats.windows > 0 && detailedView.stats.texturedBuildings === 1, 'baked bays count as windows on the facade building');
const detailedWindows = detailedView.stats.windows;
detailedView.dispose();
const lowScene = new THREE.Scene(), lowView = createWorldView(lowScene, map, { lowGraphics: true });
assert(lowView.stats.windows === detailedWindows, 'baked facade windows are shared by Low and Standard');
lowView.dispose();
console.log('Capital facade PASS: baked facade tiles carry the window bays in both modes with finite UVs');
