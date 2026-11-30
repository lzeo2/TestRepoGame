import assert from 'node:assert/strict';
import { createFixer } from '../Games/Capital Drive/fixer.js';

// Stub-driven check of the street guide contact: transition lines, once-only
// keys, the global 8s gap (dropped, not queued) and disposal.

function harness() {
  const lines = [];
  let clock = 0;
  const state = { job: null, carjack: null, heist: { active: false, site: null, sites: [] }, burglary: null };
  const fixer = createFixer({
    notify: text => lines.push(text),
    activeJob: () => state.job,
    carjacking: () => state.carjack,
    heist: () => state.heist,
    burglary: () => state.burglary,
    stealth: () => null,
    now: () => clock,
  });
  return { lines, state, fixer, tick: seconds => { clock += seconds; fixer.update(1 / 60, { pose: state.pose, driving: state.driving, destination: state.destination }); } };
}

// (a) carjack flow: start, challenge, done, in order, prefixed, no duplicates.
{
  const { lines, state, tick } = harness();
  state.carjack = { id: 'car-1', phase: 'waiting' };
  tick(0);
  state.carjack = { id: 'car-1', phase: 'challenge' };
  tick(9);
  state.carjack = null; state.driving = true;
  tick(9);
  assert.deepEqual(lines, [
    'Dee · See that car? Walk to the driver door and hold E.',
    "Dee · Keep it steady. Don't bump the parked ones.",
    "Dee · Plate swap done. It's yours now.",
  ]);
}

// (b) heist approach: 120 m, 30 m and inside gates fire exactly once each.
{
  const { lines, state, tick } = harness();
  const site = { id: 'civic-bank', x: 0, z: 0 };
  state.heist = { active: false, site: null, sites: [site] };
  state.destination = { id: 'civic-bank' };
  state.pose = { x: 130, z: 0 };
  tick(0);
  assert.equal(lines.length, 0, 'nothing before 120 m');
  state.pose = { x: 100, z: 0 };
  tick(0);
  assert.equal(lines[0], 'Dee · Slow down. Case the entry, watch for the camera.');
  state.pose = { x: 40, z: 0 };
  tick(9);
  assert.equal(lines.length, 1, 'no new line between 120 m and 30 m');
  state.pose = { x: 25, z: 0 };
  tick(0);
  assert.equal(lines[1], 'Dee · Side door. Camera blind spot is left of the frame.');
  state.heist = { active: true, site, sites: [site] };
  tick(9);
  assert.equal(lines[2], 'Dee · Grab the stash and exit before the timer runs.');
  tick(0);
  assert.equal(lines.length, 3, 'each gate fires exactly once');
}

// (c) the 8 s global gap drops an eligible line; it is never queued.
{
  const { lines, state, tick } = harness();
  state.carjack = { id: 'car-1', phase: 'waiting' };
  tick(0);
  state.carjack = { id: 'car-1', phase: 'challenge' };
  tick(3);
  assert.equal(lines.length, 1, 'second line inside the gap is dropped');
  tick(20);
  state.carjack = null; state.driving = true;
  tick(0);
  assert.deepEqual(lines.filter(text => text.includes('steady')), [], 'the dropped line is not queued');
  assert.match(lines[1], /Plate swap done/);
}

// (d) silent when nothing is live.
{
  const { lines, tick } = harness();
  for (let index = 0; index < 30; index++) tick(9);
  assert.deepEqual(lines, []);
}

// (e) every scripted line is prefixed and at most 18 words.
{
  const { lines, state, tick } = harness();
  state.job = { id: 'wagon-recovery', type: 'theft', stage: 0, target: { x: 0, z: 0 } };
  tick(0); tick(9);
  state.pose = { x: 100, z: 0 };
  tick(0);
  state.job = { id: 'franklin-delivery', type: 'delivery', stage: 0, target: { x: 500, z: 500 } };
  tick(9); tick(9);
  state.pose = { x: 440, z: 440 };
  tick(0);
  state.job = null;
  state.burglary = { sessionPhase: 'casing', alarmed: false };
  tick(9);
  state.burglary = { sessionPhase: 'searching', alarmed: false };
  tick(9);
  state.burglary = { sessionPhase: 'searching', alarmed: true };
  tick(9);
  const expected = [
    "Dee · New order, mate. The wagon's marked; bring it back clean.",
    'Dee · There it is. Pull up alongside and hold E at the door.',
    "Dee · Parcel run's live. Beat the clock to the drop.",
    "Dee · Drop's just ahead. Stop at the marker and hold E.",
    'Dee · Nice pick. Work the lock steady; slips make noise.',
    "Dee · You're in. Check the valuables, keep the noise down.",
    "Dee · Alarm's up. Grab what's left and walk out calm.",
  ];
  assert.deepEqual(lines, expected);
  for (const text of [...lines,
    'Dee · See that car? Walk to the driver door and hold E.',
    "Dee · Keep it steady. Don't bump the parked ones.",
    "Dee · Plate swap done. It's yours now.",
    'Dee · Slow down. Case the entry, watch for the camera.',
    'Dee · Side door. Camera blind spot is left of the frame.',
    'Dee · Grab the stash and exit before the timer runs.']) {
    assert.match(text, /^Dee · /);
    assert.ok(text.split(/\s+/).filter(Boolean).length <= 18, `too long: ${text}`);
  }
}

// (f) re-entering an approach radius does not refire.
{
  const { lines, state, tick } = harness();
  const site = { id: 'civic-bank', x: 0, z: 0 };
  state.heist = { active: false, site: null, sites: [site] };
  state.destination = { id: 'civic-bank' };
  state.pose = { x: 100, z: 0 };
  tick(0);
  state.pose = { x: 25, z: 0 };
  tick(9);
  assert.equal(lines.length, 2);
  state.pose = { x: 300, z: 0 };
  tick(9);
  state.pose = { x: 110, z: 0 };
  tick(9);
  assert.equal(lines.length, 2, 're-approach stays silent');
}

// (g) disposal stops all lines and is idempotent.
{
  const { lines, state, fixer, tick } = harness();
  state.carjack = { id: 'car-1', phase: 'waiting' };
  tick(0);
  assert.equal(lines.length, 1);
  fixer.dispose();
  fixer.dispose();
  state.carjack = { id: 'car-2', phase: 'waiting' };
  tick(9);
  state.carjack = null; state.driving = true;
  tick(9);
  assert.equal(lines.length, 1, 'no lines after disposal');
  assert.equal(fixer.snapshot().fired, 0);
}

// Paused and campaign contexts stay silent.
{
  const { lines, state, fixer } = harness();
  state.carjack = { id: 'car-1', phase: 'waiting' };
  fixer.update(1 / 60, { paused: true });
  fixer.update(1 / 60, { campaign: true });
  assert.deepEqual(lines, []);
}

console.log('test_capital_fixer: all checks passed');
