# 04 — Architecture

- **`packages/landing`** — the only package. Next.js 16 App Router static
  export (`output: "export"`), `basePath`/`assetPrefix` `/brain.three.js`
  in production.
- **`src/components/organisms/BrainCanvas.tsx`** — the entire effect: a
  client component owning the WebGL scene.
- **`src/components/molecules/`** — shared Navbar/Hero/Features/CTA/
  Footer/SectionHead/Terminal/ThemeToggle, byte-identical across
  `hieudoanm/*` landing repos; content via props only.
- **`public/brain.glb`** — the single binary asset (<100 KB), loaded via
  `GLTFLoader`.
- **`assets/`** — canonical branding SVGs + `svg-to-png.sh` /
  `sync-assets.sh` rasterisers.

## Render pipeline

`brain.glb` → `GLTFLoader` → hide source mesh → `sampleSurface()`
area-weighted triangle sampler → `InstancedMesh` (`IcosahedronGeometry`
detail 0) with per-instance `InstancedBufferAttribute`s (`aRotation`,
`aSize`, `aColor`) → one draw call via custom `ShaderMaterial`.

Pointer tracking uses `Raycaster` against the hidden brain mesh;
`uPointer` is the hit point in `points` local space (`worldToLocal`
matters — the mesh rotates). The hidden raycast mesh and head sphere
mirror the particle rotation each frame.
