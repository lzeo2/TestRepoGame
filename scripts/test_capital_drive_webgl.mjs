import assert from 'node:assert/strict';
import {WEBGL_ATTEMPTS,OFFSCREEN_ATTEMPTS,resolveContext,classifyProbePixels,PROBE_SIZE} from '../Games/Capital Drive/webgl-bootstrap.js';

// The proven rungs must stay first, in their original order, or a normal machine
// pays for exotic context variants it does not need.
assert.equal(WEBGL_ATTEMPTS[0].id, 'webgl2-low-power');
assert.equal(WEBGL_ATTEMPTS[1].id, 'webgl2-default');
assert.equal(WEBGL_ATTEMPTS[2].id, 'webgl1-default');
assert.equal(WEBGL_ATTEMPTS[3].id, 'experimental-webgl');
assert.equal(OFFSCREEN_ATTEMPTS.length, 2);

// Every attempt asks for a real 3D surface and never opts into a performance caveat.
for (const attempt of [...WEBGL_ATTEMPTS, ...OFFSCREEN_ATTEMPTS]) {
  assert.equal(attempt.attributes.depth, true);
  assert.equal(attempt.attributes.failIfMajorPerformanceCaveat, false);
  assert.equal(attempt.attributes.desynchronized, undefined, 'desynchronized hangs some managed GPUs');
}
assert.ok(!WEBGL_ATTEMPTS.some((a) => a.attributes.antialias), 'antialias stays off everywhere');

// A canvas that refuses everything reports every failure and no winner.
const refusing = { getContext: () => null };
const none = resolveContext(refusing);
assert.equal(none.context, null);
assert.equal(none.failures.length, WEBGL_ATTEMPTS.length);

// A throwing context is a failure, not a crash.
const throwing = { getContext: () => { throw new Error('blocked by policy'); } };
assert.equal(resolveContext(throwing).context, null);

// The first working kind wins with its own attributes attached.
const capable = { getContext(kind, attrs) { return kind === 'webgl2' ? { kind, attrs } : null; } };
const win = resolveContext(capable);
assert.equal(win.attempt.id, 'webgl2-low-power');
assert.equal(win.context.attrs.powerPreference, 'low-power');

// Probe classification: lit + unlit = ok, one of them = partial, neither = blank.
const plane = (pixels, size, xFrom, xTo, [r, g, b]) => {
  for (let y = 0; y < size; y++) {
    for (let x = xFrom; x < xTo; x++) {
      const i = (y * size + x) * 4;
      pixels[i] = r; pixels[i + 1] = g; pixels[i + 2] = b; pixels[i + 3] = 255;
    }
  }
};
const healthy = new Uint8Array(PROBE_SIZE * PROBE_SIZE * 4);
plane(healthy, PROBE_SIZE, 0, 12, [220, 30, 25]);
plane(healthy, PROBE_SIZE, 20, PROBE_SIZE, [30, 210, 40]);
assert.equal(classifyProbePixels(healthy), 'ok');

const partial = new Uint8Array(healthy.length);
plane(partial, PROBE_SIZE, 0, 12, [220, 30, 25]);
assert.equal(classifyProbePixels(partial), 'partial');
assert.equal(classifyProbePixels(new Uint8Array(healthy.length)), 'blank');

assert.throws(() => classifyProbePixels([1, 2, 3, 4]), TypeError);
assert.throws(() => resolveContext(null), TypeError);

console.log(`PASS Capital Drive rendering matrix: ${WEBGL_ATTEMPTS.length} DOM attempts + ${OFFSCREEN_ATTEMPTS.length} OffscreenCanvas attempts, health classification, bounded failure handling.`);
