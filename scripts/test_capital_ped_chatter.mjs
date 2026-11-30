import assert from 'node:assert/strict';

import { CHATTER_LINES, CHATTER_COOLDOWN_SECONDS, createPedChatter } from '../Games/Capital Drive/ped-chatter.js';

const REAL_PERSON = /\b(pm|prime minister|senator|minister|morrison|barr|albanese|trump|biden|king|queen)\b/i;
const player = { x: 0, z: 0 };
const calmPed = { x: 6, z: 6, health: 100 };

// 1. Line bank shape and house style.
assert(Object.isFrozen(CHATTER_LINES), 'CHATTER_LINES is frozen');
const categories = ['ambient', 'crime', 'taunt', 'morning', 'evening', 'wanted'];
let total = 0;
for (const key of categories) {
  const lines = CHATTER_LINES[key];
  assert(Array.isArray(lines), `${key} is an array`);
  assert(Object.isFrozen(lines), `${key} is frozen`);
  assert(lines.length > 0, `${key} is non-empty`);
  for (const line of lines) {
    assert.equal(typeof line, 'string', `${key} lines are strings`);
    assert(line.trim().split(/\s+/).length <= 12, `${key} line is <= 12 words: ${line}`);
    assert(!line.includes('\u2014'), `no em-dash: ${line}`);
    assert(!REAL_PERSON.test(line), `no real person: ${line}`);
  }
  total += lines.length;
}
assert(total >= 40, `total lines ${total} >= 40`);
assert(total <= 52, `total lines ${total} <= 52`);

// 2. Determinism: same seed and same inputs fire identical lines.
function runSequence(seed) {
  const lines = [];
  const chatter = createPedChatter({
    seed,
    notify: (line) => lines.push(line),
    people: () => [{ x: 4, z: 3, health: 100 }],
    hour: () => 12,
    wanted: () => 0
  });
  for (let i = 0; i < 200; i++) chatter.step(0.5, player);
  chatter.dispose();
  return lines;
}
const first = runSequence(1234);
const second = runSequence(1234);
assert(first.length > 0, 'determinism run actually fires');
assert.deepEqual(first, second, 'same seed reproduces the same notify lines');

// 3. Cooldown throttle: 24 seconds of ambient steps, then a burst inside one window.
const throttled = [];
let simClock = 0;
const throttle = createPedChatter({
  seed: 42,
  notify: (line) => throttled.push({ line, at: simClock }),
  people: () => [calmPed],
  hour: () => 12,
  wanted: () => 0
});
for (let i = 0; i < 48; i++) {
  simClock += 0.5;
  throttle.step(0.5, player);
}
assert(throttled.length <= 3, `24s of steps fire at most 3 times, fired ${throttled.length}`);
// dt is clamped to 0.25s, so step(0.5) drains only 0.25s of cooldown: the 48-step
// window covers 12 cooldown-seconds and fits at most one bark. Keep stepping the
// same instance until a second bark lands, then hold the spacing assertion.
for (let i = 0; i < 400 && throttled.length < 2; i++) {
  simClock += 0.5;
  throttle.step(0.5, player);
}
throttle.dispose();
assert(throttled.length >= 2, `second bark eventually arrives, fired ${throttled.length}`);
assert(
  throttled[1].at - throttled[0].at >= CHATTER_COOLDOWN_SECONDS,
  `first two barks ${throttled[1].at - throttled[0].at}s apart, need >= ${CHATTER_COOLDOWN_SECONDS}s`
);
// 100 steps of 0.12s is exactly one 12.0s window, shorter than any cooldown.
const burstNotes = [];
const burst = createPedChatter({
  seed: 42,
  notify: (line) => burstNotes.push(line),
  people: () => [calmPed],
  hour: () => 12,
  wanted: () => 0
});
for (let i = 0; i < 100; i++) burst.step(0.12, player);
burst.dispose();
assert.equal(burstNotes.length, 1, `100 back-to-back steps in one 12s window fire exactly once, fired ${burstNotes.length}`);

// 4. Taunts come only from bold retaliators.
function collect(seed, ped, steps = 600) {
  const lines = [];
  const chatter = createPedChatter({
    seed,
    notify: (line) => lines.push(line),
    people: () => [ped],
    hour: () => 12,
    wanted: () => 0
  });
  for (let i = 0; i < steps; i++) chatter.step(0.5, player);
  chatter.dispose();
  return lines;
}
const boldTaunt = collect(7, { x: 2, z: 2, health: 100, bold: true, retaliate: true, reaction: 'angry' });
assert(boldTaunt.length > 0, 'bold retaliator produces barks');
assert(
  boldTaunt.some((line) => CHATTER_LINES.taunt.includes(line)),
  'bold retaliator fires at least one taunt'
);
const notBold = collect(7, { x: 2, z: 2, health: 100, bold: false, retaliate: false, reaction: 'angry' });
assert(notBold.length > 0, 'non-bold civilian still produces barks');
assert(
  !notBold.some((line) => CHATTER_LINES.taunt.includes(line)),
  'non-bold civilian never fires a taunt'
);

// 5. 40m speaker radius: a ped at 41m is never heard.
const outOfRange = [];
const far = createPedChatter({
  seed: 5,
  notify: (line) => outOfRange.push(line),
  people: () => [{ x: 41, z: 0, health: 100 }],
  hour: () => 12,
  wanted: () => 0
});
for (let i = 0; i < 200; i++) far.step(0.5, player);
far.dispose();
assert.equal(outOfRange.length, 0, 'a ped 41m away never notifies');

// 6. wanted() >= 2 overrides the clock: every bark is a wanted reaction.
const wantedNotes = [];
const wantedChatter = createPedChatter({
  seed: 11,
  notify: (line) => wantedNotes.push(line),
  people: () => [{ x: 3, z: 4, health: 100 }],
  hour: () => 12,
  wanted: () => 2
});
for (let i = 0; i < 600; i++) wantedChatter.step(0.5, player);
wantedChatter.dispose();
assert(wantedNotes.length > 0, 'wanted level 2 produces barks');
for (const line of wantedNotes) {
  assert(CHATTER_LINES.wanted.includes(line), `wanted-only bark: ${line}`);
}

// 7. Disposal: idempotent, silent afterwards, snapshot still readable.
const afterDispose = [];
const dying = createPedChatter({
  seed: 3,
  notify: (line) => afterDispose.push(line),
  people: () => [calmPed],
  hour: () => 12,
  wanted: () => 0
});
dying.dispose();
dying.dispose();
dying.step(1, player);
assert.equal(afterDispose.length, 0, 'no notify after dispose');
const deadSnapshot = dying.snapshot();
assert(Object.isFrozen(deadSnapshot), 'snapshot stays frozen after dispose');
assert(Number.isFinite(deadSnapshot.cooldownRemaining), 'cooldownRemaining stays finite after dispose');
assert.deepEqual(Object.keys(deadSnapshot).sort(), ['activeLine', 'cooldownRemaining', 'fired'], 'snapshot shape');

console.log(`PASS ped chatter: ${total} lines across ${categories.length} categories, cooldown ${CHATTER_COOLDOWN_SECONDS}s, determinism/throttle/radius/wanted/dispose verified.`);
