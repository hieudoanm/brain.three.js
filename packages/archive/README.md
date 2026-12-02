> **Archived** — frozen snapshot of the previous landing demo. See
> `packages/landing` for the live site.

# @brain/archive

Static landing site for
[brain.three.js](https://hieudoanm.github.io/brain.three.js/) — showcases the
interactive Three.js brain visualization (`BrainCanvas`).

Next.js 16 App Router, static export (`output: "export"`), Tailwind CSS v4 +
DaisyUI 5, deployed to GitHub Pages under `/brain.three.js/`.

## Commands

```bash
pnpm install
pnpm dev        # dev server on :3000
pnpm build      # static export → out/
pnpm lint
pnpm typecheck
pnpm test       # vitest
```

## Routes

- `/` — product page: live `BrainCanvas` hero, features, how-it-works, CTA
- `/sitemap.xml` — generated from `src/app/sitemap.ts`

## The brain

`src/components/organisms/BrainCanvas.tsx` is a client component that loads
`public/brain.glb` (69 KB), explodes its vertices into an `InstancedMesh` of
small boxes, and animates them with a custom `ShaderMaterial` — pointer
proximity swells/spins particles (`uPointer`, `uHover`), `uTime` drives an idle
pulse. Adapted from `bytezpro/threejs-brain-animation` (MIT), rebuilt on modern
three.js without `three-instanced-uniforms-mesh`/glslify.
