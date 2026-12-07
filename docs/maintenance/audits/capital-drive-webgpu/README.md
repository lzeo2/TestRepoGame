# Capital Drive WebGPU fallback audit

## Scope

Capital Drive keeps its proven WebGL ladder first. WebGPU is an additional,
detection-only route for the two cases where WebGL cannot produce a usable
frame: a blank probe or complete WebGL context failure.

## WebGPU behavior

`Games/Capital Drive/webgpu-bootstrap.js` performs the required feature check:

1. No `navigator.gpu` is recorded as `no-navigator-gpu` (`unavailable`).
2. A null adapter is recorded as `adapter-refused`.
3. An exception or timeout from `requestAdapter()` is recorded as
   `adapter-error`.
4. An exception or timeout from `requestDevice()` is recorded as
   `device-error`.
5. A successfully requested device is recorded as `detected-no-renderer`.

The last state is deliberately not treated as a rendering success. Three.js
r160's checked-in `three.module.js` is the classic WebGL build and this change
does not hand-write a WebGPU renderer or vendor an unverified artifact. The
existing compatibility renderer remains the final fallback, so the start
button cannot dead-end. Each probe is bounded by a 3 second timeout.

## Rung order

1. WebGL2 low-power
2. WebGL2 default
3. WebGL1
4. `experimental-webgl`
5. Probe the WebGL framebuffer. `ok` keeps normal 3D; `partial` keeps the
   existing flat-material rescue; `blank` keeps the existing reduced-detail
   3D fallback and also probes WebGPU.
6. If all WebGL context attempts fail, probe WebGPU and then use the existing
   2D compatibility renderer.

WebGPU diagnostics are shown in the existing Graphics status surface. The
three failure classes remain distinguishable in `capitalDriveSnapshot()`'s
rendering diagnostics through the recorded `webgpu` status and reason.

## Provenance and testing limits

No WebGPU build was vendored. There is therefore no third-party artifact
provenance to claim. This path was not hardware-tested on a WebGPU-capable
machine; the local Chromium/Pi environment is expected to use software WebGL
and may have no WebGPU. The detection module is dependency-free and preserves
offline startup.
