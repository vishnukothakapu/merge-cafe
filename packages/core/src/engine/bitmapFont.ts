import { PixelCanvas } from './pixel.js';

/**
 * Built-in 3x5 pixel bitmap font so generated SVGs never depend on external fonts
 * and always render identically across GitHub, macOS, Linux, and Windows.
 */
const GLYPHS_3X5: Record<string, readonly string[]> = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['.###', '#', '#', '#', '.###'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.###', '#..', '#.#', '#.#', '.##'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '.#.'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#.#', '#####', '#.#.#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  P: ['##.', '#.#', '##.', '#..', '#..'],
  Q: ['.#.', '#.#', '#.#', '.##', '..#'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.###', '#..', '.#.', '..#', '##.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '.#.', '.#.'],
  W: ['#...#', '#...#', '#.#.#', '#####', '#.#.#'],
  X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  Z: ['###', '..#', '.#.', '#..', '###'],
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['.###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '##.'],
  '!': ['.#.', '.#.', '.#.', '...', '.#.'],
  '?': ['##.', '..#', '.#.', '...', '.#.'],
  '.': ['...', '...', '...', '...', '.#.'],
  ',': ['...', '...', '...', '.#.', '#..'],
  '-': ['...', '...', '###', '...', '...'],
  _: ['...', '...', '...', '...', '###'],
  '#': ['#.#', '###', '#.#', '###', '#.#'],
  '@': ['###', '#.#', '###', '#..', '###'],
  '/': ['..#', '..#', '.#.', '#..', '#..'],
  ':': ['...', '.#.', '...', '.#.', '...'],
  '+': ['...', '.#.', '###', '.#.', '...'],
  "'": ['.#.', '.#.', '...', '...', '...'],
  '(': ['..#', '.#.', '.#.', '.#.', '..#'],
  ')': ['#..', '.#.', '.#.', '.#.', '#..'],
  ' ': ['...', '...', '...', '...', '...'],
};

// Normalize width slightly for clean compact labels
const NARROW_CHARS = new Set(['I', '1', '!', '.', ',', ':', "'", '(', ')', ' ']);

export function measurePixelText(text: string): number {
  const upper = text.toUpperCase();
  let width = 0;
  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i] ?? ' ';
    const glyph = GLYPHS_3X5[ch] ?? GLYPHS_3X5['?']!;
    const gw = NARROW_CHARS.has(ch) ? 2 : glyph[0]!.length;
    width += gw + (i < upper.length - 1 ? 1 : 0);
  }
  return width;
}

export function drawPixelText(
  canvas: PixelCanvas,
  text: string,
  x: number,
  y: number,
  color: string,
  options?: { maxWidth?: number; align?: 'left' | 'center' | 'right' }
): number {
  const upper = text.toUpperCase();
  const totalW = measurePixelText(upper);
  let cursorX = Math.floor(x);
  if (options?.align === 'center') cursorX = Math.floor(x - totalW / 2);
  if (options?.align === 'right') cursorX = Math.floor(x - totalW);

  const limit = options?.maxWidth !== undefined ? cursorX + options.maxWidth : Infinity;

  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i] ?? ' ';
    const glyph = GLYPHS_3X5[ch] ?? GLYPHS_3X5['?']!;
    const gw = NARROW_CHARS.has(ch) ? Math.min(2, glyph[0]!.length) : glyph[0]!.length;
    if (cursorX + gw > limit) break;
    if (ch !== ' ') {
      for (let ry = 0; ry < glyph.length; ry++) {
        const row = glyph[ry]!;
        for (let rx = 0; rx < row.length; rx++) {
          if (row[rx] === '#') {
            const offset = NARROW_CHARS.has(ch) && row.length === 3 ? -1 : 0;
            canvas.set(cursorX + rx + offset, y + ry, color);
          }
        }
      }
    }
    cursorX += gw + 1;
  }
  return totalW;
}

export function renderSpeechBubble(
  text: string,
  centerX: number,
  bottomY: number,
  options?: {
    bg?: string;
    border?: string;
    fg?: string;
    tailDir?: 'left' | 'center' | 'right';
    className?: string;
  }
): string {
  const bg = options?.bg ?? '#fff4dc';
  const border = options?.border ?? '#50343a';
  const fg = options?.fg ?? '#2d1c22';
  const trimmed = text.trim().slice(0, 12);
  if (!trimmed) return '';

  const textW = measurePixelText(trimmed);
  const w = Math.max(14, textW + 6);
  const h = 9;
  const x0 = Math.max(2, Math.min(318 - w, Math.round(centerX - w / 2)));
  const y0 = Math.max(2, bottomY - h - 2);

  const c = new PixelCanvas(320, 120);
  // Outer rounded pixel frame
  c.fillRect(x0 + 1, y0, w - 2, h, bg);
  c.fillRect(x0, y0 + 1, w, h - 2, bg);
  c.hline(x0 + 1, y0, w - 2, border);
  c.hline(x0 + 1, y0 + h - 1, w - 2, border);
  c.vline(x0, y0 + 1, h - 2, border);
  c.vline(x0 + w - 1, y0 + 1, h - 2, border);

  // Subtle bottom shadow strip inside bubble
  c.hline(x0 + 1, y0 + h - 2, w - 2, '#ebd9b4');

  // Tail pointer
  const tailX =
    options?.tailDir === 'left'
      ? x0 + 4
      : options?.tailDir === 'right'
        ? x0 + w - 6
        : Math.round(x0 + w / 2 - 1);
  c.set(tailX, y0 + h - 1, bg);
  c.set(tailX + 1, y0 + h - 1, bg);
  c.set(tailX - 1, y0 + h, border);
  c.set(tailX, y0 + h, bg);
  c.set(tailX + 1, y0 + h, border);
  c.set(tailX, y0 + h + 1, border);

  drawPixelText(c, trimmed, x0 + Math.round((w - textW) / 2), y0 + 2, fg);
  return c.toSvgPaths({ className: options?.className });
}

export function renderNameplate(
  label: string,
  centerX: number,
  topY: number,
  options?: {
    bg?: string;
    border?: string;
    fg?: string;
    className?: string;
  }
): string {
  const bg = options?.bg ?? '#19213b';
  const border = options?.border ?? '#d39457';
  const fg = options?.fg ?? '#fff1d2';
  const trimmed = label.trim().slice(0, 12);
  if (!trimmed) return '';

  const textW = measurePixelText(trimmed);
  const w = textW + 4;
  const h = 7;
  const x0 = Math.max(2, Math.min(318 - w, Math.round(centerX - w / 2)));
  const y0 = Math.max(2, Math.min(119 - h, topY));

  const c = new PixelCanvas(320, 120);
  c.fillRect(x0, y0, w, h, bg);
  c.hline(x0 + 1, y0, w - 2, border);
  c.hline(x0 + 1, y0 + h - 1, w - 2, border);
  c.set(x0, y0, border);
  c.set(x0 + w - 1, y0, border);
  drawPixelText(c, trimmed, x0 + 2, y0 + 1, fg);
  return c.toSvgPaths({ className: options?.className });
}
