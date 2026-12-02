// Data loading + binary decoding, ported from references/hero.js and references/brain3d.js.
// The packed blobs live in references/*.js which assign window.BRAIN3D / window.HERO_CONSTELLATION_PARTS.

const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',
  V64 = new Uint8Array(128),
  TYPED = { b: Int8Array, B: Uint8Array, h: Int16Array, H: Uint16Array };
[...A64].forEach((c, i) => (V64[c.charCodeAt(0)] = i));

// hero.js varint+zigzag+delta codec -> ArrayBuffer
export function unpackHero([codec, type, n, s, txt]) {
  const a = new TYPED[type](n);
  let k = 0;
  if (codec === 'b') {
    const b = atob(txt.replace(/-/g, '+').replace(/_/g, '/')),
      u = new Uint8Array(a.buffer);
    for (; k < b.length && k < u.length; k++) u[k] = b.charCodeAt(k);
    if (b.length !== u.length)
      throw new Error('hero: geometry array of the wrong size');
    return a.buffer;
  }
  for (let i = 0; i < txt.length && k <= n; k++) {
    let x = 0,
      m = 1,
      c;
    do {
      c = V64[txt.charCodeAt(i++)];
      x += (c & 31) * m;
      m *= 32;
    } while (c & 32);
    a[k] = (x & 1 ? -(x + 1) / 2 : x / 2) + (s && k >= s ? a[k - s] : 0);
  }
  if (k !== n) throw new Error('hero: geometry array of the wrong size');
  return a.buffer;
}

let heroCache = null;
export function getHeroData() {
  if (heroCache) return heroCache;
  const parts = window.HERO_CONSTELLATION_PARTS;
  if (!parts || !parts.length) return null;
  const D = JSON.parse(parts.join(''));
  D.bin = D.bin.map(unpackHero);
  return (heroCache = D);
}

// brain3d.js base64url -> ArrayBuffer
export function raw(s) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')),
    u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u.buffer;
}

export const getBrain3D = () => window.BRAIN3D || null;
