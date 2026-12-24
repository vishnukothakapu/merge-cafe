import type { ActivityState, ThemeId, TimeOfDay } from '../types.js';
import type { ThemePalette } from '../themes/index.js';
import { PixelCanvas } from '../engine/pixel.js';
import { createRng, mixHex, randInt } from '../utils/safe.js';

/**
 * Handcrafted 320x120 pixel-art cutaway café environment.
 * Senior pixel-art pass:
 * - Organic, non-repetitive city skyline with silhouettes, balconies, signage, and haze
 * - Crisp dark outlines, bevels, and shading ramps on all furniture & coffee equipment
 * - Contact shadows (ambient occlusion) grounding every object on floors, counters, and walls
 * - Warm 1px specular rim-light spilling onto surfaces directly beneath pendant lamps
 */

export interface EnvironmentLayers {
  skyAndCity: string;
  cityWindowFlicker: string;
  interiorWallAndFloor: string;
  furniture: string;
  windowGlassOverlay: string;
  lightingAndGlows: string;
  foregroundStreet: string;
}

function drawSkyGradient(c: PixelCanvas, pal: ThemePalette, tod: Exclude<TimeOfDay, 'auto'>): void {
  // Smooth pixel-art sky bands with restrained Bayer-like transitions
  c.fillRect(0, 0, 320, 11, pal.skyTop);
  c.ditherRect(0, 9, 320, 4, pal.skyTop, pal.skyMid);
  c.fillRect(0, 13, 320, 17, pal.skyMid);
  c.ditherRect(0, 28, 320, 5, pal.skyMid, pal.skyLow);
  c.fillRect(0, 33, 320, 26, pal.skyLow);
  c.ditherRect(0, 57, 320, 6, pal.skyLow, pal.skyHorizon);
  c.fillRect(0, 63, 320, 46, pal.skyHorizon);

  if (tod !== 'day' && tod !== 'dusk') {
    const starRng = createRng(90210);
    for (let i = 0; i < 24; i++) {
      const sx = randInt(starRng, 4, 315);
      const sy = randInt(starRng, 2, 17);
      const bright = i % 5 === 0 ? pal.moon : pal.star;
      c.set(sx, sy, bright);
      if (i === 3 || i === 14) {
        c.set(sx - 1, sy, pal.skyLow);
        c.set(sx + 1, sy, pal.skyLow);
      }
    }
    // Delicate crescent moon with faint soft halo
    const mx = 22;
    const my = 7;
    c.fillEllipse(mx, my, 5, 5, mixHex(pal.skyTop, pal.moon, 0.2));
    c.fillEllipse(mx, my, 4, 4, pal.moon);
    c.fillEllipse(mx + 2, my - 1, 3.6, 3.6, pal.skyTop);
    c.set(mx - 2, my + 2, pal.moonShade);
  } else if (tod === 'dusk') {
    const starRng = createRng(90211);
    for (let i = 0; i < 14; i++) {
      c.set(randInt(starRng, 6, 314), randInt(starRng, 2, 13), pal.star);
    }
    // Soft wispy dusk clouds
    c.hline(12, 14, 18, mixHex(pal.skyMid, pal.skyHorizon, 0.35));
    c.hline(16, 13, 12, mixHex(pal.skyLow, pal.skyHorizon, 0.45));
    c.hline(230, 12, 22, mixHex(pal.skyMid, pal.skyHorizon, 0.35));
    c.hline(235, 11, 12, mixHex(pal.skyLow, pal.skyHorizon, 0.5));
  } else {
    const drawCloud = (cx: number, cy: number, w: number) => {
      c.fillRect(cx, cy + 2, w, 3, '#e8f3fa');
      c.fillRect(cx + 3, cy, w - 6, 3, '#ffffff');
      c.fillRect(cx + 6, cy - 2, w - 12, 2, '#ffffff');
    };
    drawCloud(18, 8, 22);
    drawCloud(112, 6, 26);
    drawCloud(228, 9, 24);
  }
}

/**
 * Hand-composed organic Tokyo skyline — NO uniform repeating window grids!
 * Features varied apartment blocks, shop awnings, rooftop water towers,
 * hazy background towers, irregular cozy lit windows with curtains, and signage.
 */
function drawMidnightCity(
  c: PixelCanvas,
  flicker: PixelCanvas,
  pal: ThemePalette,
  tod: Exclude<TimeOfDay, 'auto'>
): void {
  const rng = createRng(7331);
  const farHaze = mixHex(pal.skyLow, pal.cityFar, 0.65);

  // Layer A: Distant atmospheric skyscraper silhouettes (mostly unlit, hazy depth)
  const farTowers = [
    [0, 32, 22],
    [18, 19, 18],
    [35, 28, 20],
    [68, 14, 24],
    [94, 22, 18],
    [110, 6, 16], // tall distant radio tower
    [126, 20, 22],
    [148, 11, 20],
    [170, 24, 24],
    [206, 13, 24],
    [234, 18, 20],
    [258, 10, 22],
    [282, 26, 20],
    [300, 36, 20],
  ] as const;

  for (const [bx, by, bw] of farTowers) {
    c.fillRect(bx, by, bw, 108 - by, farHaze);
    c.hline(bx, by, bw, mixHex(farHaze, pal.cityEdge, 0.35));
    // Distant rooftop antenna / crane silhouette
    if (bx === 110) {
      c.vline(bx + 8, 1, 5, farHaze);
      c.hline(bx + 5, 3, 7, farHaze);
    } else if (bx === 148 || bx === 258) {
      c.vline(bx + 4, by - 4, 4, farHaze);
    }
    // Just a few tiny distant pinprick lights
    if (tod !== 'day') {
      for (let i = 0; i < 4; i++) {
        if (rng() > 0.45) {
          c.set(
            bx + randInt(rng, 2, bw - 3),
            by + randInt(rng, 4, 26),
            mixHex(pal.windowLitSoft, farHaze, 0.4)
          );
        }
      }
    }
  }

  // Layer B: Hand-composed mid-ground apartment blocks & tiny street shops
  interface BuildingSpec {
    x: number;
    y: number;
    w: number;
    tone: string;
    litWindows: [number, number, number, 'warm' | 'soft' | 'cool' | 'flicker'][];
    hasTank?: boolean;
    hasSign?: 'coral' | 'teal' | 'amber';
  }

  const buildings: BuildingSpec[] = [
    // Left alley (x: 0..38)
    {
      x: 0,
      y: 44,
      w: 17,
      tone: pal.cityMid,
      litWindows: [
        [3, 52, 4, 'warm'],
        [10, 52, 3, 'soft'],
        [3, 66, 3, 'cool'],
        [9, 78, 4, 'warm'],
        [4, 90, 5, 'soft'],
      ],
      hasTank: true,
    },
    {
      x: 16,
      y: 34,
      w: 22,
      tone: pal.cityNear,
      litWindows: [
        [20, 42, 4, 'soft'],
        [28, 42, 3, 'cool'],
        [21, 56, 6, 'warm'],
        [20, 70, 3, 'flicker'],
        [28, 70, 4, 'soft'],
        [22, 82, 5, 'warm'],
      ],
      hasSign: 'coral',
    },
    // Seen through Window 1 (x: 76..120) — atmospheric Tokyo apartments!
    {
      x: 74,
      y: 38,
      w: 20,
      tone: mixHex(pal.cityMid, pal.cityFar, 0.35),
      litWindows: [
        [79, 44, 5, 'soft'],
        [86, 52, 3, 'warm'],
        [79, 60, 4, 'cool'],
        [85, 68, 5, 'warm'],
      ],
    },
    {
      x: 94,
      y: 30,
      w: 28,
      tone: pal.cityNear,
      litWindows: [
        [98, 40, 6, 'warm'],
        [109, 40, 4, 'cool'],
        [99, 50, 3, 'flicker'],
        [107, 52, 6, 'soft'],
        [100, 63, 7, 'warm'],
        [111, 64, 4, 'soft'],
      ],
      hasSign: 'amber',
    },
    // Seen through Window 2 (x: 131..177) — balanced silhouette + warm clusters!
    {
      x: 129,
      y: 42,
      w: 22,
      tone: mixHex(pal.cityMid, pal.cityFar, 0.25),
      litWindows: [
        [134, 48, 5, 'cool'],
        [141, 48, 4, 'warm'],
        [135, 60, 6, 'soft'],
        [143, 66, 3, 'warm'],
      ],
    },
    {
      x: 151,
      y: 32,
      w: 29,
      tone: pal.cityNear,
      litWindows: [
        [156, 42, 4, 'warm'],
        [164, 42, 6, 'soft'],
        [155, 54, 7, 'warm'],
        [167, 54, 4, 'flicker'],
        [158, 66, 5, 'cool'],
      ],
      hasSign: 'teal',
    },
    // Right alley (x: 280..320)
    {
      x: 280,
      y: 36,
      w: 22,
      tone: pal.cityNear,
      litWindows: [
        [284, 44, 4, 'warm'],
        [292, 44, 3, 'cool'],
        [285, 58, 6, 'soft'],
        [284, 74, 4, 'warm'],
        [291, 88, 5, 'soft'],
      ],
      hasTank: true,
    },
    {
      x: 300,
      y: 50,
      w: 20,
      tone: pal.cityMid,
      litWindows: [
        [304, 58, 4, 'warm'],
        [311, 58, 3, 'soft'],
        [305, 72, 6, 'cool'],
        [304, 86, 4, 'warm'],
      ],
    },
  ];

  for (const b of buildings) {
    c.fillRect(b.x, b.y, b.w, 108 - b.y, b.tone);
    // Crisp sunlit/moonlit roof coping & left-edge shadow
    c.hline(b.x, b.y, b.w, pal.cityEdge);
    c.vline(b.x, b.y, 108 - b.y, mixHex(b.tone, pal.streetDark, 0.35));
    // Subtle dark recessed cornice & horizontal balcony ledges
    for (let ly = b.y + 13; ly < 92; ly += 14) {
      c.hline(b.x + 1, ly, b.w - 2, mixHex(b.tone, pal.streetDark, 0.25));
    }
    if (b.hasTank) {
      c.fillRect(b.x + 4, b.y - 4, 6, 4, pal.cityNear);
      c.hline(b.x + 4, b.y - 4, 6, pal.cityEdge);
      c.vline(b.x + 5, b.y - 1, 1, pal.streetDark);
      c.vline(b.x + 8, b.y - 1, 1, pal.streetDark);
    }
    // Draw varied windows with soft shade/curtain details (zero robotic grids!)
    for (const [wx, wy, ww, kind] of b.litWindows) {
      const col =
        kind === 'warm' || kind === 'flicker'
          ? pal.windowLitWarm
          : kind === 'soft'
            ? pal.windowLitSoft
            : pal.windowLitCool;
      const target = kind === 'flicker' && tod !== 'day' ? flicker : c;
      // Dark window frame recess
      c.fillRect(wx - 1, wy - 1, ww + 2, 5, pal.windowDark);
      target.fillRect(wx, wy, ww, 3, col);
      // Tiny window sill & soft curtain shade on 1 side for lived-in warmth!
      c.hline(wx, wy + 3, ww, pal.cityEdge);
      if (ww >= 5) {
        target.vline(wx, wy, 3, mixHex(col, pal.windowDark, 0.38));
      }
      if (ww >= 6) {
        target.set(wx + Math.floor(ww / 2), wy + 2, mixHex(col, '#ffffff', 0.35));
      }
    }
    // Subtle out-of-focus neon fascia hint (restrained, never overpowering!)
    if (b.hasSign && tod !== 'day') {
      const signCol =
        b.hasSign === 'coral' ? '#b85c58' : b.hasSign === 'teal' ? '#4f858a' : '#c9934c';
      c.fillRect(b.x + 3, b.y + 4, 2, 7, signCol);
      c.set(b.x + 3, b.y + 5, mixHex(signCol, '#ffffff', 0.45));
    }
  }

  // Ground-floor distant warm blur behind left alley
  c.fillRect(2, 92, 10, 14, pal.windowDark);
  c.fillRect(3, 94, 8, 6, mixHex(pal.cityMid, pal.windowLitSoft, 0.3));

  // Left & Right wooden utility poles with crossarms, transformer box & sagging cables
  c.fillRect(10, 10, 3, 98, pal.pole);
  c.vline(12, 10, 98, pal.poleLight);
  c.fillRect(8, 28, 4, 6, pal.cityNear); // tiny pole transformer drum
  c.hline(8, 28, 4, pal.poleLight);
  c.hline(3, 18, 16, pal.pole);
  c.hline(5, 24, 12, pal.pole);
  c.set(4, 17, pal.poleLight);
  c.set(17, 17, pal.poleLight);

  c.fillRect(307, 14, 3, 94, pal.pole);
  c.vline(307, 14, 94, pal.poleLight);
  c.hline(299, 21, 17, pal.pole);
  c.hline(302, 27, 12, pal.pole);

  // Subtle catenary power cables sweeping over the café roofline
  for (let x = 11; x <= 307; x++) {
    const t = (x - 11) / (307 - 11);
    const sag1 = Math.sin(t * Math.PI) * 9;
    const sag2 = Math.sin(t * Math.PI) * 12;
    c.set(x, Math.round(18 + sag1 * 0.45), pal.cable);
    c.set(x, Math.round(24 + sag2 * 0.35), pal.cable);
  }
  c.line(0, 14, 10, 18, pal.cable);
  c.line(0, 22, 10, 24, pal.cable);
  c.line(309, 21, 319, 16, pal.cable);

  // Right alley curved Japanese streetlamp
  c.fillRect(293, 66, 2, 42, pal.pole);
  c.vline(293, 66, 42, pal.poleLight);
  c.hline(288, 65, 6, pal.poleLight);
  c.fillRect(286, 66, 4, 2, pal.bulb);
}

function drawSakuraBackdrop(c: PixelCanvas, pal: ThemePalette): void {
  for (let x = 0; x < 320; x++) {
    const hillY = 58 - Math.round(Math.sin(x * 0.024) * 10 + Math.cos(x * 0.011) * 6);
    c.vline(x, hillY, 108 - hillY, pal.cityFar);
  }
  // Distant Japanese pagoda silhouetted behind Window 1
  c.fillRect(92, 40, 10, 28, pal.cityMid);
  c.hline(88, 42, 18, pal.cityNear);
  c.hline(89, 49, 16, pal.cityNear);
  c.hline(87, 56, 20, pal.cityNear);
  c.vline(97, 33, 7, pal.cityNear);
  c.set(95, 45, pal.windowLitWarm);
  c.set(98, 45, pal.windowLitWarm);

  // Richer multi-tone sakura blossom trees with gnarly dark branches
  const drawTree = (trunkX: number, dir: number) => {
    c.fillRect(trunkX, 50, 5, 58, pal.beamDark);
    c.vline(trunkX + 4, 50, 58, pal.beamMid);
    c.line(trunkX + 2, 58, trunkX + dir * 24, 37, pal.beamDark);
    c.line(trunkX + 2, 52, trunkX + dir * 16, 27, pal.beamDark);
    const blobs: [number, number, number, number][] = [
      [trunkX + dir * 8, 30, 16, 11],
      [trunkX + dir * 22, 34, 14, 10],
      [trunkX - dir * 4, 40, 12, 9],
      [trunkX + dir * 14, 44, 13, 8],
    ];
    for (const [bx, by, rx, ry] of blobs) {
      c.fillEllipse(bx, by + 2, rx, ry, pal.cityEdge);
      c.fillEllipse(bx, by, rx - 1, ry - 1, pal.petalA);
      c.fillEllipse(bx - 2, by - 2, rx - 4, ry - 3, pal.petalB);
    }
  };
  drawTree(12, 1);
  drawTree(304, -1);

  // Warm paper lane lanterns with dark caps & posts
  for (const lx of [26, 290]) {
    c.fillRect(lx + 2, 72, 2, 36, pal.woodDark);
    c.fillRect(lx, 74, 6, 8, pal.woodDark);
    c.fillRect(lx + 1, 75, 4, 6, pal.lanternBody);
    c.fillRect(lx + 2, 76, 2, 4, pal.lanternGlow);
  }
}

function drawForestBackdrop(c: PixelCanvas, pal: ThemePalette): void {
  for (let x = 0; x < 320; x++) {
    const ridgeY = 56 - Math.round(Math.sin(x * 0.03) * 8 + Math.cos(x * 0.015) * 6);
    c.vline(x, ridgeY, 108 - ridgeY, pal.cityFar);
  }

  const drawPine = (px: number, topY: number, height: number, color: string, hi: string) => {
    c.fillRect(px - 1, topY + height - 8, 3, 18, pal.beamDark);
    const tiers = 5;
    for (let t = 0; t < tiers; t++) {
      const ty = topY + Math.floor((t * (height - 6)) / tiers);
      const halfW = 4 + t * 3;
      const tierH = 10 + t;
      for (let dy = 0; dy < tierH; dy++) {
        const w = Math.max(1, Math.floor((halfW * (dy + 1)) / tierH));
        c.hline(px - w, ty + dy, w * 2 + 1, color);
        if (dy < 3) c.hline(px - w + 1, ty + dy, Math.max(1, w), hi);
      }
    }
  };

  const pines: [number, number, number][] = [
    [10, 26, 62],
    [28, 34, 58],
    [82, 22, 60],
    [108, 30, 56],
    [146, 20, 62],
    [172, 28, 56],
    [288, 22, 66],
    [308, 32, 58],
  ];
  for (const [px, ty, h] of pines) {
    drawPine(px, ty, h, pal.cityNear, pal.plantMid);
  }

  c.fillEllipse(18, 102, 16, 7, pal.plantDark);
  c.fillEllipse(20, 100, 12, 5, pal.plantMid);
  c.fillEllipse(300, 102, 16, 7, pal.plantDark);
  c.fillEllipse(298, 100, 12, 5, pal.plantMid);

  // Wooden trail signpost + brass hanging lantern
  c.fillRect(294, 72, 2, 36, pal.woodDark);
  c.fillRect(288, 75, 14, 5, pal.woodMid);
  c.hline(289, 75, 12, pal.woodLight);
  c.fillRect(290, 81, 4, 5, pal.woodDark);
  c.fillRect(291, 82, 2, 3, pal.lanternGlow);
}

function drawCafeInterior(c: PixelCanvas, pal: ThemePalette, themeId: ThemeId): void {
  const ao = mixHex(pal.wallOutline, '#0d090b', 0.45);
  const floorAo = mixHex(pal.floorDark, '#120a09', 0.45);

  // === Foundation stone plinth (y: 104..108) ===
  c.fillRect(36, 104, 248, 4, pal.foundation);
  c.hline(36, 104, 248, pal.foundationLight);
  c.hline(36, 107, 248, pal.streetDark);
  for (let x = 40; x < 282; x += 14) {
    c.vline(x, 104, 4, pal.streetDark);
  }

  // === Interior warm wall plaster & depth shading (x: 42..278, y: 31..95) ===
  c.fillRect(42, 31, 236, 48, pal.wallPlaster);
  // Subtle ambient occlusion band directly beneath ceiling beams
  c.fillRect(42, 31, 236, 4, pal.wallPlasterShade);
  c.hline(42, 35, 236, mixHex(pal.wallPlaster, pal.wallPlasterShade, 0.55));
  // Subtle vertical plaster corner shadows along left & right walls
  c.fillRect(42, 31, 2, 48, pal.wallPlasterShade);
  c.fillRect(276, 31, 2, 48, pal.wallPlasterShade);

  // === Lower walnut wainscoting panel (y: 78..95) ===
  c.fillRect(42, 78, 236, 17, pal.wainscotMid);
  // Crisp beveled chair-rail molding at y=77..78
  c.hline(42, 76, 236, pal.wallOutline);
  c.hline(42, 77, 236, pal.wainscotLight);
  c.hline(42, 78, 236, pal.wallOutline);
  for (let x = 46; x < 276; x += 7) {
    c.vline(x, 79, 14, pal.wainscotDark);
    c.vline(x + 1, 79, 14, mixHex(pal.wainscotMid, pal.wainscotLight, 0.2));
  }
  // Baseboard trim with contact shadow onto floorboards
  c.fillRect(42, 92, 236, 3, pal.beamDark);
  c.hline(42, 92, 236, pal.beamLight);
  c.hline(42, 95, 236, ao);

  // === Rich Wooden Floorboards (y: 96..104) ===
  c.fillRect(40, 96, 240, 8, pal.floorMid);
  c.hline(40, 96, 240, pal.floorLight);
  c.hline(40, 99, 240, pal.floorDark);
  c.hline(40, 102, 240, pal.floorDark);
  for (let x = 44; x < 276; x += 16) {
    c.vline(x, 96, 3, pal.floorDark);
    c.vline(x + 8, 99, 3, pal.floorDark);
    c.vline(x + 4, 102, 2, pal.floorDark);
    // Tiny wood-grain highlight dashes
    c.hline(x + 2, 97, 3, pal.floorLight);
    c.hline(x + 10, 100, 3, pal.floorLight);
  }
  // Warm pools of lamplight painted softly into wood floorboards
  c.fillRect(136, 96, 38, 2, pal.floorGlow);
  c.hline(142, 98, 26, pal.floorLight);
  c.hline(131, 96, 5, pal.floorLight);
  c.hline(174, 96, 5, pal.floorLight);
  c.fillRect(236, 96, 32, 2, pal.floorGlow);
  c.hline(242, 98, 20, pal.floorLight);
  c.hline(231, 96, 5, pal.floorLight);
  c.hline(268, 96, 5, pal.floorLight);

  // === Grounding floor AO contact shadows under furniture ===
  c.hline(44, 95, 22, floorAo); // entrance door threshold
  c.hline(66, 95, 8, floorAo); // umbrella stand
  c.hline(75, 95, 46, floorAo); // window bench
  c.hline(119, 95, 9, floorAo); // monstera pot
  c.hline(127, 95, 13, floorAo); // Bean's chair
  c.hline(142, 95, 25, floorAo); // Bean's table
  c.hline(169, 95, 13, floorAo); // Visitor #1 chair
  c.hline(191, 95, 34, floorAo); // Bistro stools & table
  c.hline(228, 95, 48, floorAo); // Espresso counter

  // === Huge Panoramic Street Windows (punched holes reveal organic night city!) ===
  const cutWindow = (wx: number, wy: number, ww: number, wh: number) => {
    for (let y = wy; y < wy + wh; y++) {
      for (let x = wx; x < wx + ww; x++) {
        c.set(x, y, null);
      }
    }
    // Deep warm timber frame + outer AO shadow line
    c.strokeRect(wx - 2, wy - 2, ww + 4, wh + 4, pal.frameDark);
    c.strokeRect(wx - 1, wy - 1, ww + 2, wh + 2, pal.frameMid);
    c.hline(wx - 2, wy + wh + 2, ww + 4, ao);
    // Warm sunlit/lamplit window sill ledge
    c.fillRect(wx - 3, wy + wh, ww + 6, 3, pal.woodMid);
    c.hline(wx - 3, wy + wh, ww + 6, pal.woodLight);
    c.hline(wx - 3, wy + wh + 2, ww + 6, pal.woodDark);
    // Crisp divided-light mullions
    const midX = wx + Math.floor(ww / 2);
    const midY = wy + Math.floor(wh * 0.42);
    c.fillRect(midX, wy, 2, wh, pal.frameDark);
    c.vline(midX + 1, wy, wh, pal.frameMid);
    c.hline(wx, midY, ww, pal.frameDark);
    c.hline(wx, midY + 1, ww, pal.frameMid);
    // Inner top recess rim
    c.hline(wx, wy, ww, pal.frameDark);
  };

  cutWindow(76, 39, 44, 38);
  cutWindow(131, 39, 46, 36);

  // === Detailed Wooden Entrance Door (x: 44..66, y: 48..95) ===
  c.fillRect(43, 47, 24, 49, ao); // recessed door frame AO
  c.fillRect(44, 48, 22, 47, pal.frameDark);
  c.fillRect(45, 50, 20, 45, pal.woodMid);
  c.vline(46, 50, 45, pal.woodLight);
  c.vline(64, 50, 45, pal.woodDark);
  // Transom shadow under lintel
  c.hline(45, 50, 20, pal.woodDark);
  // Frosted rainy upper glass pane
  for (let y = 54; y < 74; y++) {
    for (let x = 48; x < 62; x++) {
      c.set(x, y, null);
    }
  }
  c.strokeRect(48, 54, 14, 20, pal.frameDark);
  c.hline(48, 64, 14, pal.frameDark);
  c.vline(55, 54, 20, pal.frameDark);
  // Cozy hanging wooden "OPEN" placard with tiny cord
  c.set(55, 59, pal.creamShade);
  c.fillRect(51, 60, 8, 6, pal.cream);
  c.strokeRect(51, 60, 8, 6, pal.woodDark);
  c.hline(52, 62, 6, pal.accentCoral);
  c.hline(53, 64, 4, pal.woodMid);
  // Recessed beveled lower wooden panel + brass kickplate
  c.strokeRect(48, 78, 14, 13, pal.woodDark);
  c.fillRect(49, 79, 12, 11, pal.wainscotLight);
  c.hline(49, 79, 12, pal.woodLight);
  c.hline(49, 90, 12, pal.wainscotDark);
  c.fillRect(46, 92, 18, 2, pal.brass); // warm brass kickplate
  c.hline(46, 92, 18, pal.accentGoldLight);
  // Brass doorknob & keyhole plate
  c.vline(61, 78, 4, pal.woodDark);
  c.set(61, 79, pal.brass);
  c.set(61, 80, pal.accentGoldLight);
  // Woven welcome mat
  c.fillRect(44, 95, 22, 2, pal.awningA);
  c.hline(46, 95, 18, pal.awningTrim);

  // === Side Walls, Timber Ceiling Beams & Japanese Slate Roof ===
  c.fillRect(38, 26, 4, 78, pal.wallOutline);
  c.fillRect(39, 27, 2, 77, pal.beamMid);
  c.fillRect(278, 26, 4, 78, pal.wallOutline);
  c.fillRect(279, 27, 2, 77, pal.beamMid);

  c.fillRect(36, 26, 248, 6, pal.beamDark);
  c.hline(38, 31, 244, pal.beamLight);
  for (let bx = 72; bx <= 262; bx += 48) {
    c.fillRect(bx, 28, 4, 8, pal.beamDark);
    c.vline(bx + 3, 28, 7, pal.beamMid);
    c.set(bx - 1, 32, pal.beamMid);
    c.set(bx + 4, 32, pal.beamMid);
  }

  // Pitched Japanese tiled slate roof with crisp ridge highlights
  c.fillRect(32, 20, 256, 6, pal.roofMid);
  c.fillRect(36, 17, 248, 4, pal.roofDark);
  c.hline(36, 17, 248, pal.roofHighlight);
  c.hline(32, 20, 256, pal.roofHighlight);
  c.hline(32, 25, 256, ao);
  for (let rx = 38; rx < 282; rx += 8) {
    c.vline(rx, 20, 5, pal.roofDark);
    c.set(rx + 2, 21, pal.roofHighlight);
  }
  // Scalloped fabric café awning tucked neatly along eaves
  for (let ax = 36; ax < 284; ax += 6) {
    const col = ((ax - 36) / 6) % 2 === 0 ? pal.awningA : pal.awningB;
    c.fillRect(ax, 25, 6, 3, col);
    c.hline(ax + 1, 28, 4, col);
    c.hline(ax + 1, 28, 4, pal.awningTrim);
  }

  // Rooftop props: AC condenser unit with fan grille + copper exhaust chimney
  c.fillRect(50, 12, 14, 7, pal.metalMid);
  c.strokeRect(50, 12, 14, 7, pal.metalDark);
  c.hline(51, 13, 12, pal.metalLight);
  c.fillEllipse(55, 15, 2, 2, pal.metalDark);
  c.set(55, 15, pal.metalLight);
  c.hline(59, 14, 3, pal.metalDark);
  c.hline(59, 16, 3, pal.metalDark);
  c.fillRect(248, 9, 6, 9, pal.beamMid);
  c.hline(247, 9, 8, pal.metalLight);
  c.hline(247, 10, 8, pal.metalDark);

  // Exterior corner details per theme
  if (themeId === 'midnight') {
    // Glowing hanging red *chochin* lantern with ribbed frame
    c.vline(33, 28, 4, pal.woodDark);
    c.fillRect(30, 32, 7, 10, pal.woodDark);
    c.fillRect(31, 33, 5, 8, pal.lanternBody);
    c.fillRect(32, 34, 3, 6, pal.lanternGlow);
    c.hline(31, 35, 5, pal.lanternBody);
    c.hline(31, 38, 5, pal.lanternBody);
    c.set(33, 42, pal.woodDark);
    // Handcrafted sidewalk A-frame chalkboard with mini cup icon
    c.line(22, 104, 24, 92, pal.woodDark);
    c.line(31, 104, 29, 92, pal.woodDark);
    c.fillRect(23, 92, 8, 10, pal.woodDark);
    c.fillRect(24, 93, 6, 7, pal.chalkBg);
    c.fillRect(25, 95, 3, 2, pal.chalkText); // tiny cup
    c.set(28, 95, pal.accentGold);
    c.hline(25, 98, 4, pal.chalkText);
  } else if (themeId === 'sakura') {
    c.fillEllipse(42, 19, 11, 5, pal.petalA);
    c.fillEllipse(46, 17, 7, 4, pal.petalB);
    c.fillEllipse(276, 19, 10, 5, pal.petalA);
    c.fillEllipse(272, 17, 6, 3, pal.petalB);
  } else {
    c.fillRect(42, 16, 16, 2, pal.plantMid);
    c.hline(45, 16, 8, pal.plantLight);
    c.fillRect(190, 16, 22, 2, pal.plantMid);
    c.hline(194, 16, 10, pal.plantLight);
    c.fillRect(258, 16, 14, 2, pal.plantLight);
  }
}

function drawFurnitureAndProps(c: PixelCanvas, pal: ThemePalette): void {
  const rim = mixHex(pal.woodLight, pal.glowCore, 0.45);
  const metalRim = mixHex(pal.metalLight, '#ffffff', 0.35);

  // === 1. Ceramic Fluted Umbrella Stand with Curved Hook Handles (x: 66..73) ===
  c.fillRect(66, 87, 7, 8, pal.creamShade);
  c.fillRect(67, 88, 5, 6, pal.cream);
  c.hline(66, 87, 7, pal.woodDark);
  c.hline(67, 88, 5, '#ffffff');
  c.hline(66, 94, 7, pal.woodDark);
  c.vline(69, 89, 5, pal.creamShade);
  // Sage folded umbrella with classic curved wooden hook handle
  c.line(68, 87, 67, 81, pal.plantMid);
  c.set(66, 80, pal.woodMid);
  c.set(67, 79, pal.woodLight);
  c.set(68, 80, pal.woodDark);
  // Coral folded umbrella with J-hook handle
  c.line(71, 87, 72, 82, pal.accentCoral);
  c.set(71, 81, pal.accentCoralLight);
  c.set(73, 81, pal.woodDark);
  c.set(72, 80, pal.woodLight);

  // === 2. Cozy Tufted Window Seat Bench + Throw Blanket (x: 75..121) ===
  c.fillRect(75, 84, 46, 11, pal.woodMid);
  c.hline(75, 84, 46, pal.woodLight);
  c.strokeRect(75, 84, 46, 11, pal.woodDark);
  // Recessed slatted storage cubbies with tiny stacked books tucked inside
  c.fillRect(79, 87, 16, 6, pal.woodDark);
  c.fillRect(81, 89, 4, 4, pal.accentCoral);
  c.fillRect(85, 90, 3, 3, pal.plantMid);
  c.fillRect(99, 87, 18, 6, pal.woodDark);
  // Plush sage cushion with soft stitched tufts & warm lamplight rim
  c.fillRect(76, 81, 44, 4, pal.cushionA);
  c.hline(77, 81, 42, pal.cushionALight);
  c.hline(84, 81, 20, mixHex(pal.cushionALight, pal.glowCore, 0.25));
  c.set(88, 83, pal.woodDark);
  c.set(100, 83, pal.woodDark);
  c.set(112, 83, pal.woodDark);
  c.hline(76, 84, 44, pal.woodDark);
  // Draped woven mustard/terracotta blanket corner hanging over bench edge
  c.fillRect(108, 82, 6, 6, pal.cushionB);
  c.hline(108, 82, 6, pal.cushionBLight);
  c.hline(108, 85, 6, pal.accentGold);
  c.hline(108, 87, 6, pal.woodDark);
  // Plump throw pillow leaning snugly on left
  c.fillRect(77, 74, 7, 8, pal.cushionB);
  c.fillRect(78, 75, 5, 6, pal.cushionBLight);
  c.set(80, 78, pal.cushionB); // button tuft
  c.strokeRect(77, 74, 7, 8, pal.woodDark);
  // Cozy stacked hardcover books at right edge
  c.fillRect(114, 79, 6, 2, pal.accentCoral);
  c.hline(115, 79, 4, pal.accentCoralLight);
  c.fillRect(113, 77, 7, 2, pal.plantMid);
  c.hline(114, 77, 5, pal.plantLight);

  // === 3. Handcrafted Potted Monstera / Ficus Plant (cleanly grounded, ribbed terracotta pot) ===
  c.fillRect(120, 88, 7, 7, pal.accentCoral);
  c.vline(120, 88, 7, pal.woodDark);
  c.vline(126, 88, 7, pal.woodDark);
  c.hline(120, 94, 7, pal.woodDark);
  c.fillRect(119, 86, 9, 2, pal.accentCoralLight);
  c.strokeRect(119, 86, 9, 3, pal.woodDark);
  c.hline(120, 86, 7, mixHex(pal.accentCoralLight, pal.glowCore, 0.25));
  // Rich dark soil + arched stems + crisp layered shaded leaves
  c.hline(121, 87, 5, pal.woodDark);
  c.line(123, 86, 121, 79, pal.plantDark);
  c.line(123, 86, 125, 81, pal.plantDark);
  c.line(123, 85, 123, 75, pal.plantDark);
  // Three distinct oval leaves with midrib highlight
  c.fillEllipse(120, 78, 3, 2, pal.plantDark);
  c.fillEllipse(120, 77, 2.5, 1.5, pal.plantMid);
  c.set(119, 77, pal.plantLight);
  c.fillEllipse(126, 80, 3, 2, pal.plantDark);
  c.fillEllipse(126, 79, 2.5, 1.5, pal.plantMid);
  c.set(126, 78, pal.plantLight);
  c.fillEllipse(123, 74, 3, 2, pal.plantDark);
  c.fillEllipse(123, 73, 2.5, 1.5, pal.plantLight);

  // === 4. Chairs with turned spindles & warm top highlights ===
  const drawChair = (cx: number, facingRight: boolean) => {
    const backX = facingRight ? cx : cx + 8;
    c.fillRect(backX, 78, 3, 17, pal.woodDark);
    c.vline(backX + 1, 79, 15, pal.woodMid);
    c.set(backX + 1, 78, rim);
    // Cushioned wooden seat
    c.fillRect(cx, 87, 11, 3, pal.woodMid);
    c.hline(cx, 87, 11, pal.woodLight);
    c.hline(cx, 89, 11, pal.woodDark);
    const legX = facingRight ? cx + 9 : cx + 1;
    c.fillRect(legX, 89, 2, 6, pal.woodDark);
  };
  drawChair(128, true);
  drawChair(170, false);

  // === 5. Bean's Main Café Table (beveled top, rim light, coasters, mug) ===
  c.fillRect(141, 79, 27, 3, pal.woodMid);
  c.hline(141, 79, 27, rim); // warm golden pendant rim spill!
  c.hline(141, 80, 27, pal.woodLight);
  c.hline(141, 81, 27, pal.woodDark);
  // Subtle edge apron & tapered legs
  c.fillRect(144, 82, 2, 13, pal.woodDark);
  c.vline(145, 82, 12, pal.woodMid);
  c.fillRect(163, 82, 2, 13, pal.woodDark);
  c.vline(164, 82, 12, pal.woodMid);
  c.hline(146, 91, 17, pal.woodDark);
  // Warm cork coaster + steaming cream ceramic coffee mug clearly visible on Bean's side!
  c.hline(141, 78, 6, pal.woodDark);
  c.fillRect(142, 74, 4, 4, pal.cream);
  c.hline(142, 74, 4, '#ffffff');
  c.vline(145, 75, 2, pal.creamShade);
  c.set(146, 75, pal.creamShade);
  c.set(146, 77, pal.creamShade);
  c.hline(142, 78, 4, pal.woodDark);

  // === 6. True Symmetrical Circular Brass Wall Clock (11x11 crisp pixel ring!) ===
  const clkX = 202;
  const clkY = 46;
  c.fillRect(clkX - 3, clkY - 5, 7, 11, pal.brass);
  c.fillRect(clkX - 5, clkY - 3, 11, 7, pal.brass);
  c.fillRect(clkX - 4, clkY - 4, 9, 9, pal.brass);
  // Dark outer edge ring accents
  c.hline(clkX - 3, clkY - 6, 7, pal.woodDark);
  c.hline(clkX - 3, clkY + 6, 7, pal.woodDark);
  c.vline(clkX - 6, clkY - 3, 7, pal.woodDark);
  c.vline(clkX + 6, clkY - 3, 7, pal.woodDark);
  // Crisp cream dial face
  c.fillRect(clkX - 3, clkY - 4, 7, 9, pal.cream);
  c.fillRect(clkX - 4, clkY - 3, 9, 7, pal.cream);
  // Subtle cardinal hour ticks
  c.set(clkX, clkY - 4, pal.woodDark);
  c.set(clkX + 4, clkY, pal.woodDark);
  c.set(clkX, clkY + 4, pal.woodDark);
  c.set(clkX - 4, clkY, pal.woodDark);
  // Hour hand + center brass pin
  c.line(clkX, clkY, clkX + 2, clkY - 2, pal.woodDark);
  c.set(clkX, clkY, pal.accentCoral);

  // === 7. Chalkboard Café Menu (wooden frame, chalk tray, readable latte icon) ===
  c.fillRect(186, 55, 25, 19, pal.chalkBorder);
  c.hline(186, 55, 25, pal.woodLight);
  c.hline(186, 73, 25, pal.woodDark); // chalk ledge
  c.set(192, 72, pal.cream); // tiny piece of white chalk resting on ledge
  c.fillRect(188, 57, 21, 14, pal.chalkBg);
  // Tiny latte cup chalk icon
  c.fillRect(190, 59, 4, 3, pal.chalkText);
  c.set(194, 60, pal.chalkText);
  c.set(191, 58, pal.accentGoldLight);
  // Menu lines
  c.hline(196, 60, 11, pal.accentGoldLight);
  c.hline(190, 64, 9, pal.chalkText);
  c.hline(201, 64, 5, pal.accentCoralLight);
  c.hline(190, 67, 11, pal.chalkText);
  c.hline(203, 67, 4, pal.accentGold);

  // === 8. Collaborator Bistro Table #2 (pedestal iron base, warm candle/bud vase) ===
  c.fillRect(198, 81, 19, 3, pal.woodMid);
  c.hline(198, 81, 19, rim);
  c.hline(198, 83, 19, pal.woodDark);
  c.fillRect(206, 84, 3, 10, pal.metalDark);
  c.vline(207, 84, 9, pal.metalMid);
  c.fillRect(202, 93, 11, 2, pal.metalDark);
  c.hline(203, 93, 9, pal.metalMid);
  // Tiny glowing glass tea-light candle holder
  c.fillRect(206, 78, 3, 3, pal.creamShade);
  c.set(207, 79, pal.bulb);
  c.set(207, 77, pal.accentGoldLight);
  // Two crisp wooden stools flanking bistro table
  for (const sx of [191, 218]) {
    c.fillRect(sx, 87, 7, 3, pal.woodLight);
    c.hline(sx, 87, 7, rim);
    c.hline(sx, 89, 7, pal.woodDark);
    c.fillRect(sx + 1, 90, 1, 5, pal.woodDark);
    c.fillRect(sx + 5, 90, 1, 5, pal.woodDark);
  }

  // === 9. Back Floating Walnut Shelves with Crisp Outlined Props ===
  const drawShelf = (sy: number) => {
    c.fillRect(229, sy, 45, 3, pal.woodMid);
    c.hline(229, sy, 45, rim); // warm top light under pendant
    c.hline(229, sy + 2, 45, pal.woodDark);
    c.hline(229, sy + 3, 45, pal.wallPlasterShade); // soft shadow under shelf!
    c.fillRect(233, sy + 3, 2, 4, pal.metalDark);
    c.fillRect(267, sy + 3, 2, 4, pal.metalDark);
  };
  drawShelf(45);
  drawShelf(57);

  // Top shelf: outlined mugs, kraft bean bag, matcha tin, stacked cozy books
  c.fillRect(231, 40, 4, 5, pal.woodDark);
  c.fillRect(232, 41, 2, 3, pal.cream);
  c.fillRect(236, 41, 4, 4, pal.woodDark);
  c.fillRect(237, 42, 2, 2, pal.accentCoral);
  // Kraft coffee bean bag with cream label
  c.fillRect(241, 38, 6, 7, pal.woodDark);
  c.fillRect(242, 39, 4, 5, pal.woodLight);
  c.hline(242, 41, 4, pal.cream);
  // Matcha tin with gold lid
  c.fillRect(248, 39, 5, 6, pal.woodDark);
  c.fillRect(249, 40, 3, 4, pal.plantMid);
  c.hline(249, 40, 3, pal.accentGold);
  // Row of hardcover coffee-table books
  c.fillRect(254, 38, 3, 7, pal.accentCoral);
  c.fillRect(258, 39, 3, 6, pal.accentGold);
  c.fillRect(262, 37, 3, 8, pal.metalMid);
  c.vline(255, 39, 5, pal.accentCoralLight);

  // Lower shelf: hanging mugs, glass bean jars, gooseneck pour-over kettle!
  c.fillRect(231, 52, 4, 5, pal.woodDark);
  c.fillRect(232, 53, 2, 3, pal.cream);
  c.fillRect(236, 52, 4, 5, pal.woodDark);
  c.fillRect(237, 53, 2, 3, pal.creamShade);
  // Two glass bean apothecary jars with cork lids
  for (const jx of [242, 248]) {
    c.fillRect(jx, 50, 5, 7, pal.woodDark);
    c.fillRect(jx + 1, 51, 3, 5, pal.glassReflect);
    c.fillRect(jx + 1, 53, 3, 3, pal.woodDark);
    c.hline(jx + 1, 50, 3, pal.woodLight); // cork lid
  }
  // Outlined gooseneck pour-over kettle
  c.fillRect(255, 51, 6, 6, pal.metalDark);
  c.fillRect(256, 52, 4, 4, pal.metalMid);
  c.hline(256, 52, 3, metalRim);
  c.line(254, 53, 253, 51, pal.metalLight); // gooseneck spout

  // === 10. Long Walnut Espresso Counter with Slats, Brass Rail & Marble Top ===
  c.fillRect(228, 76, 48, 19, pal.woodMid);
  c.strokeRect(228, 76, 48, 19, pal.woodDark);
  for (let sx = 231; sx < 275; sx += 3) {
    c.vline(sx, 79, 14, pal.woodDark);
    c.vline(sx + 1, 79, 13, mixHex(pal.woodMid, pal.woodLight, 0.25));
  }
  // Brass foot rail with end brackets
  c.hline(230, 92, 44, pal.brass);
  c.hline(230, 91, 44, pal.accentGoldLight);
  // Cream marble countertop with warm shadow underneath lip
  c.fillRect(226, 74, 51, 3, pal.counterTop);
  c.hline(226, 74, 51, '#ffffff');
  c.hline(226, 76, 51, pal.counterTopShade);
  c.hline(226, 77, 51, pal.woodDark);

  // === 11. Handcrafted Two-Group Brass/Steel Espresso Machine (crisp dark outline!) ===
  c.fillRect(231, 60, 21, 14, pal.wallOutline);
  c.fillRect(232, 61, 19, 12, pal.metalMid);
  c.hline(232, 61, 19, metalRim); // glossy top hood
  c.fillRect(232, 60, 19, 1, pal.brass); // brass cup-warmer rail
  // Dark recessed drip-bay + steel grate
  c.fillRect(234, 67, 15, 5, pal.metalDark);
  c.hline(234, 72, 15, pal.metalLight); // stainless drip tray lip
  // Twin brass group heads & walnut portafilter handles
  c.fillRect(236, 65, 3, 2, pal.brass);
  c.set(237, 65, pal.accentGoldLight);
  c.fillRect(243, 65, 3, 2, pal.brass);
  c.set(244, 65, pal.accentGoldLight);
  c.hline(234, 67, 3, pal.woodDark);
  c.hline(241, 67, 3, pal.woodDark);
  // Two cream demitasse espresso cups catching crema
  c.fillRect(237, 70, 2, 2, pal.cream);
  c.fillRect(244, 70, 2, 2, pal.cream);
  // Analog pressure gauge + glowing ruby power indicator
  c.fillRect(239, 63, 3, 2, pal.cream);
  c.set(240, 63, pal.accentCoral);
  c.set(248, 63, '#ff8575');
  // Stainless articulated steam wand
  c.line(249, 66, 251, 70, pal.metalLight);
  c.set(250, 65, pal.metalDark); // steam valve knob

  // === 12. Outlined Burr Coffee Grinder ===
  c.fillRect(254, 67, 8, 7, pal.wallOutline);
  c.fillRect(255, 68, 6, 5, pal.metalDark);
  c.vline(256, 68, 5, pal.metalMid);
  c.set(258, 70, pal.brass); // grind dial
  // Smoked glass bean hopper filled with dark roast
  c.fillRect(254, 62, 8, 5, pal.wallOutline);
  c.fillRect(255, 63, 6, 4, pal.woodDark);
  c.vline(255, 63, 3, pal.glassReflect);
  c.hline(255, 62, 6, metalRim);

  // === 13. Glass Pastry Cloche with Golden Flaky Croissant ===
  c.hline(263, 73, 11, pal.woodDark);
  c.hline(264, 72, 9, pal.cream);
  // Curved golden croissant inside
  c.fillRect(265, 70, 7, 2, pal.accentGold);
  c.hline(266, 69, 5, pal.accentGoldLight);
  c.set(267, 70, pal.woodLight);
  c.set(270, 70, pal.woodLight);
  // Delicate glass dome rim highlight
  c.hline(266, 67, 5, pal.glassReflect);
  c.vline(264, 69, 3, pal.glassReflect);
  c.vline(272, 69, 3, pal.glassReflect);
  c.set(268, 66, metalRim); // finial knob

  // === 14. Counter Stool with Warm Seat Cushion ===
  c.fillRect(234, 83, 9, 3, pal.woodDark);
  c.fillRect(235, 83, 7, 2, pal.woodLight);
  c.hline(235, 83, 7, rim);
  c.fillRect(238, 86, 1, 9, pal.metalDark);
  c.hline(235, 94, 7, pal.metalDark);
  c.hline(236, 93, 5, pal.metalMid);

  // === 15. Hanging Pendant Lamps (warm copper shades + glowing filament bulb) ===
  const drawPendant = (lx: number, shadeY: number) => {
    c.vline(lx, 32, shadeY - 32, pal.lampCord);
    c.fillRect(lx - 1, shadeY, 3, 1, pal.lampShadeDark);
    c.fillRect(lx - 3, shadeY + 1, 7, 2, pal.lampShadeMid);
    c.hline(lx - 2, shadeY + 1, 5, pal.lampShadeLight);
    c.fillRect(lx - 4, shadeY + 3, 9, 1, pal.lampShadeDark);
    c.hline(lx - 1, shadeY + 4, 3, pal.bulb);
    c.set(lx, shadeY + 4, '#ffffff');
  };
  drawPendant(156, 45);
  drawPendant(252, 42);
  drawPendant(98, 41);

  // === 16. Lush Trailing Pothos Hanging Plants ===
  const drawHangingPlant = (px: number, len: number) => {
    c.vline(px, 32, 3, pal.lampCord);
    c.fillRect(px - 3, 35, 7, 4, pal.woodDark);
    c.fillRect(px - 2, 35, 5, 3, pal.accentCoral);
    c.hline(px - 2, 35, 5, pal.accentCoralLight);
    for (let dy = 0; dy < len; dy += 2) {
      const sway = dy % 4 === 0 ? -1 : 1;
      c.fillRect(px + sway, 39 + dy, 2, 2, dy % 4 === 0 ? pal.plantLight : pal.plantMid);
      c.set(px, 40 + dy, pal.plantDark);
    }
    // Second shorter trailing vine for organic asymmetry
    c.fillRect(px - 2, 39, 2, 2, pal.plantMid);
    c.fillRect(px - 3, 42, 2, 2, pal.plantLight);
  };
  drawHangingPlant(76, 12);
  drawHangingPlant(272, 11);
}

function drawWindowReflectionsAndStreet(c: PixelCanvas, pal: ThemePalette, themeId: ThemeId): void {
  c.fillRect(0, 108, 320, 3, pal.sidewalk);
  c.hline(0, 108, 320, pal.sidewalkEdge);
  c.hline(0, 110, 320, pal.curb);
  c.fillRect(0, 111, 320, 9, pal.streetBase);
  c.ditherOverlay(0, 113, 320, 7, pal.streetDark, 'half');

  for (let x = 8; x < 318; x += 22) {
    c.hline(x, 116, 10, pal.streetWet);
  }

  // Painterly horizontal broken water-ripple reflections
  const drawRippleReflection = (rx: number, rw: number, col: string, soft: string) => {
    c.hline(rx + 2, 109, Math.max(2, rw - 4), col);
    c.hline(rx + 4, 111, Math.max(2, rw - 8), soft);
    c.hline(rx + 1, 113, Math.max(2, Math.floor(rw * 0.5)), col);
    c.hline(rx + Math.floor(rw * 0.55), 114, Math.max(2, Math.floor(rw * 0.35)), soft);
    c.hline(rx + 6, 116, Math.max(2, Math.floor(rw * 0.4)), soft);
  };
  drawRippleReflection(45, 20, pal.glowMid, pal.glowSoft); // warm doorway threshold spill!
  drawRippleReflection(76, 44, pal.glowSoft, pal.streetWet);
  drawRippleReflection(131, 46, pal.glowMid, pal.glowSoft);
  if (themeId === 'midnight') {
    drawRippleReflection(26, 10, pal.lanternBody, pal.wallPlaster);
  }
  drawRippleReflection(282, 14, pal.streetWet, pal.sidewalkEdge);
}

export function buildEnvironmentLayers(
  pal: ThemePalette,
  themeId: ThemeId,
  tod: Exclude<TimeOfDay, 'auto'>,
  _state: ActivityState
): EnvironmentLayers {
  const skyCanvas = new PixelCanvas(320, 120);
  const flickerCanvas = new PixelCanvas(320, 120);
  drawSkyGradient(skyCanvas, pal, tod);

  if (themeId === 'sakura') {
    drawSakuraBackdrop(skyCanvas, pal);
  } else if (themeId === 'forest') {
    drawForestBackdrop(skyCanvas, pal);
  } else {
    drawMidnightCity(skyCanvas, flickerCanvas, pal, tod);
  }

  const interiorCanvas = new PixelCanvas(320, 120);
  drawCafeInterior(interiorCanvas, pal, themeId);

  const furnitureCanvas = new PixelCanvas(320, 120);
  drawFurnitureAndProps(furnitureCanvas, pal);

  const streetCanvas = new PixelCanvas(320, 120);
  drawWindowReflectionsAndStreet(streetCanvas, pal, themeId);

  // Warm amber glow spilling softly behind frosted door glass
  const glassOverlay = [
    `<g opacity="0.14">`,
    `<rect x="76" y="39" width="44" height="38" fill="${pal.glassTint}"/>`,
    `<rect x="131" y="39" width="46" height="36" fill="${pal.glassTint}"/>`,
    `<rect x="48" y="54" width="14" height="20" fill="${pal.glowSoft}"/>`,
    `</g>`,
    `<g opacity="0.10" fill="${pal.glassReflect}">`,
    `<polygon points="79,39 86,39 76,60 76,50"/>`,
    `<polygon points="94,39 97,39 80,77 78,77"/>`,
    `<polygon points="135,39 142,39 131,62 131,52"/>`,
    `<polygon points="154,39 157,39 141,75 138,75"/>`,
    `<polygon points="50,54 54,54 48,66 48,61"/>`,
    `</g>`,
    // Tiny subtle wet glass streaks
    themeId === 'midnight'
      ? `<g fill="${pal.rainNear}" opacity="0.30"><rect x="85" y="43" width="1" height="4"/><rect x="108" y="56" width="1" height="5"/><rect x="142" y="46" width="1" height="4"/><rect x="166" y="58" width="1" height="4"/><rect x="52" y="56" width="1" height="3"/></g>`
      : '',
  ].join('');

  const lights: string[] = [];
  lights.push(
    `<defs>`,
    `<radialGradient id="mc-glow-lamp" cx="50%" cy="35%" r="55%">`,
    `<stop offset="0%" stop-color="${pal.glowCore}" stop-opacity="0.32"/>`,
    `<stop offset="52%" stop-color="${pal.glowMid}" stop-opacity="0.13"/>`,
    `<stop offset="100%" stop-color="${pal.glowSoft}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<linearGradient id="mc-beam" x1="0%" y1="0%" x2="0%" y2="100%">`,
    `<stop offset="0%" stop-color="${pal.glowCore}" stop-opacity="0.20"/>`,
    `<stop offset="70%" stop-color="${pal.glowMid}" stop-opacity="0.06"/>`,
    `<stop offset="100%" stop-color="${pal.glowSoft}" stop-opacity="0"/>`,
    `</linearGradient>`,
    `<radialGradient id="mc-glow-lantern" cx="50%" cy="50%" r="50%">`,
    `<stop offset="0%" stop-color="${pal.lanternGlow}" stop-opacity="0.30"/>`,
    `<stop offset="100%" stop-color="${pal.lanternBody}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `</defs>`,
    `<g class="lamp-glow">`,
    `<polygon points="94,45 102,45 126,84 70,84" fill="url(#mc-beam)"/>`,
    `<polygon points="152,49 160,49 190,94 122,94" fill="url(#mc-beam)"/>`,
    `<polygon points="248,46 256,46 278,92 224,92" fill="url(#mc-beam)"/>`,
    `</g>`,
    `<g class="lamp-glow-alt">`,
    `<ellipse cx="156" cy="58" rx="34" ry="26" fill="url(#mc-glow-lamp)"/>`,
    `<ellipse cx="252" cy="54" rx="28" ry="22" fill="url(#mc-glow-lamp)"/>`,
    `<ellipse cx="98" cy="54" rx="26" ry="20" fill="url(#mc-glow-lamp)"/>`,
    `</g>`
  );

  if (themeId === 'midnight') {
    lights.push(
      `<circle cx="33" cy="37" r="11" fill="url(#mc-glow-lantern)" class="lamp-glow-alt"/>`
    );
  }

  // Draping ceiling fairy string lights
  lights.push(
    `<path d="M42 33 Q88 41 134 33 Q180 41 226 33 Q252 40 278 33" fill="none" stroke="${pal.lampCord}" stroke-width="0.6"/>`
  );
  const bulbs = [
    [52, 35],
    [64, 37],
    [78, 38],
    [94, 38],
    [110, 37],
    [124, 35],
    [144, 35],
    [160, 37],
    [176, 38],
    [192, 38],
    [208, 36],
    [220, 34],
    [238, 36],
    [254, 37],
    [268, 35],
  ];
  for (let i = 0; i < bulbs.length; i++) {
    const [bx, by] = bulbs[i]!;
    const col = i % 2 === 0 ? pal.stringLightA : pal.stringLightB;
    const cls = i % 2 === 0 ? 'fairy-a' : 'fairy-b';
    lights.push(`<rect x="${bx}" y="${by}" width="2" height="2" fill="${col}" class="${cls}"/>`);
  }

  if (themeId === 'midnight') {
    lights.push(`<rect x="118" y="1" width="1" height="1" fill="#ff6b6b" class="beacon"/>`);
  }

  return {
    skyAndCity: skyCanvas.toSvgPaths(),
    cityWindowFlicker: flickerCanvas.toSvgPaths({ className: 'city-win-a' }),
    interiorWallAndFloor: interiorCanvas.toSvgPaths(),
    furniture: furnitureCanvas.toSvgPaths(),
    windowGlassOverlay: glassOverlay,
    lightingAndGlows: lights.join(''),
    foregroundStreet: streetCanvas.toSvgPaths(),
  };
}
