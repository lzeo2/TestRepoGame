# Capital Drive school-WebGL audit (2026-12-06)

Source scope: `Games/Capital Drive/` (catalog 245), branch
`feat/wings-boat-integration`. No other game was touched and nothing was pushed.
Branch note: this directory is **untracked on this branch** but tracked in
`origin/main` (253 blobs); every Capital Drive file here is byte-identical to
`origin/main` apart from the edits listed below.

## Reported symptoms

1. **White screen** on school Chromebooks.
2. **Everything black except a few untextured landmark meshes** (Manuka Oval,
   Glassworks) on the same machines, while other WebGL test sites work.

## Root-cause theory

**White screen.** `boot()` treated a returned context object as proof that
rendering works. A crippled GPU can hand back a context whose draws never reach
the framebuffer, or lose the GPU process mid-load. The scene then shows only
`scene.background` (`0xa9c9d5`), which is the pale sky wash that reads as a white
page. Nothing in the old code could tell "context exists" from "context paints".

**Black scene with a few solid meshes.** The city's materials are almost all lit
(`MeshLambertMaterial`/`MeshStandardMaterial`) and several are patched at compile
time via `onBeforeCompile`: the landmark grain (`landmarks-view.js`), the parked
car paint mask (`parked-cars-view.js`), the canopy normal fix and the surface
atlas (`world-view.js`). A driver that compiles the tiny unlit programs but drops
or fails the larger lighting/patched programs leaves exactly what was reported:
flat landmark batches and shadows survive, the road, terrain, buildings, trees and
traffic do not. Textures are not the cause: the only network texture
(`assets/canopy-clusters.png`) already had a `.catch(() => null)` and a
`foliageTexture === null` fallback, and the road/surface maps are generated
`CanvasTexture`s that cannot fail to load.

Both symptoms share one defect: **no verification that a frame actually contains
anything**, and **no cheaper ladder** to fall back on before giving up.

## What changed

| File | Change |
| --- | --- |
| `Games/Capital Drive/webgl-bootstrap.js` | Dependency-free ordered matrix: 7 WebGL2 attribute variants, WebGL1 and experimental variants, plus 4 OffscreenCanvas variants; independent failure capture and health classification. |
| `Games/Capital Drive/script.js` | Matrix boot with max 12 attempts, sticky localStorage winner, per-attempt probe, OffscreenCanvas-to-2D blit, WebGPU diagnostic fallback, and recorded attempt reasons. |
| `Games/Capital Drive/world-view.js` | `flatLighting` world option (unlit vertex-coloured batches, no atlas/grain patches, no canopy cards, no `MeshStandardMaterial`) so streamed chunks inherit the flat path instead of re-introducing broken materials. |
| `Games/Capital Drive/index.html`, `style.css` | One `#graphics-note` status paragraph under the Graphics selector. |
| `Games/Capital Drive/SCHOOL-WEBGL-NOTES.md` | The reader-facing notes: `chrome://gpu` meanings, WebGL1 vs WebGL2, session vs managed-policy blocks, when SwiftShader is usable, how the quality ladder interacts. |
| `scripts/test_capital_drive_webgl.mjs` | Node regression for the ladder and the probe classifier. |

Nothing was added to the trusted-input boundaries, no new runtime dependency or
remote request was introduced, and `renderProfile`, the quality selector and the
graphics-test ladder keep their existing behaviour.

## Rendering resilience matrix

The boot budget is twelve attempts. WebGL2 attribute variants run first, followed by WebGL1 and experimental WebGL; each context is independently rendered and read back before it can win. If DOM WebGL is unavailable, OffscreenCanvas WebGL2/WebGL1 attempts render into an offscreen canvas and blit to the visible 2D canvas. WebGPU is probed only for diagnostics because the vendored Three.js build has no WebGPURenderer. A successful signature is sticky per origin and is cleared when its later health probe fails. Failure reasons are exposed in `capitalDriveSnapshot().rendering.attempts` and the Graphics panel.

Failure modes covered: policy-refused contexts, thrown context creation, blank/dead framebuffers, partial lit-shader output, missing OffscreenCanvas, software-only rasterisation, and WebGPU adapter/device success without a renderer.


1. `webgl2` `low-power` -> 4. `experimental-webgl`, all with `antialias:false`,
   `stencil:false`, `alpha:false`, `depth:true`,
   `failIfMajorPerformanceCaveat:false`. Depth is deliberately never disabled: a
   3D city without a depth buffer draws in submission order.
2. GPU health probe: three renders of a flat-colour square plus a lit square into
   a 32x32 render target, then `readPixels` and `classifyProbePixels`.
   - `ok` and a first-rung context: no change.
   - `partial` (lit path dropped): degraded 3D **and** flat colours.
   - `blank`/`error`, or a context that only answered a later rung: degraded 3D.
   - Degraded 3D means: Performance profile, no fog, no rain/atmosphere, no cloud
     skyline, no neighbourhood or local-detail streaming, `setPixelRatio(1)`,
     640x360 canvas scale.
3. `webglcontextcreationerror` message, GL console warnings and a first-three-frame
   canvas readback are recorded; an all-background canvas lowers the profile and
   updates the `Graphics:` line.
4. The 2D compatibility renderer runs **only** when all four 3D attempts fail, and
   then the start panel says so in the `Graphics:` line.

## Verification

```
node --check "Games/Capital Drive/script.js"        # OK
node --check "Games/Capital Drive/world-view.js"    # OK
node --check "Games/Capital Drive/webgl-bootstrap.js" # OK
node scripts/test_capital_drive_webgl.mjs
  PASS Capital Drive WebGL ladder: 4 minimal rungs, first-hit reporting, and
  ok/partial/blank probe classification. Synthetic pixels only; no GPU claim.
```

Browser runs: `python3 -m http.server 8123` in the repo root (terminated after),
Playwright Chromium pinned to `/usr/bin/chromium`, no browser download, launch
`--use-gl=swiftshader --enable-unsafe-swiftshader --no-sandbox`, viewport
1024x600, `http://localhost:8123/Games/Capital%20Drive/index.html`.

Forced-failure paths use `page.add_init_script` stubs, so no repository file was
modified to test them:

- **no-webgl**: `HTMLCanvasElement.prototype.getContext` returns `null` for every
  `webgl` kind.
- **dead-framebuffer**: `readPixels` returns zeros (draws never reach any
  framebuffer).
- **unlit-shaders**: only the unlit half of a readback survives (the reported
  black-scene failure).

### Results (`summary.json`)

| Scenario | mode | probe | attempt | degraded | flat | Result |
| --- | --- | --- | --- | --- | --- | --- |
| normal | `full` | `ok` | `webgl2-low-power` | no | no | City renders, tutorial, minimap, 3 FPS on SwiftShader |
| no-webgl | `2d` | `none` | `none` | no | no | 2D map view, `Graphics:` line explains 3D was blocked, footer marks `2D map` |
| dead-framebuffer | `degraded` | `blank` | `webgl2-low-power` | yes | no | Full low-detail 3D city, fog removed |
| unlit-shaders | `degraded-flat` | `partial` | `webgl2-low-power` | yes | yes | Full city in flat vertex colours |

All four scenarios completed with no page errors and no console errors from the
game modules.

### Screenshots

- `normal-start-panel.png`, `normal-play.png` - normal 3D path.
- `no-webgl-start-panel.png`, `no-webgl-play.png` - all-3D-blocked path and its
  status line.
- `dead-framebuffer-play.png` - context that paints nothing still gets 3D.
- `unlit-shaders-play.png` - flat-colour rescue of the black-scene report.

## Findings and limits

- **This is not proof on a school device.** Every run used SwiftShader in
  headless Chromium. The probe and the paths it switches are exercised, but no
  managed Chromebook, driver blocklist or school policy was available here.
- **Pre-existing branch staleness.** On this branch the working tree carries
  older `assets/car-arcade/fleet.js` (no `CAPITAL_BY_ID`) and
  `assets/car-arcade/models.js` than `origin/main`, so Capital Drive cannot boot
  from this tree at all (`SyntaxError: does not provide an export named
  'CAPITAL_BY_ID'`). The capture harness served the `origin/main` bytes for those
  two paths via request interception; the repository was not modified and those
  files were not committed. Merging this branch onto `origin/main` removes the
  problem.
- **`check_maintenance_docs.py` cannot run on this branch**: its first assertion
  refuses to validate while `Games` differs from `HEAD`, and the only such path is
  the pre-existing modified `Games/Ovo/dimensions_qa_v3/media/above the rainfall
  intro.ogg`, which is outside this task's scope. `python3 -B
  scripts/check_maintenance_docs.py` therefore exits on `AssertionError: Commit
  inspected source changes before validating its inventory.`
- **Manual section pending.** The upstream manual
  `docs/maintenance/games/245-capital-drive.md` exists in `origin/main` but not in
  this branch's checkout, so it was not edited here. When this work reaches
  `main`, add a `## School WebGL hardening - 6 December 2026` section recording:
  the ladder order, the probe states (`ok`/`partial`/`blank`/`canvas-empty`), the
  degraded gates (fog, atmosphere, skyline, neighbourhood, local details, civic
  extras), `flatLighting` in `world-view.js`, the `Graphics:` note element, and
  `scripts/test_capital_drive_webgl.mjs`.
- Disk: capture set is 1.3 MB (`df` delta for the whole run was 0.3 MB of page
  cache plus the PNGs); root filesystem had ~2.7 GB free before and after.

## Re-running the capture

The harness lived in `/tmp` and is not committed: it needs the pinned Chromium
and the origin/main interception described above. The three stub scripts, the
launch flags and the scenario list are reproduced in this README, and
`summary.json` keeps the machine-readable result of the committed run.
