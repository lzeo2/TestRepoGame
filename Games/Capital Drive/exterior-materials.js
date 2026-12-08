// Original baked surface detail. Generated once, shared by every streamed chunk.
// The 1024px page is a 4x4 slot grid: kinds 0-3 are the original road-surface
// tiles and 4-6 hold facade tiles that each span two window bays (7m) by two
// storeys (6.4m) so baked windows repeat with per-window colour variation.
export const ROAD_TEXTURE_SIZE = 64;
export const SURFACE_TEXTURE_SIZE = 1024;
export const ATLAS_INSET = 8 / SURFACE_TEXTURE_SIZE;
export const ATLAS_SPAN = 240 / SURFACE_TEXTURE_SIZE;
const wrap = (n, size) => ((n % size) + size) % size;
const grain = (x, y) => {
  let n = Math.imul(x + 101, 374761393) ^ Math.imul(y + 719, 668265263);
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967295;
};
const byte = n => Math.max(0, Math.min(255, Math.round(n)));
export function createRoadPixels() {
  const pixels = new Uint8ClampedArray(ROAD_TEXTURE_SIZE ** 2 * 4);
  for (let y = 0; y < ROAD_TEXTURE_SIZE; y++) for (let x = 0; x < ROAD_TEXTURE_SIZE; x++) {
    // Fine aggregate rides on broad, low-contrast wear; no painted-on cracks.
    const fleck = grain(x, y), broad = Math.sin(x * Math.PI / 32) * Math.cos(y * Math.PI / 32);
    const tone = 233 + broad * 5 + (fleck - .5) * 24 + (fleck > .96 ? 10 : 0);
    const i = (y * ROAD_TEXTURE_SIZE + x) * 4;
    pixels[i] = byte(tone); pixels[i + 1] = byte(tone + 1); pixels[i + 2] = byte(tone + 2); pixels[i + 3] = 255;
  }
  return pixels;
}
export function createSurfacePixels() {
  const pixels = new Uint8ClampedArray(SURFACE_TEXTURE_SIZE ** 2 * 4);
  const slot = SURFACE_TEXTURE_SIZE / 4;
  for (let y = 0; y < SURFACE_TEXTURE_SIZE; y++) for (let x = 0; x < SURFACE_TEXTURE_SIZE; x++) {
    const kind = Math.floor(x / slot) + Math.floor(y / slot) * 4;
    const i = (y * SURFACE_TEXTURE_SIZE + x) * 4;
    // Unused slots only feed deep mip bleed: fill them flat and skip the noise.
    if (kind > 6) { pixels[i] = pixels[i + 1] = pixels[i + 2] = 238; pixels[i + 3] = 255; continue; }
    // Eight-pixel wrapped gutters preserve each tile through the first mip levels.
    const px = wrap(x % slot - 8, slot - 16), py = wrap(y % slot - 8, slot - 16);
    const noise = grain(px, py), coarse = grain(Math.floor(px / 12), Math.floor(py / 12));
    let tone, blue = 0;
    if (kind === 0) {
      const row = Math.floor(py / 16), bx = wrap(px + (row % 2) * 30, 240);
      const joint = py % 16 < 1 || bx % 60 < 1;
      const brick = grain(Math.floor(bx / 60), row);
      tone = joint ? 166 + noise * 9 : 218 + brick * 25 + (noise - .5) * 15;
      if (!joint && (py % 16 === 1 || bx % 60 === 1)) tone += 9;
    } else if (kind === 2) {
      const row = Math.floor(py / 30), tile = wrap(px + (row % 2) * 15, 240) % 30;
      tone = py % 30 < 2 ? 151 + noise * 10 : 216 + Math.cos(tile / 30 * Math.PI * 2) * 13 + (noise - .5) * 16;
      if (py % 30 === 2) tone += 12;
    } else if (kind >= 4 && kind <= 6) {
      // Facade tile: 240px spans two bays (120px each) by two storeys (120px
      // each). Residential windows sit inset in the bay with recess shading,
      // mullions and a protruding sill; commercial cells are a spandrel band at
      // the storey line over mullion-divided glazing. Wrap-periodic in 240.
      const ux = px % 120, uy = py % 120;
      if (kind === 6) {
        if (uy < 17) tone = 134 + noise * 9;
        else if (uy < 20) tone = 96 + noise * 7;
        else if (ux % 30 < 2) tone = 188 + noise * 9;
        else {
          const pane = grain(Math.floor(px / 30) + Math.floor(py / 120) * 9, 31);
          tone = 86 + pane * 20; blue = 20;
          if (uy < 24) tone -= 16;
        }
      } else {
        let base;
        if (kind === 4) {
          const row = Math.floor(py / 8), bx = wrap(px + (row % 2) * 12, 240);
          base = py % 8 < 1 || bx % 24 < 1 ? 170 + noise * 8 : 206 + grain(Math.floor(bx / 24), row) * 28 + (noise - .5) * 12;
        } else base = 237 + (noise - .5) * 8 + (coarse - .5) * 6;
        const winX = ux >= 34 && ux < 86, winY = uy >= 30 && uy < 88;
        if (winX && winY) {
          const pane = grain(Math.floor(px / 120) + Math.floor(py / 120) * 2 + 5, 47);
          tone = (kind === 4 ? 100 : 114) + pane * 18; blue = 16;
          if (uy < 34 || ux < 37 || ux >= 83) tone *= .78;
          if (kind === 4 ? Math.abs(ux - 59.5) < 1.5 || uy === 62 : uy === 62 || uy === 74) tone = 198;
        } else if (uy >= 88 && uy < 94 && ux >= 28 && ux < 92) tone = 227;
        else if (uy >= 94 && uy < 97 && ux >= 28 && ux < 92) tone = base * .62;
        else if (kind === 5 && ux >= 29 && ux < 91 && uy >= 25 && uy < 93) tone = 209 + noise * 6;
        else if (kind === 4 && winX && uy >= 26 && uy < 30) tone = base * .68;
        else tone = base;
      }
    } else {
      // Render and concrete retain a quiet mineral finish beneath vertex tints.
      tone = 238 + (noise - .5) * (kind === 1 ? 11 : 19) + (coarse - .5) * 9;
      if (noise < .025) tone -= 15;
    }
    pixels[i] = byte(tone); pixels[i + 1] = byte(tone + blue * .5); pixels[i + 2] = byte(tone + blue); pixels[i + 3] = 255;
  }
  return pixels;
}
