# brain.three.js — spec

## Product

A small open-source library of Three.js brain visualizations plus a landing
site that demonstrates them. First effect: the particle brain — a GLB mesh
exploded into instanced particles with a pointer-reactive GLSL vertex shader.

## Requirements

- Render a recognizable brain shape from `brain.glb` vertex positions.
- One draw call for all particles (`InstancedMesh` + `ShaderMaterial`).
- Pointer proximity swells/spins particles (`uPointer`, `uHover` uniforms).
- Idle motion via `uTime`; slow whole-cloud rotation.
- Camera parallax follows the pointer.
- `prefers-reduced-motion` renders a single static frame.
- Graceful no-op if WebGL or the model fails.

## Non-goals (for now)

- No npm package / build pipeline for the component — it lives in the landing
  app until a second consumer appears.
- No post-processing, no external data fetching, no accounts.

## References

- bytezpro/threejs-brain-animation (MIT) — original technique
- SahilK-027/Digital-Brain, SalAkBuK/hive-mind, ai-brain-3d — similar works
