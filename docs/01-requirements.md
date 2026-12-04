# 01 — Requirements

## Functional requirements

- **FR-1** Render a recognizable brain shape from `public/brain.glb`
  vertex positions.
- **FR-2** Draw all particles in one call: `InstancedMesh` +
  `ShaderMaterial` (icosahedron detail 0).
- **FR-3** Pointer proximity swells and spins particles via `uPointer`,
  `uHover` uniforms; idle motion via `uTime`; slow whole-cloud rotation.
- **FR-4** Camera parallax follows the pointer.
- **FR-5** Control pill offers particle counts 10k / 100k / 1M; switching
  remounts the scene (`key={particleCount}`).
- **FR-6** Keyboard controls scoped to `hot`: arrows orbit
  (`userYaw`/`userPitch`, pitch clamped ±1.2 rad), Space toggles the RAF
  loop, `H` toggles the head sphere.
- **FR-7** `prefers-reduced-motion` renders a single static frame — no
  RAF loop.
- **FR-8** Graceful no-op if WebGL or the model fails to load.

## Non-functional requirements

- **NFR-1** `brain.glb` stays the only binary asset and under 100 KB.
- **NFR-2** `BrainCanvas` stays dependency-light — three.js only; no
  `three-instanced-uniforms-mesh`, no glslify, no gsap; shaders are
  inline template strings.
- **NFR-3** Fully static export — no server features or API routes.
