# 07 — UI/UX Design

- **Landing page** — shared molecules (Navbar/Hero/Features/CTA/Footer)
  with brain.three.js copy; DaisyUI themes `brainthree-light` /
  `brainthree-dark` via `data-theme`, persisted in
  `localStorage['brainthree-theme']`.
- **Canvas** — the hero element; pointer-reactive, keyboard-controllable
  when focused (`hot`), degrades to a static frame under reduced motion.
- **Control pill** — particle-count selector and play/pause affordance
  overlaid on the canvas.
- **Typography** — Inter via `next/font`; mono stack for code/commands
  only.
- **Assets** — `logo.*`, `favicon.*`, `og.png/svg` rendered from canonical
  SVGs via `assets/svg-to-png.sh` + `sync-assets.sh`.
