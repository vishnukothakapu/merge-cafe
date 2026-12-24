# Creating New Themes

Every Merge Café theme lives in `packages/core/src/themes/index.ts` and implements the `ThemePalette` interface.

## Guidelines

1. **Distinct atmosphere & backdrop** — Add custom exterior silhouette logic in `packages/core/src/scene/environment.ts` (e.g., ocean horizon + seagulls for Coastal, snow-capped roofs for Winter, neon signs for Cyberpunk). Don't just recolor the background!
2. **Warm interior vs. cool/distinct exterior** — Emotional contrast is the signature of Merge Café.
3. **Default weather & time of day** — Pair themes with matching ambient weather (`rain`, `petals`, `fireflies`, `mist`, `clear`).
4. **Verify contrast** — Ensure Bean, visitors, speech bubbles, and nameplates stay readable on both light and dark GitHub READMEs.
5. **Check file size** — Generate an example SVG and confirm it stays under 500 KB.
