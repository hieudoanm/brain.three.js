# 05 — Data Model

All scene state lives inside `BrainCanvas`/`BrainCanvasView` — there is no
external store.

- **Per-instance attributes** (`InstancedBufferAttribute` on the particle
  geometry): `aRotation`, `aSize`, `aColor`.
- **Uniforms**: `uPointer` (hit point, local space), `uHover`, `uTime`.
- **Component state**: `particleCount` (10k/100k/1M, remounts via `key`),
  `playing` (RAF loop on/off), `headOn` (head sphere visibility),
  `userYaw`/`userPitch` (orbit, pitch clamped ±1.2 rad).
- **Derived geometry**: head sphere radius = GLB `boundingSphere.radius *
  1.04`, center baked in via `translate`.
- **Constants**: `PARTICLE_COUNTS`, `BRAIN_MODEL_URL` at the top of
  `BrainCanvas.tsx`.
