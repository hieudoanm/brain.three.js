# 02 — Features

- **Particle brain** — GLB mesh surface-sampled into instanced particles;
  pointer ripple, idle pulse, orbit controls, glass head sphere.
- **Particle count selector** — 10k / 100k / 1M presets; rebuilds the
  WebGL scene on switch.
- **Play/pause** — Space freezes `uTime` and the shader pulse while
  manual rotation stays responsive.
- **Head toggle** — `H` shows/hides the fresnel + grid `ShaderMaterial`
  sphere shell over the particles.
- **Reduced motion** — single static frame for
  `prefers-reduced-motion` users.
- **Marketing page** — shared Navbar/Hero/Features/CTA/Footer molecules
  with repo-specific copy.
