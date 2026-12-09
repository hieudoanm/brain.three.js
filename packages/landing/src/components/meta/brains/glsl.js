// Shader sources live in ./shaders/ (ported verbatim from references/brain3d.js,
// precision lines stripped: three.js supplies them). Same export names as before.
import surfaceVert from './shaders/surface.vert?raw';
import surfaceFrag from './shaders/surface.frag?raw';
import pointsVert from './shaders/points.vert?raw';
import pointsFrag from './shaders/points.frag?raw';

export const VS_SURF = surfaceVert;
export const FS_SURF = surfaceFrag;
export const VS_PT = pointsVert;
export const FS_PT = pointsFrag;
