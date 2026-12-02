// Shader sources live in ./shaders/ as .vert/.frag/.glsl files; this module
// composes them via Vite ?raw imports and fills @TL@/@BOLD@/@GLYPH@ placeholders.
// Exports keep the same names the components already use.
import { DUR } from './timeline.js';
import brainVert from './shaders/brain.vert?raw';
import brainFrag from './shaders/brain.frag?raw';
import digitsVert from './shaders/digits.vert?raw';
import digitsFrag from './shaders/digits.frag?raw';
import occlusionVert from './shaders/occlusion.vert?raw';
import occlusionFrag from './shaders/occlusion.frag?raw';
import signalsVert from './shaders/signals.vert?raw';
import signalsFrag from './shaders/signals.frag?raw';
import bold from './shaders/bold.glsl?raw';
import glyph from './shaders/glyph.glsl?raw';

export { DUR, START, HOLD, MORPHS } from './timeline.js';

const TL = DUR.toFixed(2);
export const VS = brainVert.replaceAll('@TL@', TL);
export const FS = brainFrag.replaceAll('@GLYPH@', glyph);
export const VS_DIG = digitsVert
  .replaceAll('@BOLD@', bold)
  .replaceAll('@TL@', TL);
export const FS_DIG = digitsFrag.replaceAll('@GLYPH@', glyph);
export const VS_OCC = occlusionVert;
export const FS_OCC = occlusionFrag.replaceAll('@BOLD@', bold);
export const VS_LIT = signalsVert;
export const FS_LIT = signalsFrag;
