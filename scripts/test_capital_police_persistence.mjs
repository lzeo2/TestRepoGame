import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
// Data-URL loader copied from test_capital_police.mjs: the game files import
// three.module.js with relative paths, so relative imports are inlined first.
const moduleURL = async url => {
  let source = await readFile(url, 'utf8');
  for (const match of [...source.matchAll(/from ['"](\.[^'"]+)['"]/g)]) source = source.replace(match[1], await moduleURL(new URL(match[1], url)));
  return `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
};
const load = async path => import(await moduleURL(new URL(path, import.meta.url)));
const {createPolice}=await load('../Games/Capital Drive/police.js');
const {createSimulation}=await load('../Games/Capital Drive/simulation.js');

const map={bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},spawn:{x:0,z:0,yaw:-Math.PI/2},buildings:[],roads:[
  {id:'bend',name:'Bend',type:'residential',points:[[-100,0],[0,0],[0,100],[100,100]],nodes:[1,2,3,4],width:12,speed:40,oneway:1}
]};
const simulation=createSimulation(map,{trafficCount:0});
Object.assign(simulation.player,{x:-150,z:-150});

// 1) Persistence constants: 112 + wanted*36 for wanted 1..5.
// The old standard (28 + wanted*9) was 37, 46, 55, 64, 73.
const police=createPolice(simulation);
const durations=[1,2,3,4,5].map(wanted=>police.searchDuration(wanted));
assert.deepEqual(durations,[148,184,220,256,292]);
for(const wanted of [1,2,3,4,5]) assert.equal(police.searchDuration(wanted),112+36*wanted);

// 2) searchOverride below the standard still wins (the cap is the standard).
const overridden=createPolice(simulation,{getSearchDuration:()=>26});
assert.equal(overridden.searchDuration(1),26,'override below the standard wins');

// 3) A single line-of-sight break never despawns the searching unit: the
// officer presses the wall toward the last-seen point and keeps searching.
const wallMap={...map,buildings:[{id:'wall',points:[[10,-30],[13,-30],[13,30],[10,30]],height:8}]};
const wallSim=createSimulation(wallMap,{trafficCount:0});
Object.assign(wallSim.player,{x:-150,z:-150});
wallSim.nearestRoad=()=>null;
wallSim.canOccupy=()=>false; // no replacement spawns while the timer runs
const hidden={police:[{id:'hidden',x:20,z:0,yaw:0,speed:0,health:100,mode:'foot'}],wanted:2,sandbox:false,mode:'foot',heat:220};
const search=createPolice(wallSim);
search.report({x:0,z:0}); // last seen behind the wall
const player={x:0,z:0,speed:0};
let steps=0;
for(;steps<1200;steps++) search.step(0.05,hidden,player); // 60 seconds out of sight
assert.equal(hidden.pursuit,'search');
assert.equal(hidden.wanted,2,'sight loss never clears wanted before the timer');
assert.equal(hidden.police.length,1,'the unit searches the last-seen area instead of despawning');

// 4) With heat 220 and no sight, escape fires only after 220 seconds.
while(hidden.wanted>0 && steps<6000) { search.step(0.05,hidden,player); steps++; }
assert(steps<6000,'escape fires within the bounded step budget');
assert.equal(hidden.wanted,0,'escape fires once the search timer expires');
assert.equal(hidden.police.length,0);

// 5) The give-up timer grows with wanted.
assert(police.searchDuration(2)>police.searchDuration(1),'persistence scales with wanted');

console.log(`PASS police sight-lost persistence: standard durations ${durations.join(', ')} (old 37,46,55,64,73), override 26, no despawn in 60s of hidden search, escape after ${steps*0.05}s`);
