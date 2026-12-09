// Lazy loaders for Meta's packed data blobs. The blob files are side-effect
// scripts that populate window.HERO_CONSTELLATION_PARTS / window.BRAIN3D, so
// they must only be imported in the browser — dynamic import() keeps them out
// of the server bundle and code-splits them into on-demand chunks.
import { getHeroData, getBrain3D } from './decode.js';

let heroP = null;
export function loadHero() {
  heroP ??= Promise.all([
    import('./blobs/formations_0.js'),
    import('./blobs/formations_1.js'),
    import('./blobs/formations_2.js'),
    import('./blobs/formations_3.js'),
  ]).then(() => getHeroData());
  return heroP;
}

let brainP = null;
export function loadBrains() {
  brainP ??= Promise.all([
    import('./blobs/mesh.js'),
    import('./blobs/maps.js'),
  ]).then(() => getBrain3D());
  return brainP;
}
