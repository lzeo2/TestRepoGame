import assert from 'node:assert/strict';
import { createAtmosphere } from '../Games/Capital Drive/atmosphere.js';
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
console.log('Capital photo mode PASS: hour freeze, night palette, elapsed-clock resume, default unchanged');
