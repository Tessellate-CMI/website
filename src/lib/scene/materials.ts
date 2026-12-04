// The scene's materials, all drawn in the key art's style. The code is in
// ./materials/: the toon shader most things use (toon.ts, its GLSL in glsl/),
// the ink round things (ink-lines.ts), the tees' cloth, the logo's halo, and
// the uniforms they all share (uniforms.ts).
export { BLOCKS } from './materials/glsl/blocks.ts';
export { INK_ALPHA } from './materials/glsl/ink.ts';
export { TOON_SOFT } from './materials/glsl/toon-fragment.ts';
export * from './materials/uniforms.ts';
export { toonMaterial, type ToonOptions } from './materials/toon.ts';
export { hullMaterial, lineMaterial } from './materials/ink-lines.ts';
export { clothMaterial } from './materials/cloth.ts';
export { haloMaterial } from './materials/halo.ts';
