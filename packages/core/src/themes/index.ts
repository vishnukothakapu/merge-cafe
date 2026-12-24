import type { ThemeId, TimeOfDay, WeatherId } from '../types.js';
import { sanitizeHexColor } from '../utils/safe.js';

export interface ThemePalette {
  // Sky & Atmosphere
  skyTop: string;
  skyMid: string;
  skyLow: string;
  skyHorizon: string;
  star: string;
  moon: string;
  moonShade: string;

  // City / Exterior Background
  cityFar: string;
  cityMid: string;
  cityNear: string;
  cityEdge: string;
  windowLitWarm: string;
  windowLitSoft: string;
  windowLitCool: string;
  windowDark: string;
  cable: string;
  pole: string;
  poleLight: string;

  // Ground / Street
  streetBase: string;
  streetDark: string;
  streetWet: string;
  sidewalk: string;
  sidewalkEdge: string;
  curb: string;

  // Café Structure & Wood
  roofDark: string;
  roofMid: string;
  roofHighlight: string;
  awningA: string;
  awningB: string;
  awningTrim: string;
  wallOutline: string;
  wallPlaster: string;
  wallPlasterShade: string;
  wallPlasterLight: string;
  wainscotDark: string;
  wainscotMid: string;
  wainscotLight: string;
  beamDark: string;
  beamMid: string;
  beamLight: string;
  floorDark: string;
  floorMid: string;
  floorLight: string;
  floorGlow: string;
  foundation: string;
  foundationLight: string;

  // Windows & Glass
  frameDark: string;
  frameMid: string;
  glassTint: string;
  glassReflect: string;

  // Lighting & Glows
  lampCord: string;
  lampShadeDark: string;
  lampShadeMid: string;
  lampShadeLight: string;
  bulb: string;
  glowCore: string;
  glowMid: string;
  glowSoft: string;
  stringLightA: string;
  stringLightB: string;

  // Furniture & Props
  woodDark: string;
  woodMid: string;
  woodLight: string;
  counterTop: string;
  counterTopShade: string;
  metalDark: string;
  metalMid: string;
  metalLight: string;
  brass: string;
  cream: string;
  creamShade: string;
  cushionA: string;
  cushionALight: string;
  cushionB: string;
  cushionBLight: string;

  // Foliage & Accents
  plantDark: string;
  plantMid: string;
  plantLight: string;
  accentCoral: string;
  accentCoralLight: string;
  accentGold: string;
  accentGoldLight: string;
  lanternBody: string;
  lanternGlow: string;

  // Weather Particles
  rainFar: string;
  rainNear: string;
  splash: string;
  petalA: string;
  petalB: string;
  firefly: string;

  // UI/Bitmap text inside scene
  chalkBg: string;
  chalkBorder: string;
  chalkText: string;
  nameBg: string;
  nameBorder: string;
  nameText: string;
  bubbleBg: string;
  bubbleBorder: string;
  bubbleText: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  subtitle: string;
  defaultWeather: Exclude<WeatherId, 'auto'>;
  defaultTimeOfDay: Exclude<TimeOfDay, 'auto'>;
  palette: ThemePalette;
}

export const MIDNIGHT_THEME: ThemeDefinition = {
  id: 'midnight',
  name: 'Midnight Café',
  subtitle: 'Rainy Tokyo evening & warm amber wood',
  defaultWeather: 'rain',
  defaultTimeOfDay: 'night',
  palette: {
    skyTop: '#0d1221',
    skyMid: '#151c33',
    skyLow: '#1e2847',
    skyHorizon: '#2a375c',
    star: '#c8d6f0',
    moon: '#f5e8c8',
    moonShade: '#b8c4db',

    cityFar: '#161e36',
    cityMid: '#1e2948',
    cityNear: '#273456',
    cityEdge: '#3a4c73',
    windowLitWarm: '#f3bd73',
    windowLitSoft: '#d39457',
    windowLitCool: '#7c96bd',
    windowDark: '#131a2e',
    cable: '#0f1423',
    pole: '#1b2238',
    poleLight: '#334266',

    streetBase: '#131929',
    streetDark: '#0d121f',
    streetWet: '#243252',
    sidewalk: '#29334d',
    sidewalkEdge: '#3f4c6e',
    curb: '#1a2236',

    roofDark: '#1d1624',
    roofMid: '#2f2235',
    roofHighlight: '#4b3648',
    awningA: '#6c3439',
    awningB: '#4f262c',
    awningTrim: '#d39457',
    wallOutline: '#241821',
    wallPlaster: '#4f3539',
    wallPlasterShade: '#3d282f',
    wallPlasterLight: '#6b4944',
    wainscotDark: '#2f1e21',
    wainscotMid: '#462c28',
    wainscotLight: '#5c3b30',
    beamDark: '#2a1a1c',
    beamMid: '#452b26',
    beamLight: '#6b4432',
    floorDark: '#3d251f',
    floorMid: '#593728',
    floorLight: '#754a34',
    floorGlow: '#a56a43',
    foundation: '#2a2a38',
    foundationLight: '#3d3e52',

    frameDark: '#26181a',
    frameMid: '#4b312a',
    glassTint: '#2b3d63',
    glassReflect: '#8fa6cc',

    lampCord: '#1f1519',
    lampShadeDark: '#593524',
    lampShadeMid: '#8a5230',
    lampShadeLight: '#c48145',
    bulb: '#fff4d4',
    glowCore: '#ffe4a6',
    glowMid: '#f3bd73',
    glowSoft: '#a56a43',
    stringLightA: '#ffe4a6',
    stringLightB: '#f3bd73',

    woodDark: '#321e1a',
    woodMid: '#593628',
    woodLight: '#855336',
    counterTop: '#d9c5a8',
    counterTopShade: '#a99173',
    metalDark: '#363c4f',
    metalMid: '#636e8a',
    metalLight: '#9aa6c2',
    brass: '#d39457',
    cream: '#f5e6c8',
    creamShade: '#cbb591',
    cushionA: '#4a6b55',
    cushionALight: '#6d9174',
    cushionB: '#a6574c',
    cushionBLight: '#cc7868',

    plantDark: '#2f4a3c',
    plantMid: '#4d7358',
    plantLight: '#7ca370',
    accentCoral: '#c46458',
    accentCoralLight: '#e08979',
    accentGold: '#d39457',
    accentGoldLight: '#ffe4a6',
    lanternBody: '#c45247',
    lanternGlow: '#ffe0a3',

    rainFar: '#4c6591',
    rainNear: '#8ca6cc',
    splash: '#a6bede',
    petalA: '#f2b8c6',
    petalB: '#fae0e6',
    firefly: '#f5e082',

    chalkBg: '#1e2824',
    chalkBorder: '#69432d',
    chalkText: '#ebdcb9',
    nameBg: '#151c33',
    nameBorder: '#d39457',
    nameText: '#fff1d2',
    bubbleBg: '#fff4dc',
    bubbleBorder: '#472c2a',
    bubbleText: '#2c1a1c',
  },
};

export const SAKURA_THEME: ThemeDefinition = {
  id: 'sakura',
  name: 'Sakura Café',
  subtitle: 'Spring dusk blossoms & soft matcha light',
  defaultWeather: 'petals',
  defaultTimeOfDay: 'dusk',
  palette: {
    skyTop: '#64598c',
    skyMid: '#9c7198',
    skyLow: '#d996a8',
    skyHorizon: '#fae0c8',
    star: '#fff1e6',
    moon: '#fff5e4',
    moonShade: '#e8c4c4',

    cityFar: '#6b5378',
    cityMid: '#594466',
    cityNear: '#473652',
    cityEdge: '#8f6b8c',
    windowLitWarm: '#ffe0a8',
    windowLitSoft: '#e8ae78',
    windowLitCool: '#c8d6eb',
    windowDark: '#3b2b45',
    cable: '#36243b',
    pole: '#4a3345',
    poleLight: '#735061',

    streetBase: '#453545',
    streetDark: '#312533',
    streetWet: '#6e5266',
    sidewalk: '#7d6870',
    sidewalkEdge: '#a68f94',
    curb: '#52404a',

    roofDark: '#47333d',
    roofMid: '#6e4950',
    roofHighlight: '#96656c',
    awningA: '#c96f85',
    awningB: '#a35067',
    awningTrim: '#fff0e6',
    wallOutline: '#382529',
    wallPlaster: '#ebd6cb',
    wallPlasterShade: '#d1b5a7',
    wallPlasterLight: '#f7ebe4',
    wainscotDark: '#5e3c33',
    wainscotMid: '#805342',
    wainscotLight: '#a67258',
    beamDark: '#4d3028',
    beamMid: '#6e4738',
    beamLight: '#94664e',
    floorDark: '#6b4432',
    floorMid: '#8c5c42',
    floorLight: '#b37b59',
    floorGlow: '#d99e73',
    foundation: '#665b61',
    foundationLight: '#877880',

    frameDark: '#4a2f2a',
    frameMid: '#784e40',
    glassTint: '#8a6b8a',
    glassReflect: '#f5dbe0',

    lampCord: '#382529',
    lampShadeDark: '#8c4c57',
    lampShadeMid: '#bf717d',
    lampShadeLight: '#e6a5ad',
    bulb: '#fff8e8',
    glowCore: '#ffebbd',
    glowMid: '#f7cb8b',
    glowSoft: '#e3a57d',
    stringLightA: '#fff0cc',
    stringLightB: '#f5b8c2',

    woodDark: '#4f3028',
    woodMid: '#7a4d3a',
    woodLight: '#a87154',
    counterTop: '#faf0e6',
    counterTopShade: '#dbcbc0',
    metalDark: '#59505e',
    metalMid: '#8a7e91',
    metalLight: '#bfb5c4',
    brass: '#d9a45f',
    cream: '#fff5eb',
    creamShade: '#e3cfc1',
    cushionA: '#cf748a',
    cushionALight: '#eb9eb0',
    cushionB: '#6e9478',
    cushionBLight: '#97bd9e',

    plantDark: '#3f634c',
    plantMid: '#608c68',
    plantLight: '#8cb888',
    accentCoral: '#db7284',
    accentCoralLight: '#f2a2af',
    accentGold: '#e0a95c',
    accentGoldLight: '#ffe9b8',
    lanternBody: '#e88b9c',
    lanternGlow: '#fff0e6',

    rainFar: '#b89ec2',
    rainNear: '#f0dae3',
    splash: '#fff0f5',
    petalA: '#f29eb3',
    petalB: '#ffdbe5',
    firefly: '#fff0b3',

    chalkBg: '#2e3b35',
    chalkBorder: '#8c5a44',
    chalkText: '#f5ebe1',
    nameBg: '#422c40',
    nameBorder: '#eb9eb0',
    nameText: '#fff5f0',
    bubbleBg: '#fff7f2',
    bubbleBorder: '#5e3c45',
    bubbleText: '#382228',
  },
};

export const FOREST_THEME: ThemeDefinition = {
  id: 'forest',
  name: 'Forest Café',
  subtitle: 'Mossy cedar cabin & twilight fireflies',
  defaultWeather: 'fireflies',
  defaultTimeOfDay: 'dusk',
  palette: {
    skyTop: '#162426',
    skyMid: '#233b3b',
    skyLow: '#385c52',
    skyHorizon: '#63856f',
    star: '#d9edd8',
    moon: '#eff5d8',
    moonShade: '#b8ccb0',

    cityFar: '#1f3632',
    cityMid: '#26423a',
    cityNear: '#1d332a',
    cityEdge: '#436652',
    windowLitWarm: '#f0c473',
    windowLitSoft: '#c9934d',
    windowLitCool: '#8eb39e',
    windowDark: '#162620',
    cable: '#15211d',
    pole: '#33261d',
    poleLight: '#543f30',

    streetBase: '#1b2b22',
    streetDark: '#121f18',
    streetWet: '#2d4736',
    sidewalk: '#3f4739',
    sidewalkEdge: '#5f6954',
    curb: '#273024',

    roofDark: '#1f2e22',
    roofMid: '#2f4732',
    roofHighlight: '#4a6b48',
    awningA: '#3d5c40',
    awningB: '#2a422d',
    awningTrim: '#d9a459',
    wallOutline: '#1f1914',
    wallPlaster: '#4f3f30',
    wallPlasterShade: '#3b2e23',
    wallPlasterLight: '#6b5540',
    wainscotDark: '#2b2018',
    wainscotMid: '#402f22',
    wainscotLight: '#594230',
    beamDark: '#261b14',
    beamMid: '#3d2c20',
    beamLight: '#614632',
    floorDark: '#36241a',
    floorMid: '#523826',
    floorLight: '#734f34',
    floorGlow: '#a67242',
    foundation: '#383d36',
    foundationLight: '#53594f',

    frameDark: '#211912',
    frameMid: '#4a3728',
    glassTint: '#2b453c',
    glassReflect: '#8cb39c',

    lampCord: '#1d1812',
    lampShadeDark: '#3b4a36',
    lampShadeMid: '#5a704f',
    lampShadeLight: '#859e72',
    bulb: '#fff4cf',
    glowCore: '#ffe6a3',
    glowMid: '#e8b666',
    glowSoft: '#a67638',
    stringLightA: '#f7e49e',
    stringLightB: '#e3b059',

    woodDark: '#2b1e16',
    woodMid: '#4f3626',
    woodLight: '#7a5438',
    counterTop: '#d4c3a3',
    counterTopShade: '#a18f70',
    metalDark: '#333d38',
    metalMid: '#596b61',
    metalLight: '#8ca394',
    brass: '#d49d4f',
    cream: '#f2e8cf',
    creamShade: '#c4b698',
    cushionA: '#994f3d',
    cushionALight: '#bf6e54',
    cushionB: '#5c7a52',
    cushionBLight: '#82a372',

    plantDark: '#24402f',
    plantMid: '#3e6646',
    plantLight: '#6e9966',
    accentCoral: '#bd6148',
    accentCoralLight: '#db866b',
    accentGold: '#d9a459',
    accentGoldLight: '#ffeba8',
    lanternBody: '#b8763b',
    lanternGlow: '#ffe6a3',

    rainFar: '#54786a',
    rainNear: '#94bfaa',
    splash: '#b8dbd0',
    petalA: '#a3c987',
    petalB: '#d8e8b5',
    firefly: '#f5ec89',

    chalkBg: '#1c2921',
    chalkBorder: '#5e432c',
    chalkText: '#ede3c7',
    nameBg: '#1c2e26',
    nameBorder: '#d9a459',
    nameText: '#f7f0d7',
    bubbleBg: '#faf3df',
    bubbleBorder: '#3b2e22',
    bubbleText: '#261d14',
  },
};

export const THEMES: Record<ThemeId, ThemeDefinition> = {
  midnight: MIDNIGHT_THEME,
  sakura: SAKURA_THEME,
  forest: FOREST_THEME,
};

export function resolveTheme(id: ThemeId, overrides?: Record<string, string>): ThemeDefinition {
  const base = THEMES[id] ?? MIDNIGHT_THEME;
  if (!overrides || Object.keys(overrides).length === 0) return base;
  const palette = { ...base.palette };
  for (const [key, value] of Object.entries(overrides)) {
    if (key in palette) {
      const k = key as keyof ThemePalette;
      palette[k] = sanitizeHexColor(value, palette[k]);
    }
  }
  return { ...base, palette };
}

/** Adjust sky & ambient exterior tints when user chooses explicit timeOfDay. */
export function applyTimeOfDay(
  palette: ThemePalette,
  timeOfDay: Exclude<TimeOfDay, 'auto'>,
  themeId: ThemeId
): ThemePalette {
  if (timeOfDay === 'night' && themeId === 'midnight') return palette;
  if (timeOfDay === 'dusk' && (themeId === 'sakura' || themeId === 'forest')) return palette;

  if (timeOfDay === 'day') {
    return {
      ...palette,
      skyTop: '#6b9cc9',
      skyMid: '#8ebae0',
      skyLow: '#b5d6f0',
      skyHorizon: '#e6f2fa',
      star: '#b5d6f0',
      moon: '#fff8d9',
      moonShade: '#ffe5a3',
      cityFar: '#7fa1bd',
      cityMid: '#6889a6',
      cityNear: '#53708a',
      cityEdge: '#9cb8cf',
      windowLitWarm: '#c2dae8',
      windowLitSoft: '#a8c6d9',
      windowLitCool: '#e6f2fa',
      windowDark: '#476178',
      streetBase: '#5e6b78',
      streetDark: '#4a5561',
      streetWet: '#8ca1b5',
      sidewalk: '#9ca6b0',
      sidewalkEdge: '#c2cad1',
      glassTint: '#8cb3d1',
      glassReflect: '#e6f2fa',
    };
  }
  if (timeOfDay === 'dawn') {
    return {
      ...palette,
      skyTop: '#36416b',
      skyMid: '#7d6387',
      skyLow: '#d48d94',
      skyHorizon: '#f7cfa8',
      star: '#e8d9e6',
      moon: '#fff2d9',
      moonShade: '#e8c4a6',
      cityFar: '#595070',
      cityMid: '#4c4361',
      cityNear: '#3e354f',
      cityEdge: '#8a6c82',
      streetBase: '#3d3647',
      streetDark: '#2b2533',
      streetWet: '#6e5c70',
      glassTint: '#6e607a',
    };
  }
  if (timeOfDay === 'dusk') {
    return {
      ...palette,
      skyTop: '#23284d',
      skyMid: '#4e3f6e',
      skyLow: '#995c78',
      skyHorizon: '#d98f75',
      star: '#f5dfc8',
      cityFar: '#3d3354',
      cityMid: '#302742',
      cityNear: '#261e36',
      cityEdge: '#6b4e69',
      streetBase: '#292236',
      streetDark: '#1b1624',
      streetWet: '#544059',
      glassTint: '#4f4061',
    };
  }
  // night
  return {
    ...palette,
    skyTop: '#0d1221',
    skyMid: '#151c33',
    skyLow: '#1e2847',
    skyHorizon: '#2a375c',
    star: '#c8d6f0',
    cityFar: '#161e36',
    cityMid: '#1e2948',
    cityNear: '#273456',
    cityEdge: '#3a4c73',
    streetBase: '#131929',
    streetDark: '#0d121f',
    streetWet: '#243252',
    glassTint: '#2b3d63',
  };
}
