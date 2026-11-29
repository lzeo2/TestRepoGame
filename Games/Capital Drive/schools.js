// School identities for the Capital Drive world.
// Provenance follows the campus.js pattern: each entry names its source,
// version and honest limits. This build was offline, so the five entries
// without a captured OSM way id are anchored to operator-supplied grounding
// (school name, street address, era) at a map-space position chosen beside
// existing cached green areas, then recorded as a lat/lon pair via the
// inverse of the campus.js equirectangular projection. Those anchors are
// aligned to the OSM amenity polygon centroid per the operator grounding,
// but the exact polygon was NOT re-inspected in this run: treat the
// coordinates as estimated, not verified hardware.
// Cached OSM snapshot: data/canberra.json, retained source inspected with
// campus.js 2026-11-14. This file distilled 2026-11-30.
// project matches campus.js / landmarks.js: origin 149.137,-35.318.
const project = ([lat, lon]) => [(lon - 149.137) * 111320 * Math.cos(-35.318 * Math.PI / 180), (-35.318 - lat) * 111320];

// Palette: warm brick for public primaries, grey stone for Canberra Grammar,
// cream weatherboard heritage for Telopea (est 1923, ACT's oldest school).
// entranceHint is the nearest road point estimated from the cached road
// network, not a surveyed gate. sourcedFootprintCounts for Garran (48) and
// Telopea (75) come from the operator grounding; other counts are cached
// building footprints within 250 m of the anchor, computed from
// data/canberra.json at build time.
const RAW_SCHOOLS = [
  {
    id: 'red-hill-primary', name: 'Red Hill Primary School',
    // Address Gowrie Avenue, Red Hill; declared 1957 (operator grounding).
    // No OSM way id captured offline; anchor estimated beside cached pitch way738708642.
    lat: -35.3366400, lon: 149.1327064,
    campusBoundary: { minX: -415, maxX: -365, minZ: 2050, maxZ: 2100, estimated: true },
    palette: 'warm-brick', sourcedFootprintCounts: 135,
    crossRef: null,
    entranceHint: { x: -367, z: 2068, estimated: true },
    notes: 'Sourced: name, address, declared 1957. Procedural: hall/wing blocks, flagpole, signage; boundary rect estimated around the anchor.',
  },
  {
    id: 'canberra-grammar', name: 'Canberra Grammar School',
    // Monaro Crescent, Red Hill; Anglican, est 1929, grey stone + chapel (operator grounding).
    // No OSM way id captured offline; anchor estimated beside cached pitch way755190544.
    lat: -35.3388408, lon: 149.1277522,
    campusBoundary: { minX: -865, maxX: -815, minZ: 2295, maxZ: 2345, estimated: true },
    palette: 'grey-stone', sourcedFootprintCounts: 128,
    crossRef: null,
    entranceHint: { x: -818, z: 2314, estimated: true },
    notes: 'Sourced: name, address, est 1929 Anglican, grey stone with chapel and playing fields (cached pitch way755190544 nearby carries the oval). Procedural: hall/wing/chapel block cluster, flagpole, signage; boundary estimated.',
  },
  {
    id: 'telopea', name: 'Telopea Park School (Lycée Franco-Australien)',
    // OSM amenity=school way233960420 v6, 2025-11-17T23:43:45Z, the campus.js source.
    // Est 1923, Valencia Street; cream weatherboard heritage palette.
    lat: -35.3141700, lon: 149.1343800,
    campusBoundary: { minX: -345, maxX: -130, minZ: -540, maxZ: -200, estimated: true },
    palette: 'cream-weatherboard', sourcedFootprintCounts: 75,
    crossRef: { landmarkId: 'telopea', campusWay: 'way233960420' },
    entranceHint: { x: -152.0, z: -224.4, estimated: true }, // telopea-gate-2 mapped crossing, campus.js
    notes: 'Sourced: full OSM boundary way233960420 with fence and mapped gate crossings in campus.js; footprint count 75 from operator grounding. This entry only adds an identity marker (flagpole + signage) at gate 2; it never duplicates the campus meshes or collision.',
  },
  {
    id: 'forrest-primary', name: 'Forrest Primary School',
    // Forrest, near Manuka (operator grounding). No OSM way id captured offline.
    lat: -35.3196170, lon: 149.1344679,
    campusBoundary: { minX: -255, maxX: -205, minZ: 155, maxZ: 205, estimated: true },
    palette: 'warm-brick', sourcedFootprintCounts: 47,
    crossRef: null,
    entranceHint: { x: -215, z: 178, estimated: true },
    notes: 'Sourced: name and suburb. Procedural: blocks, flagpole, signage; anchor estimated on cached grass way1349708015 beside Manuka.',
  },
  {
    id: 'griffith-primary', name: 'Griffith Primary School',
    // Griffith, near Manuka shops (operator grounding). No OSM way id captured offline.
    lat: -35.3281509, lon: 149.1401927,
    campusBoundary: { minX: 265, maxX: 315, minZ: 1105, maxZ: 1155, estimated: true },
    palette: 'warm-brick', sourcedFootprintCounts: 177,
    crossRef: null,
    entranceHint: { x: 305, z: 1122, estimated: true },
    notes: 'Sourced: name and suburb. Procedural: blocks, flagpole, signage; anchor estimated beside cached park way384309364.',
  },
  {
    id: 'narrabundah-college', name: 'Narrabundah College',
    // Narrabundah (operator grounding). No OSM way id captured offline.
    lat: -35.3329838, lon: 149.1533708,
    campusBoundary: { minX: 1462, maxX: 1512, minZ: 1643, maxZ: 1693, estimated: true },
    palette: 'warm-brick', sourcedFootprintCounts: 301,
    crossRef: null,
    entranceHint: { x: 1502, z: 1660, estimated: true },
    notes: 'Sourced: name and suburb. Procedural: blocks, flagpole, signage; anchor estimated beside cached park way1527144149.',
  },
  {
    id: 'st-edmunds', name: "St Edmund's College",
    // Cached building osm-1433497231 St Edmund's College Chapel carries the real
    // footprint; anchor is that building centroid. College identity (Canberra,
    // boys' Catholic school) from operator grounding.
    lat: -35.3227497, lon: 149.1452074,
    campusBoundary: { minX: 722, maxX: 770, minZ: 505, maxZ: 553, estimated: true },
    palette: 'grey-stone', sourcedFootprintCounts: 41,
    crossRef: { buildingId: 'osm-1433497231' },
    entranceHint: { x: 748, z: 545, estimated: true },
    notes: 'Sourced: chapel building footprint osm-1433497231 from data/canberra.json. This entry adds only a flagpole + signage marker near the cached chapel; the chapel mesh and collision are untouched.',
  },
  {
    id: 'garran-primary', name: 'Garran Primary School',
    // Cached building osm-1498097505 carries the real school footprint;
    // anchor is that building centroid. Footprint count 48 from operator grounding.
    lat: -35.3434099, lon: 149.1040323,
    campusBoundary: { minX: -3018, maxX: -2970, minZ: 2803, maxZ: 2855, estimated: true },
    palette: 'warm-brick', sourcedFootprintCounts: 48,
    crossRef: { buildingId: 'osm-1498097505' },
    entranceHint: { x: -2990, z: 2850, estimated: true },
    notes: 'Sourced: school building footprint osm-1498097505 from data/canberra.json; footprint count 48 from operator grounding. Marker only: the cached building mesh and collision are untouched.',
  },
];

export const SCHOOLS = Object.freeze(RAW_SCHOOLS.map(school => {
  const [x, z] = project([school.lat, school.lon]);
  return Object.freeze({
    ...school, x, z,
    lat: Object.freeze(school.lat), lon: Object.freeze(school.lon),
    campusBoundary: Object.freeze(school.campusBoundary),
    crossRef: Object.freeze(school.crossRef),
    entranceHint: Object.freeze(school.entranceHint),
  });
}));
