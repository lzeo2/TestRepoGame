import { roadProfile } from './road-network.js';

// Signalised pedestrian crossings painted from the surveyed OSM nodes in
// traffic-signals.json. Only the node positions are source truth; stripe
// widths, gaps and overhang are presentation estimates below.
export const ZEBRA_LIMITS = Object.freeze({
  maxSources: 151, searchRadius: 25, stripeWidth: .55, stripeGap: .55, overhang: .6,
  minStripes: 5, maxStripes: 7, maxInstances: 151 * 7, maxDrawCalls: 2,
});

// Crossings belong on urban streets: signal nodes tied to a motorway or trunk
// carriageway resolve to the shared urban approach instead, and freeway-ramp
// signals with no urban street nearby are skipped outright.
const ARTERIAL = /^(motorway|trunk)(?:_link)?$/;

export function collectZebraCrossings(signals, roads) {
  const source = signals?.version === 1 && Array.isArray(signals.signals) ? signals.signals : [];
  const usable = (Array.isArray(roads) ? roads : [])
    .filter(road => road.points?.length > 1 && !ARTERIAL.test(road.type || ''));
  const crossings = [];
  for (const signal of source) {
    if (signal?.tags?.highway !== 'traffic_signals' || signal.tags.crossing !== 'traffic_signals') continue;
    if (![signal.x, signal.z].every(Number.isFinite)) continue;
    let best = Infinity, hit = null;
    for (const road of usable) {
      const points = road.points;
      for (let i = 1; i < points.length; i++) {
        const [ax, az] = points[i - 1], [bx, bz] = points[i];
        const dx = bx - ax, dz = bz - az, span = dx * dx + dz * dz;
        if (!span) continue;
        const t = Math.max(0, Math.min(1, ((signal.x - ax) * dx + (signal.z - az) * dz) / span));
        const distance = Math.hypot(signal.x - ax - dx * t, signal.z - az - dz * t);
        if (distance < best) {
          const length = Math.sqrt(span);
          best = distance;
          hit = { x: ax + dx * t, z: az + dz * t, dx: dx / length, dz: dz / length, road };
        }
      }
    }
    if (!hit || best > ZEBRA_LIMITS.searchRadius) continue;
    const { driveWidth } = roadProfile(hit.road);
    const count = Math.max(ZEBRA_LIMITS.minStripes, Math.min(ZEBRA_LIMITS.maxStripes,
      5 + Math.round((driveWidth - 6) / 3)));
    crossings.push(Object.freeze({
      id: `zebra:${signal.id}`, sourceId: signal.sourceId || `node/${signal.id}`,
      x: hit.x, z: hit.z, roadId: String(hit.road.id),
      roadYaw: Math.atan2(hit.dx, hit.dz), driveWidth, count,
    }));
  }
  crossings.sort((a, b) => a.id.localeCompare(b.id));
  return Object.freeze(crossings);
}
