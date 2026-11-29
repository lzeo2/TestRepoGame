// Ambient street events: an occasional NPC rear-end crash or stalled car near
// the player. Logic only. Freezing reuses the simulation's own wreck gate
// (health 0 skips traffic updates and reads as a disabled body), panic reuses
// the pedestrian alert path, and clearing reuses the traffic despawn/recycle
// path (active false; the sim recycles distant slots). The crashed rear car is
// ignited through the caller-supplied handle into the shared vehicle-damage
// fire machinery (two damaging strikes, ignition band, burn, one explosion,
// lasting wreck), so no new fire art or wanted logic is added: witness events
// carry the crashed NPC's id, which the existing wanted machinery already
// ignores for non-player offenders.

export const EVENTS_LIMITS = Object.freeze({
  maxActiveEvents: 1,
  spawnCooldownMin: 45,
  spawnCooldownMax: 120,
  crashHoldMin: 25,
  crashHoldMax: 60,
  stallDurationMin: 20,
  stallDurationMax: 40,
  crashDistanceMin: 60,
  crashDistanceMax: 140,
  stallDistanceMin: 40,
  stallDistanceMax: 120,
  crashAlertRadius: 48,
  crashPairGap: 5.5,
  ignitionDelay: 0, // The rear car ignites at hold start, once the pair is frozen.
  windowSeconds: 600,
  windowEventCap: 3,
});

// ponytail: local LCG matches simulation.js's seededRandom; share it if a third module needs one.
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}

const WRECK_TINT = 0x33302c;

export function createStreetEvents({ traffic = [], player = null, alert = null, emit = null, ignite = null, heightAt = null,
  rng = null, seed = 20261112 } = {}) {
  const random = typeof rng === 'function' ? rng : seededRandom(seed);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const between = (min, max) => min + random() * (max - min);
  let disposed = false, elapsed = 0, serial = 0, active = null;
  let cooldown = between(EVENTS_LIMITS.spawnCooldownMin, EVENTS_LIMITS.spawnCooldownMax);
  const starts = [], drained = [];

  function viewer() { return player && Number.isFinite(player.x) ? player : { x: 0, z: 0 }; }
  function distance(car) { const v = viewer(); return Math.hypot(car.x - v.x, car.z - v.z); }
  function living() { return traffic.filter(car => car && car.active !== false && (car.health ?? 100) > 0 && car.edge); }

  function startCrash(candidates) {
    const v = viewer(), byEdge = new Map();
    for (const car of candidates) {
      if (!byEdge.has(car.edge)) byEdge.set(car.edge, []);
      byEdge.get(car.edge).push(car);
    }
    for (const [edge, cars] of byEdge) {
      cars.sort((a, b) => a.position - b.position);
      for (let i = 1; i < cars.length; i++) {
        const rear = cars[i - 1], front = cars[i];
        const gap = front.position - rear.position;
        if (gap < 6 || gap > 40) continue;
        const mid = { x: (rear.x + front.x) / 2, z: (rear.z + front.z) / 2 };
        const reach = Math.hypot(mid.x - v.x, mid.z - v.z);
        if (reach < EVENTS_LIMITS.crashDistanceMin || reach > EVENTS_LIMITS.crashDistanceMax) continue;
        // 140 m sits inside the traffic renderer's cull radius, so the pair is on screen.
        if (heightAt && Math.abs(heightAt(front.x, front.z) - heightAt(rear.x, rear.z)) > 2) continue;
        const restore = [rear, front].map(car => ({ car, color: car.color, speed: car.speed,
          position: car.position, x: car.x, z: car.z, yaw: car.yaw }));
        for (const { car } of restore) { car.speed = 0; car.health = 0; car.color = WRECK_TINT; }
        // Close the gap into a rear-end crunch pose, staying in the rear car's lane.
        const pull = Math.min(front.position - EVENTS_LIMITS.crashPairGap, rear.position + 40) - rear.position;
        if (pull > 0) {
          rear.position += pull; rear.x += edge.dx * pull; rear.z += edge.dz * pull;
        }
        active = { id: ++serial, kind: 'crash', cars: [front, rear], restore,
          duration: between(EVENTS_LIMITS.crashHoldMin, EVENTS_LIMITS.crashHoldMax), hold: 0, ignited: false };
        // Once the pair is frozen, the rear car takes two crash strikes into
        // the caller's shared ignition band; the existing fire machinery then
        // owns the burn, explosion and lasting-wreck timeline.
        active.ignited = ignite?.(rear) === true;
        const count = alert?.({ x: mid.x, z: mid.z, radius: EVENTS_LIMITS.crashAlertRadius, kind: 'crash', offenderId: rear.id }) ?? 0;
        drained.push({ type: 'witness', kind: 'crash', x: mid.x, z: mid.z, offenderId: rear.id, alerted: count,
          ignited: active.ignited, eventId: active.id });
        emit?.(drained[drained.length - 1]);
        return true;
      }
    }
    return false;
  }

  function startStall(candidates) {
    const car = candidates.find(item => {
      const reach = distance(item);
      return reach >= EVENTS_LIMITS.stallDistanceMin && reach <= EVENTS_LIMITS.stallDistanceMax;
    });
    if (!car) return false;
    active = { id: ++serial, kind: 'stalled', cars: [car], restore: [{ car, color: car.color, speed: car.speed }],
      duration: between(EVENTS_LIMITS.stallDurationMin, EVENTS_LIMITS.stallDurationMax), hold: 0 };
    car.speed = 0; car.health = 0; // Frozen in lane: the sim queues and honks behind it like any wreck.
    return true;
  }

  function finishEvent() {
    const event = active; active = null;
    if (event.kind === 'stalled') {
      for (const { car, color, speed } of event.restore) { car.health = 100; car.color = color; car.speed = speed; }
      drained.push({ type: 'street-event', kind: 'stalled-clear', carIds: event.cars.map(car => car.id), eventId: event.id });
      emit?.(drained[drained.length - 1]);
    } else {
      for (const { car, color } of event.restore) {
        // A recycled car (health refilled by the sim) is no longer ours to retire.
        if (car.health !== 0) continue;
        car.health = 100; car.color = color; car.active = false; // Existing despawn; recycles when out of range.
      }
      drained.push({ type: 'street-event', kind: 'crash-clear', carIds: event.cars.map(car => car.id), eventId: event.id });
      emit?.(drained[drained.length - 1]);
    }
    cooldown = between(EVENTS_LIMITS.spawnCooldownMin, EVENTS_LIMITS.spawnCooldownMax);
  }

  function trySpawn() {
    while (starts.length && elapsed - starts[0] >= EVENTS_LIMITS.windowSeconds) starts.shift();
    if (starts.length >= EVENTS_LIMITS.windowEventCap) return; // ~3 events per 10 minutes.
    const candidates = living();
    if (!candidates.length) return;
    // ponytail: one rng draw picks the vocabulary; single-car fixtures fall back to a stall.
    const started = (random() < 0.65 && startCrash(candidates)) || startStall(candidates);
    if (started) starts.push(elapsed);
  }

  function step(dt) {
    if (disposed || !Number.isFinite(dt) || dt <= 0) return;
    elapsed += dt;
    if (active) {
      active.hold += dt;
      // External recycling of a frozen car ends the event without touching live traffic.
      if (active.cars.some(car => (car.health ?? 100) > 0)) finishEvent();
      else if (active.hold >= active.duration) finishEvent();
      return;
    }
    cooldown -= dt;
    if (cooldown <= 0) { cooldown = 0; trySpawn(); if (!active) cooldown = 5; } // Re-scan briefly; full cooldown restarts after an event.
  }

  function snapshot() {
    return Object.freeze({ elapsed, cooldown, eventCount: starts.length, drained: drained.length,
      activeEvent: active ? Object.freeze({ id: active.id, kind: active.kind, carIds: active.cars.map(car => car.id),
        elapsed: active.hold, duration: active.duration, ignited: active.ignited === true }) : null });
  }

  function release({ restorePose = false } = {}) {
    if (!active) return;
    for (const { car, color, speed, position, x, z, yaw } of active.restore) {
      if (car.health !== 0) continue;
      car.health = 100; car.color = color; car.speed = speed;
      if (restorePose && Number.isFinite(position)) { car.position = position; car.x = x; car.z = z; car.yaw = yaw; }
    }
    active = null;
  }

  function drainEvents() {
    const events = drained.splice(0, drained.length);
    for (const event of events) emit?.(event);
    return events;
  }

  function reset() {
    release();
    drained.length = 0; starts.length = 0;
    cooldown = between(EVENTS_LIMITS.spawnCooldownMin, EVENTS_LIMITS.spawnCooldownMax);
  }

  function dispose() {
    release({ restorePose: true }); // Teardown returns borrowed bodies exactly as they were.
    drained.length = 0; starts.length = 0; disposed = true;
  }

  return { step, snapshot, drainEvents, reset, dispose };
}
