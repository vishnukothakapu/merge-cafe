import type { CompanionId } from '../types.js';
import { defineSprite, renderSprite } from '../engine/pixel.js';

/**
 * Handcrafted cozy side-profile companion pixel sprites (cat, dog, rabbit).
 * Redesigned after visual inspection Pass 1 for unmistakable, adorable silhouettes
 * with tucked paws, curved tails, closed sleeping eyes, and real multi-frame animation.
 */

const CAT_PAL = {
  o: '#291a1c', // soft dark espresso outline
  f: '#de9659', // warm ginger
  F: '#b87039', // ginger stripe / shade
  d: '#965429', // deep stripe
  w: '#f7ebd2', // cream belly / cheek / tip
  p: '#e08e84', // pink ear inner
  e: '#26171a', // eye
};

export const CAT_SLEEP_A = defineSprite('cat_sleep_a', CAT_PAL, [
  '................',
  '................',
  '...oo..oo.......',
  '..oFfoofpo......',
  '..offffffo.oooo.',
  '.oowfFffFfodffo.',
  '.oweffwwFFfFffo.',
  '.offwwwfFfFffFo.',
  '.oFwwwwwwFFffoo.',
  '..oooooooooooo..',
]);

export const CAT_SLEEP_B = defineSprite('cat_sleep_b', CAT_PAL, [
  '................',
  '...oo..oo.......',
  '..oFfoofpo......',
  '..offffffo......',
  '.oowfFffFfo.ooo.',
  '.oweffwwFFfodffo',
  '.offwwwfFfFffFo.',
  '.oFwwwwwwFFffoo.',
  '..oooooooooooo..',
  '................',
]);

export const CAT_TAIL_UP = defineSprite('cat_tail_up', CAT_PAL, [
  '..............o.',
  '.............ofo',
  '...oo..oo...oFfo',
  '..oFfoofpo..offo',
  '..offffffo..oFo.',
  '.oowfFffFf..ofo.',
  '.oweffwwFFooFo..',
  '.offwwwfFfFffo..',
  '.oFwwwwwwFFooo..',
  '..oooooooooo....',
]);

export const CAT_PEEK = defineSprite('cat_peek', CAT_PAL, [
  '................',
  '...oo..oo.......',
  '..opfoofpo......',
  '..offffffo.oooo.',
  '.oowfFffFfodffo.',
  '.oweffwweFfFffo.',
  '.offwwwfFfFffFo.',
  '.oFwwwwwwFFffoo.',
  '..oooooooooooo..',
  '................',
]);

const DOG_PAL = {
  o: '#291a1c',
  f: '#dea562', // shiba golden
  F: '#b87d3e',
  w: '#f7edd5', // cream cheeks/belly
  e: '#211517',
  n: '#2b1b1c', // nose
  r: '#c95e52', // red scarf collar
  p: '#e08e84',
};

export const DOG_SLEEP_A = defineSprite('dog_sleep_a', DOG_PAL, [
  '................',
  '..oo...oo.......',
  '.ofpo.opfo......',
  '.offfffffo..oo..',
  '.ofwfffwfo.oFfo.',
  '.ofnwewwfFooffo.',
  '.orrrrrrFFfFffo.',
  '.oFwwwwfFFfffoo.',
  '..oFwwwwFFffoo..',
  '...oooooooooo...',
]);

export const DOG_SLEEP_B = defineSprite('dog_sleep_b', DOG_PAL, [
  '................',
  '................',
  '..oo...oo...oo..',
  '.ofpo.opfo.oFfo.',
  '.offfffffo.offo.',
  '.ofwfffwfoofFfo.',
  '.ofnwewwfFFffoo.',
  '.orrrrrrFFffo...',
  '.oFwwwwFFffoo...',
  '..oooooooooo....',
]);

const RABBIT_PAL = {
  o: '#2b2024',
  w: '#f5ede4',
  W: '#d9cbbd',
  p: '#e8a8ad',
  e: '#26181a',
  c: '#e3969b',
};

export const RABBIT_A = defineSprite('rabbit_a', RABBIT_PAL, [
  '..oo..oo........',
  '.owpoowpo.......',
  '.owwoowwo.......',
  '.oWWWWWWo.......',
  '.owewwewo..oo...',
  '.oowcwwWWooWwo..',
  '.oWwwwwWWWwWwo..',
  '.oWWwwwwWWWo....',
  '..oooooooooo....',
  '................',
]);

export const RABBIT_B = defineSprite('rabbit_b', RABBIT_PAL, [
  '...oo..oo.......',
  '..owpoowpo......',
  '..owwoowwo......',
  '.oWWWWWWo.......',
  '.owwwwewo..oo...',
  '.oowcwwWWooWwo..',
  '.oWwwwwWWWwWwo..',
  '.oWWwwwwWWWo....',
  '..oooooooooo....',
  '................',
]);

export function renderCompanion(
  pet: CompanionId,
  x: number,
  y: number,
  options?: { animated?: boolean; isQuiet?: boolean }
): string {
  if (pet === 'none') return '';
  const animated = options?.animated ?? true;

  // Tiny grounding contact shadow beneath companion on cushion
  const shadow = `<rect x="${x + 2}" y="${y + 9}" width="12" height="1" fill="#211417" opacity="0.35"/>`;

  if (pet === 'cat') {
    if (!animated) return `${shadow}${renderSprite(CAT_SLEEP_A, x, y)}`;
    return [
      shadow,
      renderSprite(CAT_SLEEP_A, x, y, { className: 'pet-frame pet-f1' }),
      renderSprite(CAT_SLEEP_B, x, y, { className: 'pet-frame pet-f2' }),
      renderSprite(CAT_TAIL_UP, x, y, { className: 'pet-frame pet-f3' }),
      renderSprite(CAT_PEEK, x, y, { className: 'pet-frame pet-f4' }),
    ].join('');
  }

  if (pet === 'dog') {
    if (!animated) return `${shadow}${renderSprite(DOG_SLEEP_A, x, y)}`;
    return [
      shadow,
      renderSprite(DOG_SLEEP_A, x, y, { className: 'pet-pair pet-p1' }),
      renderSprite(DOG_SLEEP_B, x, y, { className: 'pet-pair pet-p2' }),
    ].join('');
  }

  if (!animated) return `${shadow}${renderSprite(RABBIT_A, x, y)}`;
  return [
    shadow,
    renderSprite(RABBIT_A, x, y, { className: 'pet-pair pet-p1' }),
    renderSprite(RABBIT_B, x, y, { className: 'pet-pair pet-p2' }),
  ].join('');
}
