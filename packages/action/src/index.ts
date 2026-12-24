import { readFile } from 'node:fs/promises';
import { appendFileSync } from 'node:fs';
import path from 'node:path';
import {
  AccessorySchema,
  AnimationIntensitySchema,
  CompanionIdSchema,
  HairStyleSchema,
  MergeCafeConfigSchema,
  OutfitStyleSchema,
  renderCafeSvg,
  ThemeIdSchema,
  TimeOfDaySchema,
  WeatherIdSchema,
} from '@merge-cafe/core';
import {
  atomicWriteFile,
  DEFAULT_STATE_PATH,
  fetchGitHubActivity,
  loadPersistentStateDetailed,
  mergePersistentState,
  savePersistentState,
} from '@merge-cafe/github';

function getInput(name: string, fallback = ''): string {
  const envKey = `INPUT_${name.toUpperCase().replace(/[^A-Z0-9_]/g, '_')}`;
  const raw = process.env[envKey];
  return raw !== undefined && raw.trim() !== '' ? raw.trim() : fallback;
}

function getBoolInput(name: string, fallback: boolean): boolean {
  const val = getInput(name, '');
  if (!val) return fallback;
  return ['true', '1', 'yes', 'on'].includes(val.toLowerCase());
}

function parseBoundedInt(raw: string, fallback: number, min: number, max: number): number {
  if (raw === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function formatError(err: unknown): string {
  if (err && typeof err === 'object' && 'issues' in err && Array.isArray(err.issues)) {
    return err.issues
      .map((i: { path?: (string | number)[]; message?: string }) => {
        const key = i.path?.length ? `${i.path.join('.')}: ` : '';
        return `${key}${i.message ?? 'Invalid value'}`;
      })
      .join('; ');
  }
  return err instanceof Error ? err.message : String(err);
}

function setOutput(name: string, value: string): void {
  const outFile = process.env.GITHUB_OUTPUT;
  if (!outFile) return;
  const safeVal = value.replace(/[\r\n]/g, '');
  appendFileSync(outFile, `${name}=${safeVal}\n`, 'utf8');
}

function resolveSafePath(target: string, fallback: string): string {
  const candidate = target || fallback;
  const resolved = path.resolve(process.cwd(), candidate);
  const root = path.resolve(process.cwd());
  if (!resolved.startsWith(root + path.sep) && resolved !== root) {
    throw new Error(`Refusing unsafe output path outside repository: ${candidate}`);
  }
  return resolved;
}

async function readExistingSvg(filePath: string): Promise<string | null> {
  try {
    return await readFile(filePath, 'utf8');
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  const username = getInput('username', process.env.GITHUB_REPOSITORY_OWNER ?? '');
  if (!username) {
    throw new Error('Missing required input: username');
  }

  const token = getInput('token', process.env.GITHUB_TOKEN ?? '');
  const theme = ThemeIdSchema.parse(getInput('theme', 'midnight'));
  const pet = CompanionIdSchema.parse(getInput('pet', 'cat'));
  const weather = WeatherIdSchema.parse(getInput('weather', 'auto'));
  const timeOfDay = TimeOfDaySchema.parse(getInput('time_of_day', 'auto'));
  const timezone = getInput('timezone', 'UTC');
  const animation = AnimationIntensitySchema.parse(getInput('animation', 'full'));
  const visitors = getBoolInput('visitors', true);
  const maxVisitors = parseBoundedInt(getInput('max_visitors', '3'), 3, 0, 3);
  const showUsernames = getBoolInput('show_usernames', true);
  const showBubbles = getBoolInput('show_bubbles', true);
  const showAchievements = getBoolInput('show_achievements', true);
  const showCaption = getBoolInput('show_caption', false);
  const reducedMotion = getBoolInput('reduced_motion', false);
  const cafeName = getInput('cafe_name', '') || undefined;
  const excludedRaw = getInput('excluded_collaborators', '');
  const excludedCollaborators = excludedRaw
    ? excludedRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  // BUG 16: Character appearance parity with Playground
  const hairRaw = getInput('hair_style', '');
  const outfitRaw = getInput('outfit_style', '');
  const accRaw = getInput('accessory', '');
  const character =
    hairRaw || outfitRaw || accRaw
      ? {
          hairStyle: hairRaw ? HairStyleSchema.parse(hairRaw) : undefined,
          outfitStyle: outfitRaw ? OutfitStyleSchema.parse(outfitRaw) : undefined,
          accessory: accRaw ? AccessorySchema.parse(accRaw) : undefined,
        }
      : undefined;

  const outputPath = resolveSafePath(getInput('output', 'merge-cafe.svg'), 'merge-cafe.svg');
  const statePath = resolveSafePath(getInput('state_file', DEFAULT_STATE_PATH), DEFAULT_STATE_PATH);

  // BUG 17: Reject conflicting output and state_file paths before any writes
  if (path.resolve(outputPath) === path.resolve(statePath)) {
    throw new Error(
      `output and state_file cannot point to the same path: ${path.relative(process.cwd(), outputPath)}`
    );
  }

  const config = MergeCafeConfigSchema.parse({
    username,
    cafeName,
    theme,
    pet,
    weather,
    timeOfDay,
    timezone,
    visitors,
    maxVisitors,
    showUsernames,
    showBubbles,
    showAchievements,
    showCaption,
    animation,
    reducedMotion,
    character,
    excludedCollaborators,
  });

  // BUG 09: Strictly fail on corrupted/incompatible state instead of silently wiping memories!
  const loaded = await loadPersistentStateDetailed(statePath);
  if (loaded.status === 'corrupted') {
    throw new Error(`Refusing to overwrite corrupted state file: ${loaded.error}`);
  }
  const previousState = loaded.status === 'ok' ? loaded.state : null;
  const existingSvg = await readExistingSvg(outputPath);

  const now = new Date();
  let activity;
  try {
    activity = await fetchGitHubActivity({
      username: config.username,
      token: token || undefined,
      excludedCollaborators: config.excludedCollaborators,
      maxVisitors: config.maxVisitors,
      previousState,
      now,
      logger: (msg) => console.log(`[merge-cafe] ${msg}`),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('Refusing to transfer achievements')) {
      throw err;
    }
    console.warn(`[merge-cafe] GitHub API fetch failed: ${message}`);
    if (existingSvg) {
      console.log('[merge-cafe] Preserving previous valid SVG to avoid empty fallback.');
      setOutput('changed', 'false');
      setOutput('output', path.relative(process.cwd(), outputPath));
      if (previousState?.lastState) setOutput('state', previousState.lastState);
      setOutput('size_bytes', String(Buffer.byteLength(existingSvg, 'utf8')));
      return;
    }
    throw err;
  }

  // BUG 07: Require activity data (restEvents or graphqlCalendar), not just repos metadata!
  const dc = activity.dataCompleteness;
  const activityDataUnavailable = Boolean(dc && !dc.restEvents && !dc.graphqlCalendar);
  if (activityDataUnavailable) {
    if (existingSvg) {
      console.warn(
        '[merge-cafe] Activity endpoints unavailable (events/calendar); preserving previous valid SVG.'
      );
      setOutput('changed', 'false');
      setOutput('output', path.relative(process.cwd(), outputPath));
      if (previousState?.lastState) setOutput('state', previousState.lastState);
      setOutput('size_bytes', String(Buffer.byteLength(existingSvg, 'utf8')));
      return;
    }
    throw new Error(
      'Unable to fetch GitHub activity data (events and contribution calendar both unavailable).'
    );
  }

  // Privacy (BUG 19): if visitors are disabled, do not render or persist collaborator handles
  const effectiveActivity = config.visitors
    ? activity
    : { ...activity, collaborators: [], allCollaborators: [] };
  // BUG 14: Pass reference date so time_of_day: 'auto' uses actual local hour in config.timezone!
  const result = renderCafeSvg(effectiveActivity, config, { now });
  const svgChanged = existingSvg !== result.svg;

  if (svgChanged) {
    await atomicWriteFile(outputPath, result.svg);
  }

  const nextState = mergePersistentState(previousState, effectiveActivity, undefined, {
    persistCollaborators: config.visitors,
    excludedCollaborators: config.excludedCollaborators,
  });

  const prevAchKey = (previousState?.achievements ?? [])
    .map((a) => a.id)
    .sort()
    .join(',');
  const nextAchKey = nextState.achievements
    .map((a) => a.id)
    .sort()
    .join(',');
  const prevFreqKey = JSON.stringify(
    Object.entries(previousState?.frequentCollaborators ?? {}).sort(([a], [b]) =>
      a.localeCompare(b)
    )
  );
  const nextFreqKey = JSON.stringify(
    Object.entries(nextState.frequentCollaborators).sort(([a], [b]) => a.localeCompare(b))
  );
  const prevMetricsKey = previousState
    ? JSON.stringify({
        peakStars: previousState.metrics.peakStars,
        totalMergedPrsSeen: previousState.metrics.totalMergedPrsSeen,
        totalReleasesSeen: previousState.metrics.totalReleasesSeen,
        dailyBaselineByDate: previousState.metrics.dailyBaselineByDate ?? {},
      })
    : '';
  const nextMetricsKey = JSON.stringify({
    peakStars: nextState.metrics.peakStars,
    totalMergedPrsSeen: nextState.metrics.totalMergedPrsSeen,
    totalReleasesSeen: nextState.metrics.totalReleasesSeen,
    dailyBaselineByDate: nextState.metrics.dailyBaselineByDate ?? {},
  });
  const stateChanged =
    !previousState ||
    previousState.userId !== nextState.userId ||
    previousState.migrationVersion !== nextState.migrationVersion ||
    JSON.stringify(previousState.seenInteractionIds) !==
      JSON.stringify(nextState.seenInteractionIds) ||
    prevAchKey !== nextAchKey ||
    prevFreqKey !== nextFreqKey ||
    prevMetricsKey !== nextMetricsKey ||
    previousState.lastState !== nextState.lastState ||
    previousState.lastActivityAt !== nextState.lastActivityAt;

  if (stateChanged || svgChanged) {
    await savePersistentState(statePath, nextState);
  }

  const changed = svgChanged || stateChanged;
  setOutput('changed', changed ? 'true' : 'false');
  setOutput('output', path.relative(process.cwd(), outputPath));
  setOutput('state', result.state);
  setOutput('size_bytes', String(result.byteLength));

  console.log(
    `[merge-cafe] Done: theme=${result.theme}, state=${result.state}, visitors=${result.visibleVisitors.length}, achievements=${result.unlockedAchievements.length}, size=${(result.byteLength / 1024).toFixed(1)} KB, changed=${changed}`
  );
}

main().catch((err) => {
  console.error(`[merge-cafe] Error: ${formatError(err)}`);
  process.exitCode = 1;
});
