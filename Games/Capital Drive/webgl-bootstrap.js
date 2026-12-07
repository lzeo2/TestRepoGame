// Ordered, independently probed rendering attempts for Capital Drive.
//
// School-managed Chromebooks refuse 3D inconsistently: getContext can return
// null, or a context whose draws never reach the framebuffer. A context object
// therefore proves nothing on its own; each attempt is health-probed by the
// caller before it is accepted.
//
// Order matters. The first rungs are the attribute set proven on the target
// hardware (minimal surface: no alpha, no preserved buffer, no desynchronized
// presentation) and keep the original power preference. Exotic variants come
// last so an ordinary machine never pays for them.

export const PROBE_SIZE = 32;

const minimal = Object.freeze({
  antialias: false,
  depth: true,
  stencil: false,
  alpha: false,
  preserveDrawingBuffer: false,
  failIfMajorPerformanceCaveat: false,
  powerPreference: 'default',
});

const variant = (extra) => Object.freeze({ ...minimal, ...extra });

export const WEBGL_ATTEMPTS = Object.freeze([
  // Proven rungs, in the original order.
  { id: 'webgl2-low-power', api: 'webgl2', kind: 'webgl2', attributes: variant({ powerPreference: 'low-power' }) },
  { id: 'webgl2-default', api: 'webgl2', kind: 'webgl2', attributes: variant({}) },
  { id: 'webgl1-default', api: 'webgl1', kind: 'webgl', attributes: variant({}) },
  { id: 'experimental-webgl', api: 'experimental-webgl', kind: 'experimental-webgl', attributes: variant({}) },
  // Surface variations a managed GPU policy may accept when the plain one is refused.
  { id: 'webgl2-high-performance', api: 'webgl2', kind: 'webgl2', attributes: variant({ powerPreference: 'high-performance' }) },
  { id: 'webgl2-alpha', api: 'webgl2', kind: 'webgl2', attributes: variant({ alpha: true, premultipliedAlpha: false }) },
  { id: 'webgl2-preserve', api: 'webgl2', kind: 'webgl2', attributes: variant({ preserveDrawingBuffer: true }) },
  { id: 'webgl2-stencil', api: 'webgl2', kind: 'webgl2', attributes: variant({ stencil: true }) },
  { id: 'webgl1-low-power', api: 'webgl1', kind: 'webgl', attributes: variant({ powerPreference: 'low-power' }) },
]);

export const OFFSCREEN_ATTEMPTS = Object.freeze([
  { id: 'offscreen-webgl2', api: 'offscreen-webgl2', kind: 'webgl2', attributes: variant({}), offscreen: true },
  { id: 'offscreen-webgl1', api: 'offscreen-webgl1', kind: 'webgl', attributes: variant({}), offscreen: true },
]);

/** Walk attempts until a canvas hands back a context. Failed attempts do not poison a canvas. */
export function resolveContext(canvas, attempts = WEBGL_ATTEMPTS) {
  if (!canvas || typeof canvas.getContext !== 'function') throw new TypeError('resolveContext needs a canvas.');
  if (!Array.isArray(attempts) || attempts.length === 0) throw new TypeError('resolveContext needs at least one attempt.');
  const failures = [];
  for (let index = 0; index < attempts.length; index++) {
    const attempt = attempts[index];
    try {
      const context = canvas.getContext(attempt.kind, { ...attempt.attributes });
      if (context) return { context, attempt, index, failures };
      failures.push(`${attempt.id}: unavailable`);
    } catch (error) {
      failures.push(`${attempt.id}: ${String(error?.message || error).slice(0, 120)}`);
    }
  }
  return { context: null, attempt: null, index: -1, failures };
}

/** Classify the probe readback: 'ok' (lit + unlit both drawn), 'partial', or 'blank'. */
export function classifyProbePixels(pixels, size = PROBE_SIZE) {
  if (!(pixels instanceof Uint8Array)) throw new TypeError('Probe pixels must be a Uint8Array.');
  if (!Number.isInteger(size) || size < 8 || pixels.length !== size * size * 4) {
    throw new TypeError('Probe pixels must match a square RGBA readback.');
  }
  const left = Math.floor(size * 0.4);
  const right = Math.ceil(size * 0.6);
  let basicPixels = 0;
  let litPixels = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      if (x < left && r > 60 && r > g * 1.6 + 20 && r > b * 1.6 + 20) basicPixels++;
      else if (x >= right && g > 60 && g > r * 1.6 + 20 && g > b * 1.6 + 20) litPixels++;
    }
  }
  const basic = basicPixels >= 16;
  const lit = litPixels >= 16;
  return basic && lit ? 'ok' : basic || lit ? 'partial' : 'blank';
}

/** True when the context reports a hardware GPU; false for a pure software rasteriser. */
export function hardwareRasterization(canvas) {
  if (!canvas || typeof canvas.getContext !== 'function') throw new TypeError('hardwareRasterization needs a canvas.');
  for (const kind of ['webgl2', 'webgl']) {
    try {
      const context = canvas.getContext(kind, { ...minimal, failIfMajorPerformanceCaveat: true });
      if (context) {
        context.getExtension('WEBGL_lose_context')?.loseContext();
        return 'hardware';
      }
    } catch {
      // try the next context kind
    }
  }
  return 'software-only';
}
