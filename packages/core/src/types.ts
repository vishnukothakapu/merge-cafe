import { z } from 'zod';

export const CANVAS_WIDTH = 320;
export const CANVAS_HEIGHT = 120;

export const ThemeIdSchema = z.enum(['midnight', 'sakura', 'forest']);
export type ThemeId = z.infer<typeof ThemeIdSchema>;

export const CompanionIdSchema = z.enum(['cat', 'dog', 'rabbit', 'none']);
export type CompanionId = z.infer<typeof CompanionIdSchema>;

export const WeatherIdSchema = z.enum(['auto', 'rain', 'clear', 'petals', 'fireflies', 'mist']);
export type WeatherId = z.infer<typeof WeatherIdSchema>;

export const TimeOfDaySchema = z.enum(['auto', 'night', 'dusk', 'day', 'dawn']);
export type TimeOfDay = z.infer<typeof TimeOfDaySchema>;

export const AnimationIntensitySchema = z.enum(['full', 'subtle', 'static']);
export type AnimationIntensity = z.infer<typeof AnimationIntensitySchema>;

export const ActivityStateSchema = z.enum([
  'QUIET',
  'LIGHT',
  'FOCUSED',
  'BUSY',
  'CELEBRATING',
  'COLLABORATING',
  'RETURNING',
]);
export type ActivityState = z.infer<typeof ActivityStateSchema>;

export const HairStyleSchema = z.enum(['short', 'bob', 'spiky', 'wavy', 'bun', 'curly']);
export type HairStyle = z.infer<typeof HairStyleSchema>;

export const OutfitStyleSchema = z.enum(['hoodie', 'apron', 'sweater', 'cardigan', 'jacket']);
export type OutfitStyle = z.infer<typeof OutfitStyleSchema>;

export const AccessorySchema = z.enum(['none', 'glasses', 'beanie', 'cap', 'scarf', 'headphones']);
export type Accessory = z.infer<typeof AccessorySchema>;

export const CoffeePreferenceSchema = z.enum(['latte', 'espresso', 'matcha', 'cocoa', 'americano']);
export type CoffeePreference = z.infer<typeof CoffeePreferenceSchema>;

export const SafeHexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Expected 6-digit hex color (#rrggbb)');

export const CharacterAppearanceSchema = z.object({
  hairStyle: HairStyleSchema.optional(),
  hairColor: SafeHexColorSchema.optional(),
  skinTone: SafeHexColorSchema.optional(),
  outfitStyle: OutfitStyleSchema.optional(),
  outfitColor: SafeHexColorSchema.optional(),
  accentColor: SafeHexColorSchema.optional(),
  accessory: AccessorySchema.optional(),
  coffee: CoffeePreferenceSchema.optional(),
});
export type CharacterAppearance = z.infer<typeof CharacterAppearanceSchema>;

export const ResolvedCharacterSchema = z.object({
  seed: z.number().int(),
  username: z.string().min(1).max(39),
  hairStyle: HairStyleSchema,
  hairColor: SafeHexColorSchema,
  skinTone: SafeHexColorSchema,
  outfitStyle: OutfitStyleSchema,
  outfitColor: SafeHexColorSchema,
  accentColor: SafeHexColorSchema,
  pantsColor: SafeHexColorSchema,
  accessory: AccessorySchema,
  coffee: CoffeePreferenceSchema,
  laptopStickerColor: SafeHexColorSchema,
  idleVariant: z.enum(['calm', 'nod', 'sip', 'type']),
});
export type ResolvedCharacter = z.infer<typeof ResolvedCharacterSchema>;

export const CollaboratorSchema = z.object({
  username: z
    .string()
    .min(1)
    .max(39)
    .regex(/^[a-zA-Z0-9-]+$/),
  id: z.number().int().positive().optional(),
  interactionType: z.enum(['review', 'merge', 'commit', 'issue', 'collab']),
  lastInteractionAt: z.string().optional(),
  interactionCount: z.number().int().nonnegative().default(1),
  significance: z.number().nonnegative().default(1),
  referenceLabel: z.string().max(16).optional(),
  bubbleText: z.string().max(14).optional(),
  interactionIds: z.array(z.string().max(80)).max(25).optional(),
});
export type Collaborator = z.infer<typeof CollaboratorSchema>;

export const AchievementIdSchema = z.enum([
  'first_merged_pr',
  'first_external_pr',
  'first_release',
  'stars_10',
  'stars_50',
  'stars_100',
  'stars_500',
  'stars_1000',
  'first_contributor',
  'github_anniversary',
  'frequent_collaborator',
  'multi_org_contributor',
]);
export type AchievementId = z.infer<typeof AchievementIdSchema>;

export const UnlockedAchievementSchema = z.object({
  id: AchievementIdSchema,
  unlockedAt: z.string().optional(),
  source: z.enum(['historical', 'observed']).default('historical'),
});
export type UnlockedAchievement = z.infer<typeof UnlockedAchievementSchema>;

export const NormalizedActivitySchema = z.object({
  username: z
    .string()
    .min(1)
    .max(39)
    .regex(/^[a-zA-Z0-9-]+$/),
  userId: z.number().int().positive().optional(),
  accountCreatedAt: z.string().optional(),
  source: z.enum(['github', 'demo']).default('demo'),
  fetchedAt: z.string(),
  publicRepos: z.number().int().nonnegative().default(0),
  totalStars: z.number().int().nonnegative().default(0),
  recentCommits: z.number().int().nonnegative().default(0),
  recentPullRequests: z.number().int().nonnegative().default(0),
  mergedPullRequests: z.number().int().nonnegative().default(0),
  authoredMergedPullRequests: z.number().int().nonnegative().optional(),
  pullRequestReviews: z.number().int().nonnegative().default(0),
  issuesOpened: z.number().int().nonnegative().default(0),
  issuesClosed: z.number().int().nonnegative().default(0),
  recentReleases: z.number().int().nonnegative().default(0),
  totalReleases: z.number().int().nonnegative().default(0),
  externalContributions: z.number().int().nonnegative().default(0),
  authoredExternalPullRequests: z.number().int().nonnegative().optional(),
  externalPushes: z.number().int().nonnegative().optional(),
  externalReviews: z.number().int().nonnegative().optional(),
  contributorCount: z.number().int().nonnegative().default(0),
  organizationsContributed: z.number().int().nonnegative().default(0),
  daysSinceLastActivity: z.number().nonnegative().default(0),
  lastWorkEventAt: z.string().optional(),
  dailyAverageBaseline: z.number().nonnegative().default(2),
  todayActivityScore: z.number().nonnegative().default(0),
  topLanguages: z.array(z.string().max(24)).max(8).default([]),
  activityState: ActivityStateSchema.default('FOCUSED'),
  isAnniversary: z.boolean().default(false),
  collaborators: z.array(CollaboratorSchema).max(12).default([]),
  allCollaborators: z.array(CollaboratorSchema).max(12).optional(),
  achievements: z.array(UnlockedAchievementSchema).max(20).default([]),
  dataCompleteness: z
    .object({
      graphqlCalendar: z.boolean().default(false),
      restEvents: z.boolean().default(false),
      repos: z.boolean().default(false),
      collaborators: z.boolean().default(false),
      releases: z.boolean().default(false),
    })
    .optional(),
});
export type NormalizedActivity = z.infer<typeof NormalizedActivitySchema>;

export const MergeCafeConfigSchema = z.object({
  username: z
    .string()
    .min(1)
    .max(39)
    .regex(/^[a-zA-Z0-9-]+$/),
  cafeName: z.string().max(32).optional(),
  role: z.string().max(32).optional(),
  theme: ThemeIdSchema.default('midnight'),
  pet: CompanionIdSchema.default('cat'),
  weather: WeatherIdSchema.default('auto'),
  timeOfDay: TimeOfDaySchema.default('auto'),
  timezone: z.string().max(64).default('UTC'),
  visitors: z.boolean().default(true),
  maxVisitors: z.number().int().min(0).max(3).default(3),
  showUsernames: z.boolean().default(true),
  showBubbles: z.boolean().default(true),
  showAchievements: z.boolean().default(true),
  showCaption: z.boolean().default(false),
  animation: AnimationIntensitySchema.default('full'),
  reducedMotion: z.boolean().default(false),
  character: CharacterAppearanceSchema.optional(),
  excludedCollaborators: z.array(z.string().max(39)).max(50).default([]),
  paletteOverrides: z.record(z.string().max(32), SafeHexColorSchema).optional(),
  seed: z.number().int().optional(),
  outputBranch: z.string().max(64).optional(),
});
export type MergeCafeConfig = z.infer<typeof MergeCafeConfigSchema>;
export type MergeCafeConfigInput = z.input<typeof MergeCafeConfigSchema>;

export const PersistentStateSchema = z.object({
  schemaVersion: z.literal(1),
  username: z.string().min(1).max(39),
  userId: z.number().int().positive().optional(),
  lastUpdated: z.string(),
  lastActivityAt: z.string().optional(),
  lastState: ActivityStateSchema.optional(),
  achievements: z.array(UnlockedAchievementSchema),
  frequentCollaborators: z.record(z.string().max(39), z.number().int().nonnegative()).default({}),
  seenInteractionIds: z.array(z.string().max(80)).max(500).default([]),
  migrationVersion: z.number().int().nonnegative().optional(),
  metrics: z
    .object({
      peakStars: z.number().int().nonnegative().default(0),
      totalMergedPrsSeen: z.number().int().nonnegative().default(0),
      totalReleasesSeen: z.number().int().nonnegative().default(0),
      dailyBaselineHistory: z.array(z.number().nonnegative()).max(90).default([]),
      dailyBaselineByDate: z
        .record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.number().nonnegative())
        .default({}),
    })
    .default({
      peakStars: 0,
      totalMergedPrsSeen: 0,
      totalReleasesSeen: 0,
      dailyBaselineHistory: [],
      dailyBaselineByDate: {},
    }),
});
export type PersistentState = z.infer<typeof PersistentStateSchema>;

export interface PixelRect {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

export interface SpriteDefinition {
  name: string;
  width: number;
  height: number;
  palette: Record<string, string>;
  rows: readonly string[];
}

export interface RenderResult {
  svg: string;
  byteLength: number;
  width: number;
  height: number;
  theme: ThemeId;
  state: ActivityState;
  weather: Exclude<WeatherId, 'auto'>;
  timeOfDay: Exclude<TimeOfDay, 'auto'>;
  visibleVisitors: string[];
  unlockedAchievements: AchievementId[];
  staticFallback: boolean;
}
