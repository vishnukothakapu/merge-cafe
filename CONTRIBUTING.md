# Contributing to Merge Café

Thank you for helping grow **Merge Café**! Whether you love pixel art, SVG animation, TypeScript, or docs, there's a seat waiting for you at the counter.

## Local Setup

```bash
pnpm install
pnpm build
pnpm test
node packages/cli/dist/bin.js preview --demo --fixture active --theme midnight --out preview.html
```

Open `preview.html` in your browser to see your animated café live!

## Adding a New Animated Pixel Object (Example)

Sprites live in `packages/core/src/sprites/` using human-editable character matrices—no raw SVG path math required!

```ts
import { defineSprite, renderSprite } from '../engine/pixel.js';

export const TEAPOT_STEAM_A = defineSprite(
  'teapot_a',
  {
    o: '#26181a',
    c: '#80a572',
    C: '#54765d',
    h: '#d9ead2',
  },
  ['...oo...', '..ocho..', '.occcco.', 'ooccccCo', 'o.ocCCoo', '..oooo..']
);

// Place on the café counter at (260, 68):
const svg = renderSprite(TEAPOT_STEAM_A, 260, 68);
```

See [docs/SPRITES.md](docs/SPRITES.md) and [docs/THEMES.md](docs/THEMES.md) for full tutorials!

## Pull Request Checklist

- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` pass.
- [ ] Generated SVGs remain under **500 KB** and contain zero `<script>` / external URLs / raw unescaped `&`.
- [ ] Visual changes were previewed in a real browser and screenshots are attached to the PR.
- [ ] If modifying `packages/action`, `packages/action/dist/index.cjs` is rebuilt and committed.
- [ ] Artwork is 100% original and compatible with the MIT License.

## Good First Issues

- Add a seasonal winter scarf or mug sprite.
- Add a new companion pose (stretching or yawning).
- Propose a new theme palette (Coastal, Winter, Cyberpunk, Space).
- Add a new demo fixture for the CLI and Playground.
