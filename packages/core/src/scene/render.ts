import type {
  ActivityState,
  Collaborator,
  MergeCafeConfigInput,
  NormalizedActivity,
  RenderResult,
  TimeOfDay,
} from '../types.js';
import { CANVAS_HEIGHT, CANVAS_WIDTH, MergeCafeConfigSchema } from '../types.js';
import { applyTimeOfDay, resolveTheme } from '../themes/index.js';
import { buildEnvironmentLayers } from './environment.js';
import { createOwnerCharacter, createVisitorCharacter } from '../characters/generator.js';
import { renderCharacterPose, renderMiniLaptop } from '../sprites/characters.js';
import { renderCompanion } from '../sprites/companions.js';
import { renderAchievementDecoration, selectDisplayAchievements } from '../sprites/decorations.js';
import { resolveWeather, renderWeatherLayer } from '../weather/index.js';
import { buildAnimationStyles } from '../animations/index.js';
import { renderNameplate, renderSpeechBubble } from '../engine/bitmapFont.js';
import { escapeXml, hashString, sanitizeText, sanitizeUsername } from '../utils/safe.js';

function resolveTimeOfDay(
  requested: TimeOfDay,
  themeDefault: Exclude<TimeOfDay, 'auto'>,
  timezone: string,
  referenceDate?: Date
): Exclude<TimeOfDay, 'auto'> {
  if (requested !== 'auto') return requested;
  if (!referenceDate) return themeDefault;
  try {
    const hourStr = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hour12: false,
      timeZone: timezone || 'UTC',
    }).format(referenceDate);
    const hour = Number.parseInt(hourStr, 10);
    if (Number.isNaN(hour)) return themeDefault;
    if (hour >= 5 && hour < 8) return 'dawn';
    if (hour >= 8 && hour < 17) return 'day';
    if (hour >= 17 && hour < 20) return 'dusk';
    return 'night';
  } catch {
    return themeDefault;
  }
}

function getOwnerPoses(state: ActivityState) {
  switch (state) {
    case 'QUIET':
      return ['seated_read', 'seated_read', 'seated_sip', 'seated_blink'] as const;
    case 'LIGHT':
      return ['seated_idle', 'seated_type_a', 'seated_sip', 'seated_blink'] as const;
    case 'BUSY':
      return ['seated_type_a', 'seated_type_b', 'seated_type_a', 'seated_sip'] as const;
    case 'CELEBRATING':
      return ['seated_happy', 'seated_wave', 'seated_happy', 'seated_sip'] as const;
    case 'COLLABORATING':
      return ['seated_wave', 'seated_type_a', 'seated_sip', 'seated_happy'] as const;
    case 'RETURNING':
      return ['seated_wave', 'seated_sip', 'seated_type_a', 'seated_blink'] as const;
    case 'FOCUSED':
    default:
      return ['seated_type_a', 'seated_type_b', 'seated_blink', 'seated_sip'] as const;
  }
}

function defaultBubbleFor(collab: Collaborator): string {
  if (collab.bubbleText) return sanitizeText(collab.bubbleText, 12);
  if (collab.referenceLabel) return sanitizeText(collab.referenceLabel, 12);
  switch (collab.interactionType) {
    case 'review':
      return 'LGTM!';
    case 'merge':
      return 'Merged!';
    case 'issue':
      return 'Nice idea!';
    case 'commit':
      return 'Ship it!';
    default:
      return 'Coffee?';
  }
}

function renderSteamWisps(x: number, y: number, color: string, animated: boolean): string {
  const cls = animated ? 'steam-wisp' : '';
  // Delicate curling S-curve pixel steam wisps (no blocky rectangles!)
  return [
    `<path fill="${color}" d="M${x} ${y}h1v1h-1zM${x + 1} ${y - 1}h1v1h-1zM${x} ${y - 2}h1v1h-1z" class="${cls}" opacity="0.52"/>`,
    `<path fill="${color}" d="M${x + 2} ${y - 1}h1v1h-1zM${x + 1} ${y - 2}h1v1h-1zM${x + 2} ${y - 3}h1v1h-1z" class="${cls} steam-b" opacity="0.38"/>`,
    `<path fill="${color}" d="M${x + 1} ${y - 4}h1v1h-1zM${x + 2} ${y - 5}h1v1h-1z" class="${cls} steam-c" opacity="0.28"/>`,
  ].join('');
}

function renderConfetti(animated: boolean): string {
  const pieces = [
    [134, 52, '#ffe4a6'],
    [142, 46, '#f29eb3'],
    [152, 42, '#80a572'],
    [164, 47, '#d97868'],
    [172, 43, '#ffe4a6'],
    [181, 50, '#9eb8d9'],
    [148, 56, '#f3bd73'],
    [168, 54, '#f29eb3'],
  ] as const;
  return pieces
    .map(
      ([px, py, col], i) =>
        `<rect x="${px}" y="${py}" width="2" height="2" fill="${col}" class="${animated ? 'confetti' : ''}" style="animation-delay:${(-i * 0.4).toFixed(2)}s"/>`
    )
    .join('');
}

export interface RenderOptions {
  /** Optional fixed date for deterministic time-of-day tests. */
  now?: Date;
}

export function renderCafeSvg(
  activity: NormalizedActivity,
  configInput: MergeCafeConfigInput,
  options?: RenderOptions
): RenderResult {
  const config = MergeCafeConfigSchema.parse(configInput);
  const safeOwner = sanitizeUsername(config.username || activity.username);
  const cafeTitle = sanitizeText(config.cafeName || `${safeOwner}'s Merge Café`, 32);
  const seed = config.seed ?? hashString(`cafe:${safeOwner.toLowerCase()}`);

  const themeDef = resolveTheme(config.theme, config.paletteOverrides);
  const timeOfDay = resolveTimeOfDay(
    config.timeOfDay,
    themeDef.defaultTimeOfDay,
    config.timezone,
    options?.now
  );
  const pal = applyTimeOfDay(themeDef.palette, timeOfDay, themeDef.id);
  const weather = resolveWeather(config.weather, themeDef.id, activity.activityState);
  const animated = config.animation !== 'static' && !config.reducedMotion;

  // Build layered environment
  const env = buildEnvironmentLayers(pal, themeDef.id, timeOfDay, activity.activityState);

  // Build owner Bean character
  const owner = createOwnerCharacter(safeOwner, config.character);
  const poses = getOwnerPoses(activity.activityState);
  const ownerX = 125;
  const ownerY = 66;
  const ownerMarkup = animated
    ? [
        renderCharacterPose(owner, ownerX, ownerY, poses[0], {
          isOwner: true,
          className: 'owner-f owner-f1',
        }),
        renderCharacterPose(owner, ownerX, ownerY, poses[1], {
          isOwner: true,
          className: 'owner-f owner-f2',
        }),
        renderCharacterPose(owner, ownerX, ownerY, poses[2], {
          isOwner: true,
          className: 'owner-f owner-f3',
        }),
        renderCharacterPose(owner, ownerX, ownerY, poses[3], {
          isOwner: true,
          className: 'owner-f owner-f4',
        }),
      ].join('')
    : renderCharacterPose(owner, ownerX, ownerY, poses[0], { isOwner: true });

  // Owner laptop & glowing cursor on table (crisp subtle keylight on lid, zero foggy smudge!)
  const screenColor = activity.activityState === 'QUIET' ? '#6b85a8' : '#a8ccf5';
  const laptopMarkup = [
    renderMiniLaptop(147, 73, {
      stickerColor: owner.laptopStickerColor,
      screenLit: screenColor,
    }),
    // Crisp 1px screen reflection cast along tabletop right in front of laptop
    `<rect x="148" y="79" width="7" height="1" fill="${screenColor}" opacity="0.45" class="${animated ? 'screen-glow' : ''}"/>`,
    // Tiny blinking cursor pixel inside screen
    `<rect x="150" y="75" width="1" height="1" fill="#ffffff" class="${animated ? 'cursor-blink' : ''}"/>`,
  ].join('');

  // Companion pet curled up on window seat cushion
  const companionMarkup = renderCompanion(config.pet, 91, 72, {
    animated,
    isQuiet: activity.activityState === 'QUIET',
  });

  // Select & filter visitors (excluding self + user exclusion list)
  const excludedSet = new Set([
    safeOwner.toLowerCase(),
    ...config.excludedCollaborators.map((u) => u.toLowerCase()),
  ]);
  const visibleCollabs = config.visitors
    ? activity.collaborators
        .filter((c) => !excludedSet.has(c.username.toLowerCase()))
        .slice(0, config.maxVisitors)
    : [];

  // Seating coordinates for up to 3 visitors (spaced cleanly with zero nameplate overlap!)
  const seatSlots = [
    {
      x: 165,
      y: 66,
      flipX: true,
      hasLaptop: true,
      bubbleTail: 'left' as const,
      bubbleY: 61,
      plateX: 161,
      plateY: 97,
    },
    {
      x: 187,
      y: 67,
      flipX: false,
      hasLaptop: false,
      bubbleTail: 'center' as const,
      bubbleY: 62,
      plateX: 201,
      plateY: 103,
    },
    {
      x: 214,
      y: 67,
      flipX: true,
      hasLaptop: false,
      bubbleTail: 'right' as const,
      bubbleY: 62,
      plateX: 240,
      plateY: 97,
    },
  ];

  const visitorsMarkup: string[] = [];
  const nameplatesMarkup: string[] = [];
  const bubblesMarkup: string[] = [];

  for (let i = 0; i < visibleCollabs.length; i++) {
    const collab = visibleCollabs[i]!;
    const slot = seatSlots[i]!;
    const visitor = createVisitorCharacter(collab.username, collab.id);
    const vPose =
      i === 0
        ? activity.activityState === 'COLLABORATING'
          ? 'seated_sip'
          : 'seated_type_a'
        : i === 1
          ? 'seated_idle'
          : 'seated_sip';
    const breathClass = animated
      ? `visitor-breathe${i > 0 ? ` visitor-breathe-${i + 1}` : ''}`
      : '';
    visitorsMarkup.push(
      `<g class="${breathClass}">${renderCharacterPose(visitor, slot.x, slot.y, vPose, {
        flipX: slot.flipX,
      })}</g>`
    );

    if (slot.hasLaptop) {
      visitorsMarkup.push(
        renderMiniLaptop(156, 74, {
          flipX: true,
          stickerColor: visitor.laptopStickerColor,
          screenLit: '#9cc4e8',
        })
      );
    }

    if (config.showUsernames) {
      // Compact handle (max 10 chars) positioned cleanly with zero overlap!
      const rawHandle = sanitizeText(collab.username, 10).replace(/-$/, '');
      nameplatesMarkup.push(
        renderNameplate(rawHandle, slot.plateX, slot.plateY, {
          bg: pal.nameBg,
          border: pal.nameBorder,
          fg: pal.nameText,
        })
      );
    }

    // Show at most ONE speech bubble at a time (static: first visitor only; animated: non-overlapping sequence)
    if (config.showBubbles && (!animated ? i === 0 : i < 3)) {
      const bubbleText = defaultBubbleFor(collab);
      const bubbleCls = animated ? `visitor-bubble visitor-bubble-${i + 1}` : 'visitor-bubble';
      bubblesMarkup.push(
        renderSpeechBubble(bubbleText, slot.x + 9, slot.bubbleY, {
          bg: pal.bubbleBg,
          border: pal.bubbleBorder,
          fg: pal.bubbleText,
          tailDir: slot.bubbleTail,
          className: bubbleCls,
        })
      );
    }
  }

  // Unlocked permanent achievements & memories
  const displayedAchievements = config.showAchievements
    ? selectDisplayAchievements(activity.achievements.map((a) => a.id))
    : [];
  const achievementsMarkup = displayedAchievements
    .map((ach) => renderAchievementDecoration(ach.id, ach.x, ach.y, pal))
    .join('');

  // Dynamic ambient props: espresso steam, mug steam, clock minute hand, passing cars
  const steamMarkup = [
    renderSteamWisps(142, 72, pal.cream, animated), // Bean's clearly visible mug!
    renderSteamWisps(249, 64, pal.cream, animated), // Espresso steam wand
    renderSteamWisps(250, 6, pal.glassReflect, animated), // Chimney vent puff
  ].join('');

  const clockHand = `<rect x="202" y="42" width="1" height="4" fill="${pal.woodDark}" class="${animated ? 'clock-min' : ''}"/>`;
  const bellMarkup = `<g class="${animated ? 'bell-sway' : ''}"><rect x="54" y="49" width="2" height="2" fill="${pal.brass}"/><rect x="53" y="51" width="4" height="1" fill="${pal.accentGoldLight}"/></g>`;

  // Passing vehicle headlight/taillight streaks on wet bottom street
  const passingCars =
    themeDef.id !== 'forest'
      ? [
          `<g class="car-light-a"><rect x="0" y="114" width="10" height="1" fill="#ffe4a6"/><rect x="10" y="114" width="3" height="2" fill="#fff8e0"/><rect x="-12" y="114" width="8" height="1" fill="#e05c5c" opacity="0.5"/></g>`,
          `<g class="car-light-b"><rect x="0" y="117" width="8" height="1" fill="#ff7373"/><rect x="-10" y="117" width="4" height="1" fill="#ffe4a6" opacity="0.6"/></g>`,
        ].join('')
      : '';

  // Weather layers (back sits behind café cutaway windows; front sits over roof/alleys/street)
  const weatherBack = renderWeatherLayer(weather, pal, seed, { animated, scope: 'back' });
  const weatherFront = renderWeatherLayer(weather, pal, seed, { animated, scope: 'front' });

  // Owner subtle plaque caption (optional, off by default for pure art look)
  const ownerBadge = config.showCaption
    ? renderNameplate(`${safeOwner} / ${activity.activityState}`, 156, 20, {
        bg: pal.nameBg,
        border: pal.nameBorder,
        fg: pal.nameText,
      })
    : '';

  const celebrationMarkup =
    activity.activityState === 'CELEBRATING' ? renderConfetti(animated) : '';

  const ariaDesc = `${cafeTitle}: ${themeDef.name} scene in ${activity.activityState} state with ${visibleCollabs.length} visiting collaborator${visibleCollabs.length === 1 ? '' : 's'}.`;

  const styles = buildAnimationStyles(config.animation, config.reducedMotion);

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}" width="100%" role="img" aria-labelledby="mc-title mc-desc" shape-rendering="crispEdges">`,
    `<title id="mc-title">${escapeXml(cafeTitle)}</title>`,
    `<desc id="mc-desc">${escapeXml(ariaDesc)}</desc>`,
    // Ensure CSS inside <style> never contains raw XML-breaking chars
    `<style><![CDATA[${styles}]]></style>`,
    // Layer 1: Sky, distant city / sakura / forest backdrop
    env.skyAndCity,
    env.cityWindowFlicker,
    // Layer 2: Back weather (visible through café windows & alleys!)
    weatherBack,
    // Layer 3: Café interior shell (with punched window holes!)
    env.interiorWallAndFloor,
    // Layer 4: Window reflections
    env.windowGlassOverlay,
    // Layer 5: Furniture, espresso bar, clock, chalkboard, plants
    env.furniture,
    clockHand,
    bellMarkup,
    // Layer 6: Soft volumetric lighting cones BEHIND characters (so faces stay crisp!)
    env.lightingAndGlows,
    // Layer 7: Permanent memories & unlocked decorations
    achievementsMarkup,
    // Layer 8: Companion pet, Bean (owner), laptop, visitors
    companionMarkup,
    ownerMarkup,
    laptopMarkup,
    visitorsMarkup.join(''),
    // Layer 9: Steam and celebration sparkles
    steamMarkup,
    celebrationMarkup,
    // Layer 10: Foreground wet street reflections + passing car lights
    env.foregroundStreet,
    passingCars,
    // Layer 11: Foreground weather (rain on eaves/alleys/street, petals, fireflies)
    weatherFront,
    // Layer 12: Crisp pixel speech bubbles & nameplates (always legible on top)
    bubblesMarkup.join(''),
    nameplatesMarkup.join(''),
    ownerBadge,
    `</svg>`,
  ].join('');

  return {
    svg,
    byteLength: new TextEncoder().encode(svg).byteLength,
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    theme: themeDef.id,
    state: activity.activityState,
    weather,
    timeOfDay,
    visibleVisitors: visibleCollabs.map((c) => c.username),
    unlockedAchievements: displayedAchievements.map((a) => a.id),
    staticFallback: !animated,
  };
}
