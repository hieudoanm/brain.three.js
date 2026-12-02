# Contributing

## Setup

```bash
pnpm install        # also installs Husky hooks via the prepare script
pnpm dev            # turbo dev — landing site on :3000
```

## Before committing

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

- Commit messages must follow Conventional Commits (enforced by commitlint).
- Prettier runs on staged files via lint-staged; Tailwind class order is
  enforced by `prettier-plugin-tailwindcss`.
- `packages/landing` must keep `output: "export"` — the site deploys to
  GitHub Pages as static files.

## The brain component

`packages/landing/src/components/organisms/BrainCanvas.tsx` is the core
visualization. Changes to the shader or instancing logic should be verified in
a real browser (hover ripple, resize, reduced-motion).
