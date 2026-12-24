import type {
  Accessory,
  CharacterAppearance,
  CoffeePreference,
  HairStyle,
  OutfitStyle,
  ResolvedCharacter,
} from '../types.js';
import { createRng, hashString, pick, sanitizeUsername } from '../utils/safe.js';

const HAIR_STYLES: readonly HairStyle[] = ['short', 'bob', 'spiky', 'wavy', 'bun', 'curly'];
const OUTFIT_STYLES: readonly OutfitStyle[] = ['hoodie', 'apron', 'sweater', 'cardigan', 'jacket'];
const ACCESSORIES: readonly Accessory[] = [
  'none',
  'glasses',
  'beanie',
  'cap',
  'scarf',
  'headphones',
];
const COFFEES: readonly CoffeePreference[] = ['latte', 'espresso', 'matcha', 'cocoa', 'americano'];

const HAIR_COLORS = [
  '#2b1f21',
  '#3f2c27',
  '#593a2b',
  '#7a4e32',
  '#a67346',
  '#42354a',
  '#2c394f',
  '#734048',
] as const;

const SKIN_TONES = ['#f2cbb0', '#e8b695', '#d99e77', '#c2835b', '#a36844', '#f7dcc8'] as const;

const OUTFIT_COLORS = [
  '#54765d', // sage barista
  '#a6574c', // terracotta
  '#486587', // denim slate
  '#7a5980', // muted plum
  '#b57c45', // warm ochre
  '#466e75', // teal
  '#8c4a52', // burgundy
  '#5c6678', // charcoal blue
] as const;

const ACCENT_COLORS = ['#f3bd73', '#ffe4a6', '#d97868', '#80a572', '#9eb8d9', '#e8b5c4'] as const;

const PANTS_COLORS = ['#293347', '#382f33', '#2e3830', '#42362d'] as const;

/**
 * Generates the signature mascot Bean (the café owner).
 * Stable across renders, customizable via user config overrides.
 */
export function createOwnerCharacter(
  username: string,
  overrides?: CharacterAppearance
): ResolvedCharacter {
  const safeName = sanitizeUsername(username);
  return {
    seed: hashString(`owner:${safeName.toLowerCase()}`),
    username: safeName,
    hairStyle: overrides?.hairStyle ?? 'wavy',
    hairColor: overrides?.hairColor ?? '#3b251e',
    skinTone: overrides?.skinTone ?? '#f2cbb0',
    outfitStyle: overrides?.outfitStyle ?? 'apron',
    outfitColor: overrides?.outfitColor ?? '#4d7358',
    accentColor: overrides?.accentColor ?? '#f3bd73',
    pantsColor: '#293347',
    accessory: overrides?.accessory ?? 'none',
    coffee: overrides?.coffee ?? 'latte',
    laptopStickerColor: '#d97868',
    idleVariant: 'type',
  };
}

/**
 * Deterministic collaborator generator.
 * Same GitHub username (or stable numeric user ID) always produces the exact same
 * pixel-art character across different installations of Merge Café.
 */
export function createVisitorCharacter(username: string, userId?: number): ResolvedCharacter {
  const safeName = sanitizeUsername(username);
  const seedKey = userId && userId > 0 ? `ghid:${userId}` : `ghuser:${safeName.toLowerCase()}`;
  const seed = hashString(seedKey);
  const rng = createRng(seed);

  return {
    seed,
    username: safeName,
    hairStyle: pick(rng, HAIR_STYLES),
    hairColor: pick(rng, HAIR_COLORS),
    skinTone: pick(rng, SKIN_TONES),
    outfitStyle: pick(rng, OUTFIT_STYLES),
    outfitColor: pick(rng, OUTFIT_COLORS),
    accentColor: pick(rng, ACCENT_COLORS),
    pantsColor: pick(rng, PANTS_COLORS),
    accessory: pick(rng, ACCESSORIES),
    coffee: pick(rng, COFFEES),
    laptopStickerColor: pick(rng, ACCENT_COLORS),
    idleVariant: pick(rng, ['calm', 'nod', 'sip', 'type'] as const),
  };
}
