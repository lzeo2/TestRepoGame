// Shared desaturated ACT street tones. Every street-level feature pulls from
// here so the world reads as one climate palette, not per-feature accents.
// Values are hex ints consumed by THREE.Color and vertex-color batches.
export const STREET_PALETTE = Object.freeze({
  // Worn road paint: never pure white under any light.
  paint: 0xd8d8d2,
  // Ground surfaces.
  asphalt: 0x555654,
  kerb: 0xd5d0c2,
  gravel: 0x8b857a,
  // Built fabric.
  render: 0xd5c9af,
  roof: 0x8e5643,
  // Signage base boards: muted, not billboard white.
  signage: 0xe6e2d2,
  // Steel and timber used by street furniture and fences.
  steel: 0x8a8f90,
  timber: 0xb9ac96,
});
