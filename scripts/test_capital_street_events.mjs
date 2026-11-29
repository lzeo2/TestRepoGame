import assert from 'node:assert/strict';
import { createStreetEvents, EVENTS_LIMITS } from '../Games/Capital Drive/street-events.js';

const edge = { id: 'edge:east', road: { id: 'road:east' }, from: { x: 0, z: 0 }, dx: 1, dz: 0, laneOffset: 2.5, length: 600, yaw: Math.PI / 2 };
function car(id, position, speed = 9) {
  return { id, slot: Number(id.slice(-1)), active: true, health: 100, speed,
    x: position, z: 2.5, yaw: edge.yaw, position, color: 0xd4d7d3, modelId: 'lantern', edge };
}
function playerAt(x, z, yaw = Math.PI / 2) { return { x, z, yaw }; }
function director({ traffic, seed = 1, player = playerAt(0, 0) } = {}) {
  const alerts = [], emitted = [];
  const events = createStreetEvents({ traffic, player, seed,
    alert: spec => { alerts.push(spec); return 3; },
    emit: event => emitted.push(event), heightAt: () => 0 });
  return { events, alerts, emitted };
}
// Step whole seconds until the director reports a live event (or fail).
function untilEvent(events, limit = 130) {
  for (let second = 0; second < limit; second++) {
    events.step(1);
    if (events.snapshot().activeEvent) return second + 1;
  }
  return Infinity;
}
const seconds = (events, count) => { for (let i = 0; i < count; i++) events.step(1); };

// 1. NPC rear-end crash: same road, two frozen cars, pedestrian alert, witness emit.
{
  const traffic = [car('traffic:0', 100), car('traffic:1', 116), car('traffic:2', 140)];
  const { events, alerts, emitted } = director({ traffic });
  assert.equal(untilEvent(events), 63, 'deterministic first spawn after the seeded cooldown');
  const snap = events.snapshot().activeEvent;
  assert.equal(snap.kind, 'crash');
  assert.equal(snap.carIds.length, 2);
  const [front, rear] = snap.carIds.map(id => traffic.find(item => item.id === id));
  assert.equal(front.edge.road.id, rear.edge.road.id, 'both cars share one road id');
  assert.ok(front.position > rear.position, 'the car ahead leads the pair');
  for (const involved of [front, rear]) {
    assert.equal(involved.speed, 0, 'crashed cars are frozen');
    assert.equal(involved.health, 0, 'crashed cars use the disabled/wreck gate');
  }
  assert.equal(rear.color, 0x33302c, 'crashed bodies carry a scorch tint');
  assert.equal(front.position - rear.position, EVENTS_LIMITS.crashPairGap, 'the pair closes into a rear-end pose');
  const untouched = traffic.find(item => !snap.carIds.includes(item.id));
  assert.equal(untouched.health, 100, 'bystander traffic keeps driving');
  assert.equal(alerts.length, 1);
  const alert = alerts[0];
  assert.equal(alert.kind, 'crash');
  assert.equal(alert.radius, EVENTS_LIMITS.crashAlertRadius);
  assert.ok(Math.hypot(alert.x - front.x, alert.z - front.z) < EVENTS_LIMITS.crashAlertRadius,
    'the alert origin sits inside its own radius');
  assert.notEqual(alert.offenderId, 'player', 'the crash is not attributed to the player');
  assert.ok(emitted.some(event => event.type === 'witness' && event.kind === 'crash' && event.offenderId === rear.id),
    'the crash emits the existing witness event shape');
  const hold = snap.duration;
  seconds(events, Math.floor(hold / 2));
  assert.ok(events.snapshot().activeEvent, 'the pair stays frozen mid-hold');
  assert.equal(traffic.find(item => item.id === rear.id).health, 0);
  seconds(events, Math.ceil(hold / 2) + 1);
  assert.equal(events.snapshot().activeEvent, null, 'the event self-clears after its hold');
  for (const involved of [front, rear]) {
    assert.equal(involved.active, false, 'cleared cars take the existing traffic despawn path');
    assert.equal(involved.health, 100);
    assert.equal(involved.color, 0xd4d7d3, 'colors are restored');
  }
}

// 2. Cooldown and the single-event limit.
{
  const traffic = [car('traffic:0', 100), car('traffic:1', 116), car('traffic:2', 140)];
  const { events } = director({ traffic });
  untilEvent(events);
  seconds(events, events.snapshot().activeEvent.duration + 1); // let the pair clear
  assert.equal(events.snapshot().activeEvent, null);
  const finished = events.snapshot().eventCount;
  assert.ok(events.snapshot().cooldown >= EVENTS_LIMITS.spawnCooldownMin,
    'a cleared event starts a fresh spawn cooldown');
  seconds(events, 20);
  assert.equal(events.snapshot().activeEvent, null, 'no second event inside the cooldown');
  assert.equal(events.snapshot().eventCount, finished, 'cooldown rejects a second spawn');
  // An event already live blocks any second event, whatever the cooldown.
  const live = director({ traffic: [car('traffic:0', 100), car('traffic:1', 116), car('traffic:2', 140)] });
  untilEvent(live.events);
  const liveId = live.events.snapshot().activeEvent.id;
  seconds(live.events, 10);
  assert.equal(live.events.snapshot().activeEvent.id, liveId, 'the live event still holds');
  assert.equal(live.events.snapshot().eventCount, 1, 'maxActiveEvents 1 rejects a concurrent event');
}

// 3. Stalled car: one car freezes without a crash alert, then resumes.
{
  const traffic = [car('traffic:0', 90)];
  const { events, alerts } = director({ traffic, seed: 5 });
  untilEvent(events);
  const snap = events.snapshot().activeEvent;
  assert.equal(snap.kind, 'stalled', 'a lone car cannot crash, so the director stalls it');
  const stalled = traffic.find(item => item.id === snap.carIds[0]);
  assert.equal(stalled.speed, 0);
  assert.equal(stalled.health, 0, 'a stalled car reuses the parked/wreck gate');
  assert.equal(stalled.color, 0xd4d7d3, 'a stall is not a crash: no damage tint');
  assert.equal(alerts.length, 0, 'a stall raises no crash alert');
  assert.ok(snap.duration >= EVENTS_LIMITS.stallDurationMin && snap.duration <= EVENTS_LIMITS.stallDurationMax);
  seconds(events, snap.duration + 1);
  assert.equal(events.snapshot().activeEvent, null);
  assert.equal(stalled.health, 100, 'the stalled car returns to active traffic');
  assert.equal(stalled.active, true, 'a stall never despawns the car');
}

// 4. Determinism: same seed, same script.
{
  const run = () => {
    const traffic = [car('traffic:0', 100), car('traffic:1', 116), car('traffic:2', 140)];
    const { events } = director({ traffic });
    const timeline = [];
    for (let i = 0; i < 200; i++) { events.step(1); timeline.push(events.snapshot().activeEvent?.id ?? null); }
    return { timeline, snapshot: events.snapshot() };
  };
  const first = run(), second = run();
  assert.deepEqual(first.timeline, second.timeline, 'identical seeds replay the same event script');
  assert.deepEqual(first.snapshot, second.snapshot);
}

// 5. Zero events without traffic, and none out of reach.
{
  const { events, alerts } = director({ traffic: [] });
  seconds(events, 400);
  assert.equal(events.snapshot().eventCount, 0);
  assert.equal(alerts.length, 0);
  const far = director({ traffic: [car('traffic:0', 900), car('traffic:1', 916)], player: playerAt(0, 0) });
  seconds(far.events, 400);
  assert.equal(far.events.snapshot().eventCount, 0, 'pairs beyond the 60-140 m window never spawn');
}

// 6. The 10-minute budget cap holds over a long run.
{
  const traffic = [car('traffic:0', 100), car('traffic:1', 116), car('traffic:2', 140)];
  const { events } = director({ traffic, seed: 11 });
  seconds(events, EVENTS_LIMITS.windowSeconds);
  const count = events.snapshot().eventCount;
  assert.ok(count >= 1 && count <= EVENTS_LIMITS.windowEventCap,
    'roughly three events per ten minutes, never more than the cap');
}

// 7. Exact disposal restores borrowed bodies.
{
  const traffic = [car('traffic:0', 100), car('traffic:1', 116)];
  const { events } = director({ traffic });
  untilEvent(events);
  const before = events.snapshot().activeEvent;
  const frozen = before.carIds.map(id => traffic.find(item => item.id === id));
  events.dispose();
  assert.equal(events.snapshot().activeEvent, null);
  for (const car of frozen) {
    assert.equal(car.active, true, 'disposal never despawns live traffic');
    assert.equal(car.health, 100);
    assert.equal(car.speed, 9);
    assert.equal(car.color, 0xd4d7d3);
  }
  // The rear car's crash pose is unwound by teardown as well.
  assert.deepEqual(frozen.map(item => item.position).sort((a, b) => a - b), [100, 116]);
  events.step(1);
  assert.equal(events.snapshot().eventCount, 0, 'a disposed director steps as a no-op');
}

console.log('PASS street events: npc rear-end crashes, stalled cars, bounded one-at-a-time director, cooldowns, budgets, determinism, empty-traffic silence, exact disposal');
