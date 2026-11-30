// Original district appearance, not surveyed facade or cadastral boundaries.
// ACT suburb attributes outrank the old landmark-distance fallback. Red Hill cues
// use the recorded Pelsart observation; Narrabundah is a restrained postwar
// brick/verandah interpretation, not a claimed new Street View observation.
const profile = (id, walls, roofs, fenceHeight, gardenDepth) => Object.freeze({
  id, walls: Object.freeze(walls), roofs: Object.freeze(roofs), fenceHeight, gardenDepth,
});
const PROFILES = Object.freeze({
  redhill: profile('redhill', [0xd6cbb5, 0xb29b80, 0xc4b498], [0x54534e, 0x686258, 0x745a4e], 0.62, 10),
  narrabundah: profile('narrabundah', [0xa97960, 0x9b715a, 0xc5aa8c, 0xc2b49b], [0x895e4b, 0x68645c, 0x906a52], 0.9, 8),
  griffith: profile('griffith', [0xa97860, 0xd7cbb1, 0xb38b72], [0x985e49, 0x776b5c], 0.82, 6),
  kingston: profile('kingston', [0xc9bdab, 0xb39178, 0xd8cdb6], [0x72766f, 0x8a6d5c], 0.65, 4),
  barton: profile('barton', [0xd4c9b2, 0xb69279, 0xc4b99f], [0x856952, 0x74756c], 0.75, 6),
  residential: profile('residential', [0xa97860, 0xc8b598, 0xddd4bd, 0x996e59, 0xbca68a], [0x92604b, 0x686964, 0xa26e53, 0x726558], 0.8, 6),
});

// Era templates from the operator research package (ACT Heritage Register
// precinct records, National Trust mid-century documentation): four documented
// vocabularies plus the weatherboard pockets of the older inner north. Fields
// are additive to the color/setback profiles above; nothing is removed.
const ERAS = Object.freeze({
  'tile-federation': Object.freeze({ era: 'tile-federation', roofPitch: 1.15, eaves: 0.45, chimney: Object.freeze({ count: 1, central: true }), fenceStyle: 'low-brick', driveway: 'concrete', windowStyle: 'sash-pairs', paneCount: 6 }),
  'postwar-veneer': Object.freeze({ era: 'postwar-veneer', roofPitch: 0.85, eaves: 0.1, chimney: Object.freeze({ count: 1, central: false }), fenceStyle: 'cyclone', driveway: 'concrete', windowStyle: 'aluminum-pairs', paneCount: 2 }),
  'weatherboard': Object.freeze({ era: 'weatherboard', roofPitch: 0.9, eaves: 0.18, chimney: Object.freeze({ count: 0, central: false }), fenceStyle: 'chain', driveway: 'none', windowStyle: 'two-pane', paneCount: 2 }),
  'melbourne-regional': Object.freeze({ era: 'melbourne-regional', roofPitch: 0.45, eaves: 0.5, chimney: Object.freeze({ count: 1, central: false }), fenceStyle: 'chain', driveway: 'concrete', windowStyle: 'mullion', paneCount: 4 }),
  'international-modernist': Object.freeze({ era: 'international-modernist', roofPitch: 0, eaves: 0.2, chimney: Object.freeze({ count: 0, central: false }), fenceStyle: 'mesh', driveway: 'none', windowStyle: 'glazing-band', paneCount: 4 }),
});
// Districts are documented era MIXES, not one style per suburb: Red Hill also
// holds Boyd/Fenner mid-century houses, Griffith holds Stuart Flats,
// Narrabundah holds Gowrie Court, Kingston splits old cottages from the
// foreshore, and the broad fallback carries weatherboard pockets.
const MIXES = Object.freeze({
  redhill: Object.freeze([['tile-federation', 60], ['melbourne-regional', 40]]),
  griffith: Object.freeze([['tile-federation', 55], ['postwar-veneer', 30], ['international-modernist', 15]]),
  narrabundah: Object.freeze([['postwar-veneer', 55], ['melbourne-regional', 30], ['international-modernist', 15]]),
  kingston: Object.freeze([['tile-federation', 50], ['international-modernist', 50]]),
  barton: Object.freeze([['tile-federation', 50], ['international-modernist', 30], ['melbourne-regional', 20]]),
  residential: Object.freeze([['postwar-veneer', 45], ['melbourne-regional', 25], ['tile-federation', 20], ['weatherboard', 10]]),
});
// Deterministic era per building: a stable FNV-1a hash of its id, never
// Math.random, so streaming replays and reloads rebuild the same house.
export function buildingEra(profile, seed) {
  const mix = MIXES[profile.id] || MIXES.residential;
  let h = 2166136261;
  for (const c of String(seed ?? profile.id)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  let roll = (h >>> 0) % mix.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [era, weight] of mix) { if (roll < weight) return ERAS[era]; roll -= weight; }
  return ERAS[mix[0][0]];
}

// Per-house variation INSIDE each era's documented rules: same FNV-1a hash
// family as buildingEra, so streaming replays rebuild the same house. The
// era identity stays primary; these are jitters, never a new vocabulary.
const ROOF_MATERIALS = Object.freeze({
  // Federation-era roofs read as terracotta tile; postwar veneers alternate
  // concrete tile and corrugated metal; weatherboard cottages are corrugated;
  // Melbourne Regional pairs long low concrete tile. All desaturated ACT tones.
  'tile-federation': Object.freeze([0x8f5a45, 0x9a664c]),
  'postwar-veneer': Object.freeze([0x6e6d67, 0x737975]),
  'weatherboard': Object.freeze([0x737975, 0x7a7f7b]),
  'melbourne-regional': Object.freeze([0x6b6a66, 0x75726b]),
  'international-modernist': Object.freeze([0x6e6d67]),
});
export function houseVariation(profile, era, seed) {
  let h = 2166136261;
  for (const c of String(seed ?? profile.id)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  const roll = n => { const r = (h >>> 0) % n; h = Math.imul(h, 16777619); return r; };
  const materials = ROOF_MATERIALS[era.era] || profile.roofs;
  // Wall hue jitter stays within the suburb profile palette: pick a profile
  // wall tone, then nudge brightness by at most 6% either way.
  const base = profile.walls[roll(profile.walls.length)];
  const brightness = 0.94 + roll(13) / 100;
  const jitter = hex => [16, 8, 0].map(shift => Math.round(Math.min(255, ((hex >> shift) & 255) * brightness)));
  const [wr, wg, wb] = jitter(base);
  return Object.freeze({
    wallColor: (wr << 16) | (wg << 8) | wb,
    roofColor: materials[roll(materials.length)],
    pitchFactor: 0.85 + roll(31) / 100, // documented +/-15% roof pitch
    porch: roll(10) < 4, // ~40% of houses gain an entry verandah
    windowFactor: 0.8 + roll(41) / 100, // window column count +/-20%
  });
}

export function suburbCharacter(map, x, z, building) {
  const district = String(building?.suburb || '').toLowerCase().replace(/\s/g, '');
  if (PROFILES[district]) return PROFILES[district];
  let selected = PROFILES.residential, nearest = Infinity;
  for (const anchor of map.landmarks || []) {
    const id = anchor.id === 'foreshore' ? 'kingston' : anchor.id === 'manuka' ? 'griffith' : anchor.id === 'telopea' ? 'barton' : anchor.id;
    const radius = id === 'kingston' ? 650 : id === 'narrabundah' ? 750 : id === 'redhill' ? 800 : id === 'griffith' ? 700 : id === 'barton' ? 500 : 0;
    const distance = Math.hypot(x - anchor.x, z - anchor.z);
    if (PROFILES[id] && distance < radius && distance < nearest) { selected = PROFILES[id]; nearest = distance; }
  }
  return selected;
}

// Rear ground is inferred from the actual footprint's farthest projection away
// from its public frontage. The caller must reject roads, paths, protected land,
// other footprints and other accepted gardens. No private boundary is asserted.
export function rearGarden(building, frontage, character, clear) {
  const { nx, nz } = frontage, tx = nz, tz = -nx;
  const points = building.points || [];
  if (points.length < 3) return null;
  const across = points.map(p => p[0] * tx + p[1] * tz);
  const rear = Math.max(...points.map(p => p[0] * nx + p[1] * nz));
  const width = Math.min(10, Math.max(...across) - Math.min(...across) - 1.5);
  if (width < 4) return null;
  const middle = (Math.min(...across) + Math.max(...across)) / 2;
  const depth = character.gardenDepth;
  const point = (u, v) => [tx * (middle + u) + nx * (rear + 1 + v), tz * (middle + u) + nz * (rear + 1 + v)];
  for (let u = -width / 2; u <= width / 2 + 0.01; u += width / 4) {
    for (let v = 0; v <= depth + 0.01; v += depth / 4) if (!clear(...point(u, v))) return null;
  }
  const corners = [point(-width / 2, 0), point(width / 2, 0), point(width / 2, depth), point(-width / 2, depth)];
  return { width, depth, corners, point };
}
