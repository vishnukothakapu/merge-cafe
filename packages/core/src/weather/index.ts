import type { ThemeId, WeatherId } from '../types.js';
import type { ThemePalette } from '../themes/index.js';
import { createRng, randInt } from '../utils/safe.js';

export function resolveWeather(
  requested: WeatherId,
  themeId: ThemeId,
  state?: string
): Exclude<WeatherId, 'auto'> {
  if (requested !== 'auto') return requested;
  if (state === 'CELEBRATING') return themeId === 'sakura' ? 'petals' : 'clear';
  if (themeId === 'sakura') return 'petals';
  if (themeId === 'forest') return 'fireflies';
  return 'rain';
}

export function renderWeatherLayer(
  weather: Exclude<WeatherId, 'auto'>,
  pal: ThemePalette,
  seed: number,
  options?: { animated?: boolean; scope?: 'back' | 'front' }
): string {
  const animated = options?.animated ?? true;
  const scope = options?.scope ?? 'front';
  const rng = createRng(seed ^ (scope === 'back' ? 0x1357 : 0x2468));

  if (weather === 'rain') {
    const count = scope === 'back' ? 28 : 22;
    const color = scope === 'back' ? pal.rainFar : pal.rainNear;
    const len = scope === 'back' ? 4 : 6;
    const parts: string[] = [];

    for (let i = 0; i < count; i++) {
      const x = randInt(rng, 0, 319);
      if (scope === 'front' && x > 42 && x < 278) {
        const y = i % 2 === 0 ? randInt(rng, -6, 18) : randInt(rng, 106, 118);
        const dur = (0.75 + rng() * 0.55).toFixed(2);
        const delay = (-rng() * 1.4).toFixed(2);
        const cls = animated ? 'rain-drop' : '';
        parts.push(
          `<line x1="${x}" y1="${y}" x2="${x - 1}" y2="${y + len}" stroke="${color}" stroke-width="0.8" opacity="0.62" class="${cls}" style="animation-duration:${dur}s;animation-delay:${delay}s"/>`
        );
        continue;
      }
      const y = randInt(rng, -10, 110);
      const dur = (scope === 'back' ? 1.15 + rng() * 0.65 : 0.7 + rng() * 0.45).toFixed(2);
      const delay = (-rng() * 1.6).toFixed(2);
      const cls = animated ? (scope === 'back' ? 'rain-drop-slow' : 'rain-drop') : '';
      parts.push(
        `<line x1="${x}" y1="${y}" x2="${x - 1}" y2="${y + len}" stroke="${color}" stroke-width="${scope === 'back' ? '0.6' : '0.85'}" opacity="${scope === 'back' ? '0.42' : '0.68'}" class="${cls}" style="animation-duration:${dur}s;animation-delay:${delay}s"/>`
      );
    }

    // Subtle rain splashes hitting roof eaves and wet sidewalk pavement
    if (scope === 'front') {
      const splashCoords: [number, number][] = [
        [14, 112],
        [28, 115],
        [62, 116],
        [104, 114],
        [148, 117],
        [188, 113],
        [232, 116],
        [268, 114],
        [298, 115],
        [86, 20],
        [164, 20],
        [244, 20],
      ];
      for (let i = 0; i < splashCoords.length; i++) {
        const [sx, sy] = splashCoords[i]!;
        const dur = (1.1 + (i % 4) * 0.32).toFixed(2);
        const delay = (-i * 0.27).toFixed(2);
        parts.push(
          `<path fill="${pal.splash}" d="M${sx} ${sy}h1v1h-1zM${sx + 2} ${sy}h1v1h-1z" class="${animated ? 'splash' : ''}" style="animation-duration:${dur}s;animation-delay:${delay}s"/>`
        );
      }
    }
    return `<g>${parts.join('')}</g>`;
  }

  if (weather === 'petals') {
    const count = scope === 'back' ? 14 : 18;
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const x = randInt(rng, 4, 315);
      // Keep interior relatively clear of foreground petals except near edges
      if (scope === 'front' && x > 44 && x < 276 && i % 3 !== 0) continue;
      const y = scope === 'front' && x > 44 && x < 276 ? randInt(rng, 2, 19) : randInt(rng, 0, 110);
      const color = i % 2 === 0 ? pal.petalA : pal.petalB;
      const dur = (6 + rng() * 5).toFixed(2);
      const delay = (-rng() * 8).toFixed(2);
      const w = i % 3 === 0 ? 2 : 1;
      parts.push(
        `<rect x="${x}" y="${y}" width="${w}" height="1" fill="${color}" class="${animated ? 'petal-drift' : ''}" style="animation-duration:${dur}s;animation-delay:${delay}s"/>`
      );
    }
    return `<g>${parts.join('')}</g>`;
  }

  if (weather === 'fireflies') {
    const count = scope === 'back' ? 8 : 14;
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const x = randInt(rng, 6, 314);
      if (scope === 'front' && x > 44 && x < 276 && i % 2 === 0) continue;
      const y =
        scope === 'front' && x > 44 && x < 276 ? randInt(rng, 4, 21) : randInt(rng, 18, 108);
      const dur = (3.4 + rng() * 3.8).toFixed(2);
      const delay = (-rng() * 5).toFixed(2);
      parts.push(
        `<g class="${animated ? 'firefly' : ''}" style="animation-duration:${dur}s;animation-delay:${delay}s"><rect x="${x - 1}" y="${y - 1}" width="3" height="3" fill="${pal.firefly}" opacity="0.22"/><rect x="${x}" y="${y}" width="1" height="1" fill="${pal.bulb}"/></g>`
      );
    }
    return `<g>${parts.join('')}</g>`;
  }

  if (weather === 'mist' && scope === 'back') {
    return `<g opacity="0.16"><rect x="0" y="70" width="320" height="38" fill="${pal.skyHorizon}"/><rect x="0" y="84" width="320" height="26" fill="${pal.glassReflect}"/></g>`;
  }

  // Clear night: occasional subtle shooting star in upper sky (back scope only)
  if (weather === 'clear' && scope === 'back' && animated) {
    return `<g class="shooting-star"><rect x="52" y="10" width="8" height="1" fill="${pal.star}" opacity="0.5"/><rect x="59" y="10" width="2" height="1" fill="#ffffff"/></g>`;
  }

  return '';
}
