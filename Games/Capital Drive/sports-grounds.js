// Named sports grounds distilled from data/canberra.json: every cached
// OSM area with type=pitch and a name (25 rows). x/z are the polygon
// centroid; halfX/halfZ are estimated from the cached polygon bounding box
// (centroid and bbox centre differ slightly; pole and fence rows sit on the
// bbox, documented as estimated). Distilled 2026-11-30.
// kinds: oval (grass field with floodlight towers), tennis (fenced courts),
// croquet, basketball, bowls, baseball, golf, cricket, military (Duntroon
// fields: goalposts only). Manuka Oval is rendered by landmarks-view.js and
// is deliberately absent here to avoid duplicate floodlights.
export const SPORTS_GROUNDS = Object.freeze([
  { id: '49016579', name: 'Main oval', x: -891.7, z: 1295.7, kind: 'oval', popHint: 'four floodlight towers' , halfX: 65.9, halfZ: 66.0 },
  { id: '1097156423', name: 'Main Oval', x: -905.8, z: 1295.5, kind: 'oval', popHint: 'four floodlight towers' , halfX: 44.6, halfZ: 61.3 },
  { id: '1572369663', name: 'Chapel Oval', x: -994.8, z: 1324.2, kind: 'oval', popHint: 'four floodlight towers' , halfX: 34.3, halfZ: 37.3 },
  { id: '1573503953', name: 'Primary oval', x: -1226.1, z: 1488.5, kind: 'oval', popHint: 'four floodlight towers' , halfX: 53.7, halfZ: 75.4 },
  { id: '291305124', name: 'Canberra Croquet Club', x: -1108.9, z: -1970.5, kind: 'croquet', popHint: 'low boundary hoops, no lights' , halfX: 40.2, halfZ: 21.2 },
  { id: '384623670', name: 'Basketball Courts', x: 967.0, z: 2249.7, kind: 'basketball', popHint: 'flat acrylic surface, no lights' , halfX: 24.4, halfZ: 24.1 },
  { id: '31511144', name: 'Kingston Oval', x: 504.8, z: 238.9, kind: 'oval', popHint: 'four floodlight towers' , halfX: 64.4, halfZ: 82.2 },
  { id: '964520697', name: 'Lonergan Oval', x: 586.5, z: 620.2, kind: 'oval', popHint: 'four floodlight towers' , halfX: 39.4, halfZ: 55.3 },
  { id: '964520698', name: "O'Brien Oval", x: 648.3, z: 634.7, kind: 'oval', popHint: 'four floodlight towers' , halfX: 40.0, halfZ: 55.1 },
  { id: '964520699', name: 'Watters Oval', x: 720.3, z: 653.1, kind: 'oval', popHint: 'four floodlight towers' , halfX: 37.4, halfZ: 53.6 },
  { id: '964520700', name: 'Standen Oval', x: 782.7, z: 686.7, kind: 'oval', popHint: 'four floodlight towers' , halfX: 28.5, halfZ: 46.8 },
  { id: '207992982', name: 'Senate Tennis Courts', x: -797.8, z: -1790.3, kind: 'tennis', popHint: 'low chain fence + windscreen backdrops' , halfX: 25.7, halfZ: 25.8 },
  { id: '1199689298', name: 'Tennis Court 1', x: -600.3, z: -1644.4, kind: 'tennis', popHint: 'low chain fence + windscreen backdrops' , halfX: 17.9, halfZ: 19.9 },
  { id: '1199689299', name: 'Tennis Court 2', x: -585.7, z: -1633.8, kind: 'tennis', popHint: 'low chain fence + windscreen backdrops' , halfX: 18.0, halfZ: 20.0 },
  { id: '1199689300', name: 'Tennis Court 3', x: -571.2, z: -1623.1, kind: 'tennis', popHint: 'low chain fence + windscreen backdrops' , halfX: 18.0, halfZ: 19.9 },
  { id: '1199689301', name: 'House of Representatives Courts', x: -582.8, z: -1629.6, kind: 'tennis', popHint: 'low chain fence + windscreen backdrops' , halfX: 32.5, halfZ: 30.6 },
  { id: '1200015315', name: 'Bowling Green', x: -560.1, z: -1687.6, kind: 'bowls', popHint: 'low level boundary, no lights' , halfX: 26.1, halfZ: 26.1 },
  { id: '22954701', name: 'Narrabundah Ballpark', x: 1660.6, z: 2312.0, kind: 'baseball', popHint: 'backstop fencing shape suggested, no lights' , halfX: 72.3, halfZ: 64.7 },
  { id: '53634896', name: 'Canberra International Golf Centre - Driving Range', x: 1766.9, z: 2503.2, kind: 'golf', popHint: 'open fairway marker only, no lights' , halfX: 153.3, halfZ: 72.8 },
  { id: '53634919', name: "Canberra International Golf Centre - Pitch 'n' Putt", x: 1678.7, z: 2580.5, kind: 'golf', popHint: 'open fairway marker only, no lights' , halfX: 196.1, halfZ: 99.9 },
  { id: '1434326379', name: 'Narrabundah Cricket Nets', x: 2079.7, z: 1502.2, kind: 'cricket', popHint: 'net enclosure implied by cached polygon, no lights' , halfX: 8.9, halfZ: 11.7 },
  { id: '22495046', name: 'Scheyville Oval', x: 3360.5, z: -2291.1, kind: 'military', popHint: 'simple goalposts only, Duntroon cluster' , halfX: 76.4, halfZ: 89.9 },
  { id: '22495050', name: 'Kapyong Field', x: 3206.3, z: -2179.6, kind: 'military', popHint: 'simple goalposts only, Duntroon cluster' , halfX: 66.7, halfZ: 66.7 },
  { id: '22495051', name: 'Gallipoli Field', x: 3279.6, z: -2093.4, kind: 'military', popHint: 'simple goalposts only, Duntroon cluster' , halfX: 47.4, halfZ: 58.8 },
  { id: '22495054', name: 'Long Tan Field', x: 3350.8, z: -2020.4, kind: 'military', popHint: 'simple goalposts only, Duntroon cluster' , halfX: 46.9, halfZ: 58.0 },
].map(ground => Object.freeze(ground)));
