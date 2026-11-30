// Ambient pedestrian chatter for Capital Drive.
// Plain strings surfaced through the existing toast. No imports, no art, no Math.random.

export const CHATTER_LINES = Object.freeze({
  ambient: Object.freeze([
    "Light rail's quicker, mate.",
    'Lost my sunglasses somewhere near Manuka.',
    'Watch the maggies this time of year.',
    "Butcher's got a queue out the door.",
    "That's a long way round to Civic.",
    'Frost on the windscreen again, brilliant.',
    "Roadwork's been going for months out Belconnen way.",
    'My bus is late again, classic.',
    "Lake's looking flat this morning.",
    'Grabbing a coffee before the queue hits.',
    'That e-scooter nearly took my ankles out.',
    'Bin chickens are judging me again.'
  ]),
  crime: Object.freeze([
    'Oi! Not outside the bakery!',
    'Someone call the coppers!',
    'He just trashed the fruit stand!',
    "I'm not getting involved in that.",
    "That's a police matter, mate.",
    "Run! He's lost the plot!",
    'My car! You hit my car!',
    "Call it in, he's over there!"
  ]),
  taunt: Object.freeze([
    'Come on then, big shot.',
    "That's for scaring my dog!",
    'You swing like a tourist!',
    'Pick on someone your own size!',
    "I've had worse from my kids.",
    'Go back to Fyshwick, tough guy!',
    'My nan hits harder than you.',
    "Next time, look where you're going!"
  ]),
  morning: Object.freeze([
    'Morning. Cold one today.',
    'Frost on the lawns already.',
    'Coffee on me, you look rough.',
    "Bright early, isn't it?",
    'Morning, lovely day for it.',
    'Grabbing brekkie before the rush.'
  ]),
  evening: Object.freeze([
    'Lovely evening for a walk.',
    "Sun's dropping behind the ranges.",
    "Dinner's nearly ready, keep moving.",
    'Nice night for the lake.',
    'Evening. Warm for this late.',
    'Heading home before it turns cold.'
  ]),
  wanted: Object.freeze([
    "He's the one from the telly!",
    "It's the wanted one, get down!",
    'Police are right behind him!',
    "That's the bloke they're chasing!",
    "Run, he's got the whole force after him!",
    'I saw his face on the news!',
    "He's not going far on foot.",
    'Keep your head down, here he comes!'
  ])
});

export const CHATTER_COOLDOWN_SECONDS = 12;

const CRIME_REACTIONS = ['flee', 'stunned', 'knockdown', 'angry'];

export function createPedChatter({ seed = 1, notify, people = () => [], hour = () => 12, wanted = () => 0 } = {}) {
  let state = (seed >>> 0) || 1;
  const rng = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  let disposed = false;
  let cooldown = 0;
  let activeLine = null;
  let count = 0;

  function step(dt, player) {
    if (disposed) return;
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.25);
    cooldown = Math.max(0, cooldown - dt);
    if (cooldown > 0) return;
    const folks = people().filter(p => p && p.health > 0 && Number.isFinite(p.x) && Number.isFinite(p.z) &&
      Math.hypot(p.x - player.x, p.z - player.z) <= 40);
    if (folks.length === 0) return;
    if (rng() >= 0.5) return;
    let category = 'ambient';
    if (folks.some(p => p.bold === true && p.retaliate === true)) category = 'taunt';
    else if (folks.some(p => CRIME_REACTIONS.includes(p.reaction))) category = 'crime';
    else if (wanted() >= 2) category = 'wanted';
    else if (hour() >= 6 && hour() < 11) category = 'morning';
    else if (hour() >= 17 && hour() < 22) category = 'evening';
    const pool = CHATTER_LINES[category];
    const line = pool[Math.floor(rng() * pool.length)];
    activeLine = line;
    cooldown = CHATTER_COOLDOWN_SECONDS;
    count += 1;
    if (typeof notify === 'function') notify(line);
  }

  function snapshot() {
    return Object.freeze({ activeLine, cooldownRemaining: cooldown, fired: count });
  }

  function dispose() {
    disposed = true;
  }

  return { step, snapshot, dispose };
}
