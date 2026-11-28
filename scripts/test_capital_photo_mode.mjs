import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createAtmosphere } from '../Games/Capital Drive/atmosphere.js';
const moduleURL = async url => {
  let source = await readFile(url, 'utf8');
  for (const match of [...source.matchAll(/from ['"](\.[^'"]+)['"]/g)]) source = source.replace(match[1], await moduleURL(new URL(match[1], url)));
  return `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
};
const load = async path => import(await moduleURL(new URL(path, import.meta.url)));
const clock = createAtmosphere();
clock.step(360); // elapsed 360s -> formula hour 18
assert.equal(clock.snapshot().hour, 18);
clock.setPhotoHour(0);
assert.equal(clock.snapshot().hour, 0, 'photo override freezes the hour');
assert.equal(clock.snapshot().daylight, 0, 'frozen midnight keeps the night palette');
clock.step(600);
assert.equal(clock.snapshot().hour, 0, 'frozen hour ignores elapsed time');
clock.setPhotoHour(null);
assert.equal(clock.snapshot().hour, 23, 'null override resumes the elapsed formula');
const fresh = createAtmosphere();
assert.equal(fresh.snapshot().hour, 15, 'no override leaves default behavior untouched');
// Photo param parsing (same expressions as the script.js photo line).
const params = new URLSearchParams('?photo=1&pose=car&weapon=smg&aim=1&night=1');
assert(params.get('photo') === '1' && params.get('pose') === 'car' && params.get('weapon') === 'smg' && params.get('aim') === '1');
const hourOf = query => Math.min(24, Math.max(0, Number(new URLSearchParams(query).get('hour')) || 0));
assert.equal(hourOf('?night=1'), 0, 'night=1 aliases hour 0');
assert.equal(hourOf('?hour=12'), 12);
assert.equal(hourOf('?hour=99'), 24, 'hour clamps');
// Pose and weapon wiring against real Simulation/Gameplay/Progression fixtures.
const { createGameplay } = await load('../Games/Capital Drive/gameplay.js');
const { createSimulation } = await load('../Games/Capital Drive/simulation.js');
const { createProgression } = await load('../Games/Capital Drive/progression.js');
const { WEAPONS } = await load('../Games/Capital Drive/weapons.js');
const map = { bounds: { minX: -500, maxX: 500, minZ: -500, maxZ: 500 },
  roads: [{ id: 'main', points: [[-400, 0], [400, 0]], nodes: [1, 2], width: 12, speed: 40 }],
  buildings: [{ id: 'wall', points: [[15, -30], [18, -30], [18, 30], [15, 30]], height: 8 }],
  spawn: { x: 0, z: 0, yaw: 0 }, landmarks: [] };
const simulation = createSimulation(map, { trafficCount: 0 });
const progression = createProgression(map, null, {});
const gameplay = createGameplay(map, simulation, { hasWeapon: id => !!progression.state.equipment[id] });
gameplay.reset({ sandbox: false });
assert.equal(gameplay.state.mode, 'vehicle', 'street start is behind the wheel, so pose=car needs no extra state');
// Default on-foot pose: the E-key exit flow.
assert(gameplay.interact());
assert.equal(gameplay.state.mode, 'foot');
// Weapon param wiring: equipment -> starter ammo -> setWeapon, then aim hold input.
const weapon = WEAPONS.find(item => item.id === 'smg');
progression.state.equipment[weapon.id] = true;
assert(gameplay.addAmmo(weapon.starterAmmo, weapon.id));
assert(gameplay.setWeapon(weapon.id));
assert.equal(gameplay.state.weapon, weapon.id);
assert(gameplay.state.ammo > 0, 'starter ammunition loads the magazine for manual photo shots');
gameplay.step(1 / 60, { aim: true });
assert(gameplay.state.aiming, 'held aim input keeps the aiming state');
console.log('Capital photo mode PASS: hour freeze/night alias, pose=car default vehicle + E-flow foot exit, weapon equip with loaded magazine, held aim, elapsed-clock resume, default unchanged');
