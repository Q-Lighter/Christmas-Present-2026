# Project knowledge

## Standing rule (follow on every prompt)

When the work is done, always commit and push to GitHub, to the branch that GitHub Pages serves, so the changes go live.

- Repository: `Q-Lighter/Christmas-Present-2026`
- Pages branch: `main` (site served from the repo root, `index.html` at the root). `main` is the only branch on the remote, so it is the Pages branch.
- Do not open a pull request for this rule. Push the finished work straight to `main`.

## Project

"Family Christmas Snowglobes" is a static, no-build Three.js site.

- Entry: `index.html` (repo root), ES modules loaded through a CDN import map (`three@0.170.0`).
- No build step, no npm dependencies in the repo. GitHub Pages serves the files as they are.
- Modules live in `js/`, styles in `css/`.
- `js/scenes/<name>.js` holds one placeholder scene module per valid name (Grandad, Grandma, Harry, Mum). Fill them in later stages; keep the default export `create(ctx)` that returns a `THREE.Group` centred on the snow inside the globe.
- Valid names: Grandad, Grandma, Harry, Mum (trimmed, case-insensitive). Stored in `localStorage` under `fcsg.name`. `?reset` clears it.

## Rendering pipeline

1. Scene renders into a fixed 9:16 HDR target with a depth texture.
2. Bloom, then a colour-grade pass (ACES, split-tone, contrast, sRGB encode).
3. Final screen pass: depth of field, framing (cover-crop for phones, centred frame with blurred sides for wide screens), vignette and grain.
