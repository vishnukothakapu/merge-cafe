import type { ResolvedCharacter, SpriteDefinition } from '../types.js';
import { defineSprite, PixelCanvas, renderSprite } from '../engine/pixel.js';
import { mixHex } from '../utils/safe.js';

/**
 * Handcrafted indie pixel-art character system (18x24 logical pixels).
 * Iteration 2 redraw:
 * - Softer rounded chibi silhouette with stepped cheek & crown curves (no boxy heads!)
 * - Expressive dark-espresso eyes with crisp white sparkle even while typing
 * - Hair bangs with warm golden lamplight rim pixels on the crown
 * - Natural seated posture with bent knees & feet planted cleanly on the floor
 * - Cozy draped aprons/hoodies/scarves & visible hands interacting with laptop/mugs
 */

function buildCharacterPalette(ch: ResolvedCharacter): Record<string, string> {
  const outline = '#211417';
  const hairDark = mixHex(ch.hairColor, '#140c0f', 0.34);
  const hairLight = mixHex(ch.hairColor, '#ffe6b8', 0.28);
  const hairRim = mixHex(hairLight, '#ffe4a6', 0.4);
  const skinShade = mixHex(ch.skinTone, '#8c4f40', 0.24);
  const skinLight = mixHex(ch.skinTone, '#fff2e0', 0.16);
  const cheek = '#de8576';
  const outfitDark = mixHex(ch.outfitColor, '#140c10', 0.32);
  const outfitLight = mixHex(ch.outfitColor, '#ffe4b8', 0.22);
  const pantsDark = mixHex(ch.pantsColor, '#100c12', 0.3);
  const accentDark = mixHex(ch.accentColor, '#362014', 0.36);

  return {
    o: outline,
    h: ch.hairColor,
    H: hairLight,
    R: hairRim,
    d: hairDark,
    s: ch.skinTone,
    S: skinShade,
    L: skinLight,
    c: cheek,
    e: '#211519',
    w: '#fff8ec',
    u: ch.outfitColor,
    U: outfitLight,
    v: outfitDark,
    a: ch.accentColor,
    A: accentDark,
    p: ch.pantsColor,
    P: pantsDark,
    k: '#402720', // warm leather shoes
    K: '#6b4232', // shoe highlight
    m: '#f7ead0', // mug cream
    M: '#c9ad85', // mug shade
    b: '#754a34', // book / bean brown
    B: '#f3bd73', // gold bean hairpin
    G: '#ffe4a6', // gold highlight
  };
}

function drawHead(
  c: PixelCanvas,
  ox: number,
  oy: number,
  ch: ResolvedCharacter,
  pal: Record<string, string>,
  pose: 'normal' | 'blink' | 'happy' | 'focused' | 'sleep',
  isOwner: boolean
): void {
  // Soft rounded 10x9 chibi head silhouette (no square box corners!)
  c.fillRect(ox + 4, oy + 1, 8, 8, pal.s!);
  c.fillRect(ox + 3, oy + 3, 10, 5, pal.s!);
  // Gentle skin shading on lower jaw & back cheek
  c.hline(ox + 5, oy + 8, 6, pal.S!);
  c.vline(ox + 3, oy + 4, 3, pal.S!);
  c.set(ox + 8, oy + 2, pal.L!); // subtle forehead warmth

  // Clean dark-espresso rounded outline
  c.hline(ox + 5, oy + 0, 6, pal.o!);
  c.set(ox + 4, oy + 1, pal.o!);
  c.set(ox + 11, oy + 1, pal.o!);
  c.set(ox + 3, oy + 2, pal.o!);
  c.set(ox + 12, oy + 2, pal.o!);
  c.vline(ox + 2, oy + 3, 4, pal.o!);
  c.vline(ox + 13, oy + 3, 4, pal.o!);
  c.set(ox + 3, oy + 7, pal.o!);
  c.set(ox + 12, oy + 7, pal.o!);
  c.hline(ox + 4, oy + 8, 2, pal.o!);
  c.hline(ox + 10, oy + 8, 2, pal.o!);
  c.hline(ox + 5, oy + 9, 6, pal.o!);

  // Layered hair crown with warm rim light under café pendant lamps!
  c.fillRect(ox + 4, oy + 1, 8, 2, pal.h!);
  c.fillRect(ox + 3, oy + 2, 10, 2, pal.h!);
  c.hline(ox + 5, oy + 1, 5, pal.H!);
  c.hline(ox + 6, oy + 0, 4, pal.R!); // subtle overhead lamp hair shine!
  // Soft temple sideburns
  c.vline(ox + 3, oy + 3, 3, pal.h!);
  c.vline(ox + 12, oy + 3, 2, pal.d!);
  // Gentle bangs framing forehead without obscuring eyes
  c.set(ox + 4, oy + 3, pal.d!);
  c.set(ox + 6, oy + 3, pal.h!);
  c.set(ox + 8, oy + 3, pal.d!);
  c.set(ox + 10, oy + 3, pal.h!);

  // Distinct hair style silhouettes
  switch (ch.hairStyle) {
    case 'wavy':
      c.set(ox + 2, oy + 4, pal.o!);
      c.set(ox + 3, oy + 4, pal.h!);
      c.set(ox + 13, oy + 4, pal.o!);
      // Signature playful ahoge tuft on crown
      c.set(ox + 6, oy - 1, pal.o!);
      c.set(ox + 7, oy - 1, pal.R!);
      c.set(ox + 8, oy - 1, pal.o!);
      break;
    case 'spiky':
      c.set(ox + 5, oy - 1, pal.H!);
      c.set(ox + 7, oy - 1, pal.R!);
      c.set(ox + 9, oy - 1, pal.h!);
      c.set(ox + 10, oy + 0, pal.h!);
      break;
    case 'bob':
      c.fillRect(ox + 2, oy + 3, 2, 5, pal.h!);
      c.fillRect(ox + 12, oy + 3, 2, 5, pal.d!);
      c.vline(ox + 1, oy + 3, 5, pal.o!);
      c.vline(ox + 14, oy + 3, 5, pal.o!);
      break;
    case 'bun':
      c.fillRect(ox + 5, oy - 2, 4, 2, pal.h!);
      c.hline(ox + 5, oy - 3, 4, pal.o!);
      c.set(ox + 4, oy - 2, pal.o!);
      c.set(ox + 9, oy - 2, pal.o!);
      c.hline(ox + 6, oy - 2, 2, pal.R!);
      break;
    case 'curly':
      c.set(ox + 2, oy + 1, pal.o!);
      c.set(ox + 2, oy + 2, pal.h!);
      c.set(ox + 13, oy + 1, pal.o!);
      c.set(ox + 13, oy + 2, pal.d!);
      c.set(ox + 5, oy - 1, pal.H!);
      c.set(ox + 8, oy - 1, pal.h!);
      c.set(ox + 10, oy - 1, pal.h!);
      c.set(ox + 3, oy + 4, pal.h!);
      break;
    case 'short':
    default:
      c.set(ox + 5, oy + 3, pal.h!);
      break;
  }

  // Signature golden coffee-bean hairpin for Bean (mascot!)
  if (isOwner) {
    c.set(ox + 9, oy + 2, pal.G!);
    c.set(ox + 10, oy + 2, pal.B!);
    c.set(ox + 10, oy + 1, pal.b!);
  }

  // Warm rosy cheeks
  c.set(ox + 4, oy + 7, pal.c!);
  c.set(ox + 11, oy + 7, pal.c!);

  // Expressive eyes (warm sparkle kept visible on 'focused' typing too!)
  if (pose === 'blink' || pose === 'sleep') {
    c.hline(ox + 5, oy + 6, 2, pal.e!);
    c.hline(ox + 10, oy + 6, 2, pal.e!);
  } else if (pose === 'happy') {
    c.set(ox + 5, oy + 6, pal.e!);
    c.set(ox + 6, oy + 5, pal.e!);
    c.set(ox + 10, oy + 5, pal.e!);
    c.set(ox + 11, oy + 6, pal.e!);
  } else {
    // Crisp 2x2 eyes with warm upper-left specular gleam!
    c.fillRect(ox + 5, oy + 5, 2, 2, pal.e!);
    c.fillRect(ox + 10, oy + 5, 2, 2, pal.e!);
    if (pose === 'focused') {
      // Looking slightly down-right toward laptop screen
      c.set(ox + 5, oy + 5, pal.w!);
      c.set(ox + 10, oy + 5, pal.w!);
      c.hline(ox + 5, oy + 4, 2, pal.d!);
      c.hline(ox + 10, oy + 4, 2, pal.d!);
    } else {
      c.set(ox + 5, oy + 5, pal.w!);
      c.set(ox + 10, oy + 5, pal.w!);
    }
  }

  // Gentle readable mouth
  if (pose === 'happy') {
    c.hline(ox + 8, oy + 7, 2, pal.o!);
  } else if (pose === 'sleep') {
    c.set(ox + 8, oy + 7, pal.S!);
  } else {
    c.set(ox + 8, oy + 7, '#a86255');
  }

  // Accessories seated cleanly ON TOP / around head (never squashing eyes!)
  if (ch.accessory === 'glasses') {
    c.hline(ox + 4, oy + 5, 4, pal.A!);
    c.hline(ox + 9, oy + 5, 4, pal.A!);
    c.set(ox + 8, oy + 5, pal.A!);
    c.set(ox + 4, oy + 6, pal.A!);
    c.set(ox + 12, oy + 6, pal.A!);
  } else if (ch.accessory === 'beanie') {
    c.fillRect(ox + 3, oy - 1, 10, 3, pal.a!);
    c.hline(ox + 4, oy - 2, 8, pal.o!);
    c.hline(ox + 3, oy + 2, 10, pal.A!);
    c.set(ox + 7, oy - 3, pal.a!);
  } else if (ch.accessory === 'cap') {
    c.fillRect(ox + 3, oy - 1, 10, 3, pal.a!);
    c.hline(ox + 4, oy - 2, 8, pal.o!);
    c.hline(ox + 3, oy + 1, 10, pal.A!);
    c.hline(ox + 10, oy + 1, 5, pal.a!); // curved brim facing forward
    c.hline(ox + 10, oy + 2, 5, pal.A!);
  } else if (ch.accessory === 'headphones') {
    c.hline(ox + 4, oy - 1, 8, pal.a!);
    c.set(ox + 3, oy + 0, pal.a!);
    c.set(ox + 12, oy + 0, pal.a!);
    c.fillRect(ox + 2, oy + 4, 2, 3, pal.a!);
    c.fillRect(ox + 12, oy + 4, 2, 3, pal.A!);
  }
}

export type CharacterPose =
  | 'seated_idle'
  | 'seated_blink'
  | 'seated_type_a'
  | 'seated_type_b'
  | 'seated_sip'
  | 'seated_read'
  | 'seated_happy'
  | 'seated_wave'
  | 'standing_idle'
  | 'standing_walk_a'
  | 'standing_walk_b'
  | 'standing_wave';

export function buildCharacterCanvas(
  ch: ResolvedCharacter,
  pose: CharacterPose,
  options?: { isOwner?: boolean; flipX?: boolean; breathingOffset?: number }
): PixelCanvas {
  const pal = buildCharacterPalette(ch);
  const c = new PixelCanvas(18, 29);
  const isOwner = options?.isOwner ?? false;
  const breath = options?.breathingOffset ?? 0;

  const isSeated = pose.startsWith('seated_');
  const headY = (isSeated ? 3 : 2) + breath;
  const torsoY = headY + 9;

  // Soft neck shadow connecting head cleanly to shoulders
  c.fillRect(6, torsoY - 1, 4, 2, pal.S!);

  // Scarf accessory tail behind collar
  if (ch.accessory === 'scarf') {
    c.fillRect(3, torsoY, 10, 2, pal.a!);
    c.hline(3, torsoY + 2, 10, pal.A!);
    c.fillRect(4, torsoY + 2, 2, 4, pal.a!);
  }

  // Rounded cozy torso (hoodie / apron / sweater / cardigan)
  c.fillRect(4, torsoY, 8, 6, pal.u!);
  c.hline(5, torsoY, 6, pal.U!); // warm lamp highlight across shoulders
  c.vline(4, torsoY, 6, pal.v!);
  c.hline(4, torsoY + 5, 8, pal.v!);
  c.vline(3, torsoY + 1, 5, pal.o!);
  c.vline(12, torsoY + 1, 5, pal.o!);

  if (ch.outfitStyle === 'apron') {
    c.fillRect(6, torsoY + 1, 5, 5, pal.a!);
    c.hline(6, torsoY + 5, 5, pal.A!);
    c.set(6, torsoY, pal.A!);
    c.set(10, torsoY, pal.A!);
    c.set(8, torsoY + 3, pal.b!); // tiny signature coffee-bean emblem
  } else if (ch.outfitStyle === 'hoodie') {
    c.vline(7, torsoY + 1, 2, pal.w!);
    c.vline(9, torsoY + 1, 2, pal.w!);
    c.hline(5, torsoY + 4, 6, pal.v!); // kangaroo pocket line
  } else if (ch.outfitStyle === 'cardigan') {
    c.vline(8, torsoY, 5, pal.a!);
  } else if (ch.outfitStyle === 'jacket') {
    c.vline(8, torsoY, 5, pal.o!);
    c.set(7, torsoY + 2, pal.B!);
  }

  // Grounded legs & shoes (extending cleanly down to chair/floor baseline!)
  if (isSeated) {
    // Upper thighs resting firmly on wooden chair seat
    c.fillRect(5, torsoY + 6, 8, 2, pal.p!);
    c.hline(5, torsoY + 8, 8, pal.o!);
    // Shins reaching comfortably down near floor (y = torsoY+11..15)
    c.fillRect(9, torsoY + 7, 3, 6, pal.p!);
    c.vline(12, torsoY + 7, 6, pal.o!);
    c.vline(8, torsoY + 8, 5, pal.o!);
    c.vline(10, torsoY + 8, 4, pal.P!);
    // Shoes resting solidly on the floorboards!
    c.fillRect(9, torsoY + 13, 5, 2, pal.k!);
    c.hline(10, torsoY + 13, 3, pal.K!);
    c.hline(9, torsoY + 15, 5, pal.o!);
  } else {
    const stepA = pose === 'standing_walk_a';
    const stepB = pose === 'standing_walk_b';
    const leftX = stepA ? 4 : stepB ? 6 : 5;
    const rightX = stepA ? 9 : stepB ? 7 : 8;
    c.fillRect(leftX, torsoY + 6, 3, 5, pal.p!);
    c.fillRect(rightX, torsoY + 6, 3, 5, pal.P!);
    c.fillRect(leftX, torsoY + 11, 3, 2, pal.k!);
    c.fillRect(rightX, torsoY + 11, 3, 2, pal.k!);
    c.hline(leftX, torsoY + 13, 3, pal.o!);
    c.hline(rightX, torsoY + 13, 3, pal.o!);
  }

  // Expressive arms & visible hands
  switch (pose) {
    case 'seated_type_a':
      c.fillRect(11, torsoY + 2, 4, 2, pal.u!);
      c.hline(11, torsoY + 2, 3, pal.U!);
      c.set(15, torsoY + 2, pal.s!);
      c.set(14, torsoY + 3, pal.s!);
      break;
    case 'seated_type_b':
      c.fillRect(11, torsoY + 2, 4, 2, pal.u!);
      c.hline(11, torsoY + 2, 3, pal.U!);
      c.set(15, torsoY + 1, pal.s!);
      c.set(15, torsoY + 3, pal.s!);
      break;
    case 'seated_sip':
      c.fillRect(10, torsoY, 3, 2, pal.u!);
      c.set(12, torsoY - 1, pal.s!);
      c.fillRect(12, torsoY - 3, 3, 3, pal.m!);
      c.hline(12, torsoY - 3, 3, pal.b!);
      c.set(15, torsoY - 2, pal.M!);
      break;
    case 'seated_read':
      c.fillRect(11, torsoY + 2, 3, 2, pal.u!);
      c.fillRect(13, torsoY + 0, 4, 4, pal.b!);
      c.fillRect(14, torsoY + 1, 2, 2, pal.w!);
      c.set(13, torsoY + 2, pal.s!);
      break;
    case 'seated_wave':
    case 'standing_wave':
      c.fillRect(12, torsoY - 3, 2, 5, pal.u!);
      c.fillRect(12, torsoY - 5, 2, 2, pal.s!);
      c.set(11, torsoY - 4, pal.o!);
      c.set(14, torsoY - 4, pal.o!);
      break;
    case 'seated_happy':
      c.fillRect(2, torsoY - 1, 2, 3, pal.u!);
      c.set(2, torsoY - 2, pal.s!);
      c.fillRect(12, torsoY - 1, 2, 3, pal.u!);
      c.set(13, torsoY - 2, pal.s!);
      break;
    default:
      c.fillRect(11, torsoY + 2, 3, 2, pal.u!);
      c.set(13, torsoY + 3, pal.s!);
      break;
  }

  const headPose =
    pose === 'seated_blink'
      ? 'blink'
      : pose === 'seated_happy' || pose === 'seated_wave' || pose === 'standing_wave'
        ? 'happy'
        : pose === 'seated_read' || pose === 'seated_type_a' || pose === 'seated_type_b'
          ? 'focused'
          : 'normal';
  drawHead(c, 0, headY, ch, pal, headPose, isOwner);

  if (options?.flipX) {
    const flipped = new PixelCanvas(c.width, c.height);
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        flipped.set(c.width - 1 - x, y, c.get(x, y));
      }
    }
    return flipped;
  }

  return c;
}

export function renderCharacterPose(
  ch: ResolvedCharacter,
  x: number,
  y: number,
  pose: CharacterPose,
  options?: {
    isOwner?: boolean;
    flipX?: boolean;
    breathingOffset?: number;
    className?: string;
    opacity?: number;
  }
): string {
  const canvas = buildCharacterCanvas(ch, pose, {
    isOwner: options?.isOwner,
    flipX: options?.flipX,
    breathingOffset: options?.breathingOffset,
  });
  return canvas.toSvgPaths({
    offsetX: x,
    offsetY: y,
    className: options?.className,
    opacity: options?.opacity,
  });
}

export const SAMPLE_COFFEE_MUG: SpriteDefinition = defineSprite(
  'coffee_mug',
  {
    o: '#26181a',
    m: '#f5e6c8',
    M: '#cbb591',
    c: '#593628',
  },
  ['.oooo.', 'occcco', 'ommmmo', 'omMMmo', '.ommo.', '..oo..']
);

export function renderMiniLaptop(
  x: number,
  y: number,
  options?: { flipX?: boolean; stickerColor?: string; screenLit?: string; className?: string }
): string {
  const screenLit = options?.screenLit ?? '#a8c8f0';
  const sticker = options?.stickerColor ?? '#d97868';
  const sprite = defineSprite(
    'laptop',
    {
      o: '#1b1824',
      g: '#6d7791',
      G: '#434b61',
      l: screenLit,
      s: sticker,
    },
    ['oooooooo.', 'oggggggo.', 'ogggsglo.', 'oggggglo.', 'ooooooooo', '.GGGGGGG.']
  );
  return renderSprite(sprite, x, y, {
    flipX: options?.flipX,
    className: options?.className,
  });
}
