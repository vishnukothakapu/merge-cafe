import type { SpriteDefinition } from '../types.js';
import { escapeXml, sanitizeHexColor } from '../utils/safe.js';

export function definePalette<T extends Record<string, string>>(palette: T): T {
  return palette;
}

export function defineSprite(
  name: string,
  palette: Record<string, string>,
  rows: readonly string[]
): SpriteDefinition {
  const height = rows.length;
  const width = rows.reduce((max, r) => Math.max(max, r.length), 0);
  return { name, width, height, palette, rows };
}

/**
 * A crisp indexed-color pixel buffer with painter's algorithm drawing primitives.
 * Uses greedy 2D rectangle merging per color when compiling to SVG <path> elements,
 * slashing node counts by ~98% compared to per-pixel <rect> elements.
 */
export class PixelCanvas {
  readonly width: number;
  readonly height: number;
  private readonly grid: (string | null)[];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.grid = new Array<string | null>(width * height).fill(null);
  }

  set(x: number, y: number, color: string | null): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    this.grid[iy * this.width + ix] = color ? color.toLowerCase() : null;
  }

  get(x: number, y: number): string | null {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return null;
    return this.grid[iy * this.width + ix] ?? null;
  }

  fillRect(x: number, y: number, w: number, h: number, color: string): void {
    const c = color.toLowerCase();
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.width, Math.floor(x + w));
    const y1 = Math.min(this.height, Math.floor(y + h));
    for (let py = y0; py < y1; py++) {
      const rowOffset = py * this.width;
      for (let px = x0; px < x1; px++) {
        this.grid[rowOffset + px] = c;
      }
    }
  }

  strokeRect(x: number, y: number, w: number, h: number, color: string): void {
    this.fillRect(x, y, w, 1, color);
    this.fillRect(x, y + h - 1, w, 1, color);
    this.fillRect(x, y, 1, h, color);
    this.fillRect(x + w - 1, y, 1, h, color);
  }

  hline(x: number, y: number, len: number, color: string): void {
    this.fillRect(x, y, len, 1, color);
  }

  vline(x: number, y: number, len: number, color: string): void {
    this.fillRect(x, y, 1, len, color);
  }

  ditherRect(x: number, y: number, w: number, h: number, colorA: string, colorB: string): void {
    const ca = colorA.toLowerCase();
    const cb = colorB.toLowerCase();
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.width, Math.floor(x + w));
    const y1 = Math.min(this.height, Math.floor(y + h));
    for (let py = y0; py < y1; py++) {
      const rowOffset = py * this.width;
      for (let px = x0; px < x1; px++) {
        this.grid[rowOffset + px] = (px + py) % 2 === 0 ? ca : cb;
      }
    }
  }

  /** Sparse checkerboard overlay (every 2x2 cell) for delicate shading & texture. */
  ditherOverlay(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    density: 'half' | 'quarter' = 'half'
  ): void {
    const c = color.toLowerCase();
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.width, Math.floor(x + w));
    const y1 = Math.min(this.height, Math.floor(y + h));
    for (let py = y0; py < y1; py++) {
      const rowOffset = py * this.width;
      for (let px = x0; px < x1; px++) {
        const hit = density === 'half' ? (px + py) % 2 === 0 : px % 2 === 0 && py % 2 === 0;
        if (hit) this.grid[rowOffset + px] = c;
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string): void {
    let ix0 = Math.floor(x0);
    let iy0 = Math.floor(y0);
    const ix1 = Math.floor(x1);
    const iy1 = Math.floor(y1);
    const dx = Math.abs(ix1 - ix0);
    const sx = ix0 < ix1 ? 1 : -1;
    const dy = -Math.abs(iy1 - iy0);
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx + dy;
    while (true) {
      this.set(ix0, iy0, color);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ix0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  fillEllipse(cx: number, cy: number, rx: number, ry: number, color: string): void {
    const c = color.toLowerCase();
    const x0 = Math.max(0, Math.floor(cx - rx));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + rx));
    const y0 = Math.max(0, Math.floor(cy - ry));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + ry));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / Math.max(0.5, rx);
        const ny = (y - cy) / Math.max(0.5, ry);
        if (nx * nx + ny * ny <= 1.0) {
          this.grid[y * this.width + x] = c;
        }
      }
    }
  }

  blitSprite(
    sprite: SpriteDefinition,
    destX: number,
    destY: number,
    options?: {
      flipX?: boolean;
      colorMap?: Record<string, string>;
      paletteOverride?: Record<string, string>;
    }
  ): void {
    const flipX = options?.flipX ?? false;
    const colorMap = options?.colorMap;
    const pal = options?.paletteOverride ?? sprite.palette;
    for (let ry = 0; ry < sprite.rows.length; ry++) {
      const row = sprite.rows[ry] ?? '';
      for (let rx = 0; rx < row.length; rx++) {
        const key = row[rx];
        if (!key || key === '.' || key === ' ') continue;
        let color = pal[key];
        if (!color) continue;
        if (colorMap && colorMap[color]) {
          color = colorMap[color];
        } else if (colorMap && colorMap[key]) {
          color = colorMap[key];
        }
        const px = flipX ? destX + (sprite.width - 1 - rx) : destX + rx;
        this.set(px, destY + ry, color ?? null);
      }
    }
  }

  /**
   * Greedy 2D rectangle merging grouped by color -> compact SVG <path> elements.
   */
  toSvgPaths(options?: {
    className?: string;
    id?: string;
    offsetX?: number;
    offsetY?: number;
    clipPath?: string;
    opacity?: number;
    extraAttrs?: string;
  }): string {
    const w = this.width;
    const h = this.height;
    const visited = new Uint8Array(w * h);
    const pathsByColor = new Map<string, string[]>();
    const ox = options?.offsetX ?? 0;
    const oy = options?.offsetY ?? 0;

    for (let y = 0; y < h; y++) {
      const rowOffset = y * w;
      for (let x = 0; x < w; x++) {
        const idx = rowOffset + x;
        if (visited[idx]) continue;
        const color = this.grid[idx];
        if (!color) continue;

        // Expand horizontally
        let rw = 1;
        while (x + rw < w && !visited[idx + rw] && this.grid[idx + rw] === color) {
          rw++;
        }

        // Expand vertically while entire row segment matches color
        let rh = 1;
        outer: while (y + rh < h) {
          const nextRowOffset = (y + rh) * w;
          for (let dx = 0; dx < rw; dx++) {
            if (visited[nextRowOffset + x + dx] || this.grid[nextRowOffset + x + dx] !== color) {
              break outer;
            }
          }
          rh++;
        }

        // Mark visited
        for (let dy = 0; dy < rh; dy++) {
          const rOff = (y + dy) * w;
          for (let dx = 0; dx < rw; dx++) {
            visited[rOff + x + dx] = 1;
          }
        }

        let bucket = pathsByColor.get(color);
        if (!bucket) {
          bucket = [];
          pathsByColor.set(color, bucket);
        }
        bucket.push(`M${x + ox} ${y + oy}h${rw}v${rh}h${-rw}z`);
      }
    }

    const parts: string[] = [];
    for (const [color, commands] of pathsByColor) {
      const safe = sanitizeHexColor(color, '#000000');
      parts.push(`<path fill="${safe}" d="${commands.join('')}"/>`);
    }

    const inner = parts.join('');
    if (!inner) return '';

    const attrs: string[] = [];
    if (options?.id) attrs.push(`id="${escapeXml(options.id)}"`);
    if (options?.className) attrs.push(`class="${escapeXml(options.className)}"`);
    if (options?.clipPath) attrs.push(`clip-path="url(#${escapeXml(options.clipPath)})"`);
    if (options?.opacity !== undefined) attrs.push(`opacity="${options.opacity}"`);
    if (options?.extraAttrs) attrs.push(options.extraAttrs);

    if (attrs.length === 0) return inner;
    return `<g ${attrs.join(' ')}>${inner}</g>`;
  }
}

export function renderSpriteToSvg(
  sprite: SpriteDefinition,
  x: number,
  y: number,
  options?: {
    flipX?: boolean;
    colorMap?: Record<string, string>;
    paletteOverride?: Record<string, string>;
    className?: string;
    id?: string;
    opacity?: number;
    extraAttrs?: string;
  }
): string {
  const canvas = new PixelCanvas(sprite.width, sprite.height);
  canvas.blitSprite(sprite, 0, 0, {
    flipX: options?.flipX,
    colorMap: options?.colorMap,
    paletteOverride: options?.paletteOverride,
  });
  return canvas.toSvgPaths({
    offsetX: x,
    offsetY: y,
    className: options?.className,
    id: options?.id,
    opacity: options?.opacity,
    extraAttrs: options?.extraAttrs,
  });
}

export function renderSprite(
  sprite: SpriteDefinition,
  x: number,
  y: number,
  options?: Parameters<typeof renderSpriteToSvg>[3]
): string {
  return renderSpriteToSvg(sprite, x, y, options);
}
