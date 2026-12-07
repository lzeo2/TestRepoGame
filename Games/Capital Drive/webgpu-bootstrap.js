// WebGPU capability probe for Capital Drive.
// This is intentionally detection-only: the checked-in Three.js r160 classic
// build has no WebGPURenderer, so a device is never claimed as usable here.
const WEBGPU_TIMEOUT_MS = 3000;

export async function detectWebGPU({navigatorObject = globalThis.navigator, timeoutMs = WEBGPU_TIMEOUT_MS} = {}) {
  if (!navigatorObject || !('gpu' in navigatorObject)) {
    return { status: 'unavailable', reason: 'no-navigator-gpu' };
  }
  let adapter;
  try {
    adapter = await withTimeout(navigatorObject.gpu.requestAdapter(), timeoutMs);
  } catch (error) {
    return { status: 'adapter-error', reason: 'adapter-request-threw', error: message(error) };
  }
  if (!adapter) return { status: 'adapter-refused', reason: 'adapter-null' };
  try {
    await withTimeout(adapter.requestDevice(), timeoutMs);
  } catch (error) {
    return { status: 'device-error', reason: 'device-request-threw', error: message(error) };
  }
  return { status: 'detected-no-renderer', reason: 'no-vendored-webgpu-renderer' };
}

function message(error) { return String(error?.message || error || 'unknown error').slice(0, 160); }
function withTimeout(promise, timeoutMs) {
  return Promise.race([
    Promise.resolve(promise),
    new Promise((_, reject) => setTimeout(() => reject(new Error('timed out')), timeoutMs)),
  ]);
}
