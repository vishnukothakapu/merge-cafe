import type { AchievementId } from '../types.js';
import type { ThemePalette } from '../themes/index.js';
import { defineSprite, PixelCanvas, renderSprite } from '../engine/pixel.js';
import { drawPixelText } from '../engine/bitmapFont.js';

export interface AchievementDefinition {
  id: AchievementId;
  name: string;
  description: string;
  slot:
    | 'wall_center_top'
    | 'wall_center_left'
    | 'wall_center_right'
    | 'window_ledge_left'
    | 'door_right'
    | 'shelf_left'
    | 'shelf_right'
    | 'counter_right'
    | 'roof_sign'
    | 'table_accent';
  priority: number;
  x: number;
  y: number;
}

export const ACHIEVEMENT_REGISTRY: readonly AchievementDefinition[] = [
  {
    id: 'stars_1000',
    name: 'Golden Café Sign',
    description: 'Earned 1,000+ stars across public repositories.',
    slot: 'roof_sign',
    priority: 100,
    x: 136,
    y: 9,
  },
  {
    id: 'stars_500',
    name: 'Starlight Wall Crest',
    description: 'Earned 500+ stars across public repositories.',
    slot: 'wall_center_top',
    priority: 90,
    x: 212,
    y: 38,
  },
  {
    id: 'first_merged_pr',
    name: 'Framed PR Certificate',
    description: 'Merged your first public pull request.',
    slot: 'wall_center_left',
    priority: 80,
    x: 184,
    y: 40,
  },
  {
    id: 'first_contributor',
    name: 'Commemorative Photo',
    description: 'Welcomed your first external contributor.',
    slot: 'wall_center_right',
    priority: 75,
    x: 212,
    y: 55,
  },
  {
    id: 'first_external_pr',
    name: 'Journey Photograph',
    description: 'Contributed a PR to another developer’s repo.',
    slot: 'window_ledge_left',
    priority: 70,
    x: 123,
    y: 42,
  },
  {
    id: 'multi_org_contributor',
    name: 'Travel Postcards',
    description: 'Contributed to multiple GitHub organizations.',
    slot: 'door_right',
    priority: 65,
    x: 65,
    y: 39,
  },
  {
    id: 'stars_100',
    name: 'Golden Coffee Cup',
    description: 'Earned 100+ stars across public repositories.',
    slot: 'shelf_left',
    priority: 85,
    x: 232,
    y: 38,
  },
  {
    id: 'stars_50',
    name: 'Mini Bookshelf',
    description: 'Earned 50+ stars across public repositories.',
    slot: 'shelf_right',
    priority: 60,
    x: 256,
    y: 37,
  },
  {
    id: 'first_release',
    name: 'Release Mug',
    description: 'Published your first repository release.',
    slot: 'counter_right',
    priority: 78,
    x: 263,
    y: 52,
  },
  {
    id: 'github_anniversary',
    name: 'Birthday Cake',
    description: 'Celebrating your GitHub anniversary!',
    slot: 'table_accent',
    priority: 95,
    x: 204,
    y: 74,
  },
  {
    id: 'stars_10',
    name: 'Lucky Sprout Plant',
    description: 'Earned 10+ stars across public repositories.',
    slot: 'table_accent',
    priority: 55,
    x: 112,
    y: 71,
  },
  {
    id: 'frequent_collaborator',
    name: 'Reserved Table Card',
    description: 'Shared the café repeatedly with a frequent collaborator.',
    slot: 'table_accent',
    priority: 72,
    x: 199,
    y: 78,
  },
];

export function renderAchievementDecoration(
  id: AchievementId,
  x: number,
  y: number,
  pal: ThemePalette
): string {
  const gold = pal.accentGold;
  const goldL = pal.accentGoldLight;
  const wood = pal.woodDark;
  const cream = pal.cream;
  const coral = pal.accentCoral;
  const green = pal.plantMid;
  const greenL = pal.plantLight;

  switch (id) {
    case 'first_merged_pr':
      return renderSprite(
        defineSprite('ach_cert', { o: wood, g: gold, w: cream, r: coral, k: '#6b4944' }, [
          'ggggggggg',
          'gwwwwwwwg',
          'gwkkkkkwg',
          'gwkkwkkwg',
          'gwkwwwkwg',
          'gwwwwwrwg',
          'ggggggggg',
        ]),
        x,
        y
      );
    case 'first_contributor':
    case 'first_external_pr':
      return renderSprite(
        defineSprite('ach_photo', { o: wood, w: cream, s: '#597a99', g: green, r: coral }, [
          'oooooooo',
          'owsssswo',
          'owsgsswo',
          'owggrgwo',
          'owwwwwwo',
          'oooooooo',
        ]),
        x,
        y
      );
    case 'multi_org_contributor':
      return renderSprite(
        defineSprite('ach_postcards', { o: wood, w: cream, r: coral, b: '#6380a6', g: goldL }, [
          'ooooo...',
          'owwro...',
          'owbbooo.',
          'oooowgwo',
          '...owbwo',
          '...ooooo',
        ]),
        x,
        y
      );
    case 'stars_100':
      return renderSprite(
        defineSprite('ach_gold_cup', { o: wood, g: gold, l: goldL, d: '#9c6333' }, [
          '..o..',
          'olggo',
          'ogdg.',
          'oggg.',
          '.ooo.',
          'ogggo',
        ]),
        x,
        y
      );
    case 'stars_500':
      return renderSprite(
        defineSprite('ach_crest', { o: wood, g: gold, l: goldL, r: coral }, [
          '..olo..',
          '.olrlo.',
          'oglllgo',
          '.oglgo.',
          '..ogo..',
        ]),
        x,
        y
      );
    case 'stars_1000': {
      // Crisp glowing golden rooftop sign reading "CAFE" in pixel bitmap font
      const c = new PixelCanvas(42, 9);
      c.fillRect(1, 0, 40, 9, gold);
      c.fillRect(0, 1, 42, 7, gold);
      c.fillRect(2, 1, 38, 7, '#322021');
      c.hline(2, 0, 38, goldL);
      c.hline(2, 8, 38, '#96612d');
      // Small coffee-cup pixel icon on left
      c.fillRect(5, 3, 4, 3, goldL);
      c.set(9, 4, goldL);
      c.hline(5, 6, 4, gold);
      // Draw "MERGE" crisply in warm gold light
      drawPixelText(c, 'CAFE', 14, 2, goldL);
      c.set(35, 3, gold);
      c.set(36, 4, goldL);
      c.set(35, 5, gold);
      return c.toSvgPaths({ offsetX: x, offsetY: y });
    }
    case 'stars_10':
      return renderSprite(
        defineSprite('ach_sprout', { o: wood, g: green, l: greenL, p: coral }, [
          '.lo.ol.',
          '.lgggl.',
          '..ogo..',
          '.opppo.',
          '.opppo.',
          '..ooo..',
        ]),
        x,
        y
      );
    case 'stars_50':
      return renderSprite(
        defineSprite('ach_books', { o: wood, r: coral, g: green, b: '#637ba3', y: gold }, [
          'orogoboy.',
          'orogoboy.',
          'orogoboy.',
          'ooooooooo',
        ]),
        x,
        y
      );
    case 'first_release':
      return renderSprite(
        defineSprite('ach_rel_mug', { o: wood, c: coral, w: cream, g: goldL }, [
          '.oo..',
          'occco',
          'ocgco',
          'occco',
          '.ooo.',
        ]),
        x,
        y
      );
    case 'github_anniversary':
      return renderSprite(
        defineSprite('ach_cake', { o: wood, w: cream, r: coral, f: '#ffe899', c: '#d9917e' }, [
          '..f..',
          '..o..',
          '.www.',
          'orwro',
          'occco',
          'owwwo',
          'ooooo',
        ]),
        x,
        y
      );
    case 'frequent_collaborator':
      return renderSprite(
        defineSprite('ach_reserved', { o: wood, g: gold, w: cream }, [
          'ooooo',
          'oggwo',
          'owwwo',
          'ooooo',
        ]),
        x,
        y
      );
  }
}

export function selectDisplayAchievements(
  unlockedIds: readonly AchievementId[],
  maxSlots = 12
): AchievementDefinition[] {
  const unlockedSet = new Set(unlockedIds);
  const candidates = ACHIEVEMENT_REGISTRY.filter((def) => unlockedSet.has(def.id)).sort(
    (a, b) => b.priority - a.priority
  );
  const occupiedSlots = new Set<string>();
  const picked: AchievementDefinition[] = [];
  for (const def of candidates) {
    if (picked.length >= maxSlots) break;
    // Allow multiple table_accent decorations at distinct coordinates
    const slotKey = def.slot === 'table_accent' ? `${def.slot}:${def.x}:${def.y}` : def.slot;
    if (occupiedSlots.has(slotKey)) continue;
    occupiedSlots.add(slotKey);
    picked.push(def);
  }
  return picked;
}
