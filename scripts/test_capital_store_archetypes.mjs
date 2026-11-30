import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read=async path=>readFile(new URL(path,import.meta.url),'utf8');
const url=source=>`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const threeURL=url(await read('../assets/car-arcade/vendor/three.module.js'));
const THREE=await import(threeURL);
const utilsURL=url((await read('../assets/car-arcade/vendor/BufferGeometryUtils.js')).replace("'./three.module.js'",JSON.stringify(threeURL)));
const storesURL=url(await read('../Games/Capital Drive/stores.js'));
const {MAPPED_STORES}=await import(storesURL);
const facadeURL=url((await read('../Games/Capital Drive/storefront-materials.js')).replace("'./three.module.js'",JSON.stringify(threeURL)));
const archetypesURL=url((await read('../Games/Capital Drive/store-archetypes.js')).replace("'../../assets/car-arcade/vendor/three.module.js'",JSON.stringify(threeURL)));
const {ARCHETYPES,storeArchetype,siteVariation}=await import(archetypesURL);
const source=await read('../Games/Capital Drive/storefronts-view.js');
const {createStorefrontsView}=await import(url(source
  .replace("'../../assets/car-arcade/vendor/three.module.js'",JSON.stringify(threeURL))
  .replace("'../../assets/car-arcade/vendor/BufferGeometryUtils.js'",JSON.stringify(utilsURL))
  .replace("'./storefront-materials.js'",JSON.stringify(facadeURL))
  .replace("'./store-archetypes.js'",JSON.stringify(archetypesURL))
  .replace("'./stores.js'",JSON.stringify(storesURL))));

// Every mapped store classifies to one frozen archetype or the generic fallback.
const EXPECTED={
  supermarket:['Super Expressive','Supper Express','Braddon Suppermarket','Coals','Coals Dickson'],
  'fast-food':['MacDawdles'],newsagency:['Newsweak'],sushi:['You Sushi'],
  boots:['Toe Boots'],wholefoods:['Scoot Wholefoods'],
};
const counts={generic:0};
for(const store of MAPPED_STORES) {
  const id=storeArchetype(store);
  assert(id===null||Object.hasOwn(ARCHETYPES,id),'classification resolves to a frozen archetype');
  counts[id||'generic']=(counts[id||'generic']||0)+1;
}
for(const [id,names] of Object.entries(EXPECTED)) {
  assert.deepEqual(MAPPED_STORES.filter(s=>storeArchetype(s)===id).map(s=>s.name).sort(),[...names].sort(),`${id} chain membership`);
  assert(Object.isFrozen(ARCHETYPES[id]),`${id} archetype is frozen`);
}
assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),MAPPED_STORES.length);
assert.equal(counts.supermarket,5);assert.equal(counts['fast-food'],1);assert.equal(counts.newsagency,1);
assert.equal(counts.sushi,1);assert.equal(counts.boots,1);assert.equal(counts.wholefoods,1);
assert.equal(counts.generic,19,'the rest keep the hand-rolled generic front');
const perArchetype=Object.entries(counts).map(([id,n])=>`${id}:${n}`).join(' ');
console.log(`Classification PASS (${perArchetype})`);

// Id-seeded variation stays within the stated jitter bands and repeats exactly.
for(const store of MAPPED_STORES) {
  const a=siteVariation(store),b=siteVariation(store);
  assert.deepEqual(a,b,`variation is deterministic for ${store.id}`);
  assert(Object.isFrozen(a));
  assert(Math.abs(a.widthScale-1)<=.1001 && Math.abs(a.heightScale-1)<=.1001,'footprint jitter within +-10%');
  assert(Math.abs(a.lightness)<=.04,'facade lightness shift within +-4%');
  assert(a.wear>=.04 && a.wear<.14,'base wear within the wear band');
}
assert(!MAPPED_STORES.every(s=>JSON.stringify(siteVariation(s))===JSON.stringify(siteVariation(MAPPED_STORES[0]))),'sites vary');

// One recipe per brand: identical topology and tint sequence for any two sites
// of the same chain, different nominal dims for different allocations.
const markets=MAPPED_STORES.filter(s=>storeArchetype(s)==='supermarket');
const [marketA,marketB]=markets;
const buildA=ARCHETYPES.supermarket.recipe(6.04),buildB=ARCHETYPES.supermarket.recipe(2.40);
assert.equal(buildA.parts.length,buildB.parts.length,'the big-box brand front is modelled once');
assert.deepEqual(buildA.parts.map(p=>p.tint),buildB.parts.map(p=>p.tint),'brand palette is shared');
assert.deepEqual(buildA.parts.map(p=>p.g.attributes.position.count),buildB.parts.map(p=>p.g.attributes.position.count),'identical geometry topology across sites');
assert.notDeepEqual(Array.from(buildA.parts[0].g.attributes.position.array),Array.from(buildB.parts[0].g.attributes.position.array),'footprint dims vary by allocation');
for(const geometry of [...buildA.parts,...buildB.parts].map(p=>p.g)) geometry.dispose();

const heightAt=(x,z)=>25+x*.002+z*.001;
function build() {const scene=new THREE.Scene();return {scene,view:createStorefrontsView(scene,heightAt)};}
const {scene,view}=build();
assert.equal(scene.children[0].children.length,2,'one solid batch and one text batch');
const [solidMesh,textMesh]=scene.children[0].children;
const tenancies=solidMesh.geometry.userData.tenancies;

// Two supermarket sites in the live batch: identical topology, measurable
// per-site variation in transform and facade hue.
const ia=MAPPED_STORES.indexOf(marketA),ib=MAPPED_STORES.indexOf(marketB);
const ta=tenancies[ia],tb=tenancies[ib];
assert.equal(ta.vertexCount,tb.vertexCount,'shared brand front has identical vertex counts');
assert.notDeepEqual(siteVariation(marketA),siteVariation(marketB),'the two sites carry different variation');
const colors=solidMesh.geometry.attributes.color,positions=solidMesh.geometry.attributes.position;
let hueDifference=0,transformDifference=0;
for(let k=0;k<ta.vertexCount;k++) {
  const va=ta.vertexStart+k,vb=tb.vertexStart+k;
  if(Math.abs(colors.getX(va)-colors.getX(vb))>1e-4||Math.abs(colors.getY(va)-colors.getY(vb))>1e-4||Math.abs(colors.getZ(va)-colors.getZ(vb))>1e-4)hueDifference++;
  if(Math.abs(positions.getY(va)-positions.getY(vb))>1e-4)transformDifference++;
}
assert(hueDifference>0,'per-site facade hue shift is measurable');
assert(transformDifference>0,'per-site height jitter is measurable');

// Deterministic build: two independent views agree byte for byte.
const again=build();
assert.equal(again.view.stats.triangles,view.stats.triangles);
assert(Buffer.from(solidMesh.geometry.attributes.position.array.slice().buffer).equals(Buffer.from(again.scene.children[0].children[0].geometry.attributes.position.array.slice().buffer)),'same seed builds identical geometry');
assert(Buffer.from(solidMesh.geometry.attributes.color.array.slice().buffer).equals(Buffer.from(again.scene.children[0].children[0].geometry.attributes.color.array.slice().buffer)),'site hues repeat exactly');
again.view.dispose();

// Parody chain names are preserved on the sign atlas.
const texture=textMesh.material.map;
assert(texture.isDataTexture);
const names=MAPPED_STORES.map(s=>s.name);
assert(!names.some(n=>/Coles|McDonald|Google|Woolworths/i.test(n)),'no real brand names introduced');
for(const store of MAPPED_STORES) {
  const row=MAPPED_STORES.indexOf(store)*2;let ink=0;
  for(let y=0;y<32;y++) for(let x=0;x<1024;x++) {
    const py=texture.image.height-1-(row*32+y);
    if(texture.image.data[(py*1024+x)*4+3])ink++;
  }
  assert(ink>200,`parody sign text present for ${store.name}`);
}

// Budget snapshot: same two-batch, one-atlas draw discipline as before.
view.update({x:1e6,z:1e6});
const stats=view.stats;
assert.equal(stats.sites,MAPPED_STORES.length);
assert.equal(stats.drawCalls,0);assert.equal(stats.geometryCount,2);assert.equal(stats.materialCount,2);
assert.equal(stats.textureCount,1);assert.equal(stats.cullDistance,180);
assert(stats.triangles>0 && stats.triangles<=MAPPED_STORES.length*340,'bounded facade geometry budget unchanged');
view.update(marketA.frontage);
assert.equal(view.stats.drawCalls,2,'nearby sites still cost two draws total');
view.update({x:1e6,z:1e6});

// Exact disposal.
let geometries=0,materials=0,textures=0;
for(const mesh of scene.children[0].children){mesh.geometry.addEventListener('dispose',()=>geometries++);mesh.material.addEventListener('dispose',()=>materials++);}
texture.addEventListener('dispose',()=>textures++);
view.dispose();view.dispose();
assert.equal(scene.children.length,0);assert.equal(geometries,2);assert.equal(materials,2);assert.equal(textures,1);
assert.equal(view.stats.disposed,true);
const excluded=createStorefrontsView(new THREE.Scene(),heightAt,{excludeIds:markets.map(s=>s.id)});
assert.equal(excluded.stats.sites,MAPPED_STORES.length-markets.length);
excluded.dispose();excluded.dispose();
console.log(`Capital store archetypes PASS: ${perArchetype}; shared ${ARCHETYPES.supermarket.id} topology across ${markets.length} sites with id-seeded hue, height and wear variation; ${stats.triangles} triangles in the unchanged two-batch, one-atlas budget`);
