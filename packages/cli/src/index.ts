import path from 'node:path';
import {
  ActivityStateSchema,
  AnimationIntensitySchema,
  CompanionIdSchema,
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
import { DEMO_FIXTURES, getFixture } from './fixtures.js';

function parseArgs(argv: readonly string[]): {
  command: string;
  flags: Record<string, string | boolean>;
} {
  const command = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'generate';
  const startIdx = argv[0] && !argv[0].startsWith('--') ? 1 : 0;
  const flags: Record<string, string | boolean> = {};
  for (let i = startIdx; i < argv.length; i++) {
    const token = argv[i]!;
    if (!token.startsWith('--')) continue;
    const eq = token.indexOf('=');
    if (eq !== -1) {
      flags[token.slice(2, eq)] = token.slice(eq + 1);
    } else {
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        flags[token.slice(2)] = next;
        i += 1;
      } else {
        flags[token.slice(2)] = true;
      }
    }
  }
  return { command, flags };
}

function buildPreviewHtml(svg: string, title: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title} — Merge Café Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #0d1117;
      color: #e6edf3;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
      padding: 24px;
    }
    .card {
      width: min(960px, 100%);
      background: #161b22;
      border: 1px solid #30363d;
      border-radius: 12px;
      padding: 20px;
    }
    .frame { width: 100%; border-radius: 8px; overflow: hidden; line-height: 0; }
    .meta { margin-top: 12px; font-size: 13px; color: #8b949e; display: flex; justify-content: space-between; }
    @media (prefers-color-scheme: light) {
      body { background: #ffffff; color: #1f2328; }
      .card { background: #f6f8fa; border-color: #d0d7de; }
      .meta { color: #656d76; }
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="frame">${svg}</div>
    <div class="meta"><span>${title}</span><span>Animated self-contained SVG (no JS)</span></div>
  </div>
</body>
</html>`;
}

export async function runCli(argv: readonly string[]): Promise<number> {
  const { command, flags } = parseArgs(argv);

  if (command === 'fixtures') {
    console.log('Available Merge Café demo fixtures:');
    for (const [name, fx] of Object.entries(DEMO_FIXTURES)) {
      console.log(
        `  - ${name.padEnd(15)} state=${fx.activityState} visitors=${fx.collaborators.length} stars=${fx.totalStars}`
      );
    }
    return 0;
  }

  const isDemo = Boolean(flags.demo || flags.fixture || command === 'preview');
  const fixtureName = typeof flags.fixture === 'string' ? flags.fixture : 'active';
  const requestedUsername =
    typeof flags.username === 'string'
      ? flags.username
      : isDemo
        ? getFixture(fixtureName).username
        : 'vishnukothakapu';

  const theme = ThemeIdSchema.parse(typeof flags.theme === 'string' ? flags.theme : 'midnight');
  const pet = CompanionIdSchema.parse(typeof flags.pet === 'string' ? flags.pet : 'cat');
  const weather = WeatherIdSchema.parse(typeof flags.weather === 'string' ? flags.weather : 'auto');
  const timeOfDay = TimeOfDaySchema.parse(typeof flags.time === 'string' ? flags.time : 'auto');
  const timezone = typeof flags.timezone === 'string' ? flags.timezone : 'UTC';
  const animation = flags.static
    ? 'static'
    : AnimationIntensitySchema.parse(
        typeof flags.animation === 'string' ? flags.animation : 'full'
      );

  const maxVisitors =
    typeof flags.visitors === 'string'
      ? Math.max(0, Math.min(3, Number.parseInt(flags.visitors, 10) || 0))
      : 3;
  const visitorsEnabled =
    flags.visitors === 'false' || flags['no-visitors'] ? false : maxVisitors > 0;
  const showUsernames = flags['no-usernames'] ? false : true;
  const showBubbles = flags['no-bubbles'] ? false : true;
  const showAchievements = flags['no-achievements'] ? false : true;
  const statePath =
    typeof flags['state-file'] === 'string' ? flags['state-file'] : DEFAULT_STATE_PATH;
  const outPath = path.resolve(
    typeof flags.out === 'string'
      ? flags.out
      : command === 'preview'
        ? 'preview.html'
        : 'merge-cafe.svg'
  );
  const resolvedStatePath = path.resolve(statePath);
  if (!isDemo && outPath === resolvedStatePath) {
    throw new Error(`--out and --state-file cannot point to the same path: ${outPath}`);
  }

  let previousState = null;
  if (!isDemo) {
    const loaded = await loadPersistentStateDetailed(resolvedStatePath);
    if (loaded.status === 'corrupted') {
      throw new Error(`Refusing to overwrite corrupted state file: ${loaded.error}`);
    }
    previousState = loaded.status === 'ok' ? loaded.state : null;
  }

  const now = new Date();
  let activity = isDemo
    ? structuredClone(getFixture(fixtureName))
    : await fetchGitHubActivity({
        username: requestedUsername,
        token: process.env.GITHUB_TOKEN || process.env.GH_TOKEN,
        maxVisitors,
        previousState,
        now,
        logger: (m) => console.warn(`[merge-cafe] ${m}`),
      });

  if (typeof flags.state === 'string') {
    const parsedState = ActivityStateSchema.safeParse(flags.state.toUpperCase());
    if (parsedState.success) {
      activity = { ...activity, activityState: parsedState.data };
    } else {
      console.error(`Invalid --state value: ${flags.state}`);
      return 1;
    }
  }

  if (!isDemo && activity.dataCompleteness) {
    const dc = activity.dataCompleteness;
    if (!dc.restEvents && !dc.graphqlCalendar) {
      console.error(
        '[merge-cafe] Unable to fetch GitHub activity data (events and calendar unavailable).'
      );
      return 1;
    }
  }

  const effectiveActivity = visitorsEnabled
    ? activity
    : { ...activity, collaborators: [], allCollaborators: [] };
  const result = renderCafeSvg(
    effectiveActivity,
    {
      username: requestedUsername,
      theme,
      pet,
      weather,
      timeOfDay,
      timezone,
      visitors: visitorsEnabled,
      maxVisitors,
      showUsernames,
      showBubbles,
      showAchievements,
      animation,
      reducedMotion: Boolean(flags['reduced-motion']),
      showCaption: Boolean(flags.caption),
    },
    { now }
  );

  if (command === 'preview' || outPath.endsWith('.html')) {
    await atomicWriteFile(outPath, buildPreviewHtml(result.svg, `${requestedUsername} (${theme})`));
  } else {
    await atomicWriteFile(outPath, result.svg);
    if (!isDemo && flags['save-state'] !== false) {
      const nextState = mergePersistentState(previousState, effectiveActivity, undefined, {
        persistCollaborators: visitorsEnabled,
      });
      await savePersistentState(resolvedStatePath, nextState);
    }
  }

  const kb = (result.byteLength / 1024).toFixed(1);
  console.log(
    `Generated ${path.relative(process.cwd(), outPath)} (${kb} KB) — theme=${result.theme}, state=${result.state}, weather=${result.weather}, visitors=${result.visibleVisitors.length}, achievements=${result.unlockedAchievements.length}`
  );
  return 0;
}
