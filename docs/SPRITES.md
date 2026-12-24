# Creating Pixel-Art Sprites

Merge Café sprites are written as human-editable ASCII matrices—no raw SVG path editing required.

## Sprite Format

```ts
import { defineSprite, renderSprite } from '../engine/pixel.js';

export const MATCHA_LATTE = defineSprite(
  'matcha_latte',
  {
    o: '#291a1c', // dark espresso outline
    m: '#f5e6c8', // cream mug
    M: '#cbb591', // shaded mug edge
    g: '#80a572', // matcha green foam
  },
  ['.oooo.', 'oggggo', 'ommmmo', 'omMMmo', '.ommo.', '..oo..']
);
```

- `.` and `' '` represent transparent pixels.
- Use warm dark-brown outlines (`#26181a`–`#2f1e21`) rather than pure `#000000`.
- Keep sprites aligned to our unified logical pixel grid (`320 × 120` canvas).
- Our compiler (`PixelCanvas.toSvgPaths`) automatically merges adjacent same-color pixels into compact `<path>` rectangles.

## Adding Frame-by-Frame Animation

Define two or more sprite frames (`_A`, `_B`, ...) and toggle visibility with CSS `steps(1, end)` classes defined in `packages/core/src/animations/index.ts`.
Always include a clean static first frame so `animation: static` and `prefers-reduced-motion` look intentional.
