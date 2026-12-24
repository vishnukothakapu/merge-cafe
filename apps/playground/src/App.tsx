import { useMemo, useState, useEffect } from 'react';
import {
  renderCafeSvg,
  THEMES,
  type Accessory,
  type ActivityState,
  type AnimationIntensity,
  type CompanionId,
  type HairStyle,
  type OutfitStyle,
  type ThemeId,
  type TimeOfDay,
  type WeatherId,
} from '@merge-cafe/core';
import { buildDemoActivity } from './demoData.ts';

interface PlaygroundState {
  username: string;
  theme: ThemeId;
  pet: CompanionId;
  weather: WeatherId;
  timeOfDay: TimeOfDay;
  state: ActivityState;
  visitors: number;
  animation: AnimationIntensity;
  showUsernames: boolean;
  showBubbles: boolean;
  showAchievements: boolean;
  allAchievements: boolean;
  hairStyle: HairStyle;
  outfitStyle: OutfitStyle;
  accessory: Accessory;
  previewSurface: 'dark' | 'light';
}

const DEFAULTS: PlaygroundState = {
  username: 'vishnukothakapu',
  theme: 'midnight',
  pet: 'cat',
  weather: 'auto',
  timeOfDay: 'auto',
  state: 'FOCUSED',
  visitors: 2,
  animation: 'full',
  showUsernames: true,
  showBubbles: true,
  showAchievements: true,
  allAchievements: false,
  hairStyle: 'wavy',
  outfitStyle: 'apron',
  accessory: 'none',
  previewSurface: 'dark',
};

function loadInitialState(): PlaygroundState {
  const params = new URLSearchParams(window.location.search);
  return {
    username: params.get('user') || DEFAULTS.username,
    theme: (['midnight', 'sakura', 'forest'].includes(params.get('theme') ?? '')
      ? params.get('theme')
      : DEFAULTS.theme) as ThemeId,
    pet: (['cat', 'dog', 'rabbit', 'none'].includes(params.get('pet') ?? '')
      ? params.get('pet')
      : DEFAULTS.pet) as CompanionId,
    weather: (['auto', 'rain', 'clear', 'petals', 'fireflies', 'mist'].includes(
      params.get('weather') ?? ''
    )
      ? params.get('weather')
      : DEFAULTS.weather) as WeatherId,
    timeOfDay: (['auto', 'night', 'dusk', 'day', 'dawn'].includes(params.get('time') ?? '')
      ? params.get('time')
      : DEFAULTS.timeOfDay) as TimeOfDay,
    state: ([
      'QUIET',
      'LIGHT',
      'FOCUSED',
      'BUSY',
      'CELEBRATING',
      'COLLABORATING',
      'RETURNING',
    ].includes(params.get('state') ?? '')
      ? params.get('state')
      : DEFAULTS.state) as ActivityState,
    visitors: (() => {
      const raw = params.get('visitors');
      if (raw === null) return DEFAULTS.visitors;
      const n = Number.parseInt(raw, 10);
      if (!Number.isFinite(n)) return DEFAULTS.visitors;
      return Math.max(0, Math.min(3, n));
    })(),
    animation: (['full', 'subtle', 'static'].includes(params.get('anim') ?? '')
      ? params.get('anim')
      : DEFAULTS.animation) as AnimationIntensity,
    showUsernames: params.get('names') !== '0',
    showBubbles: params.get('bubbles') !== '0',
    showAchievements: params.get('ach') !== '0',
    allAchievements: params.get('allAch') === '1',
    hairStyle: (['short', 'bob', 'spiky', 'wavy', 'bun', 'curly'].includes(params.get('hair') ?? '')
      ? params.get('hair')
      : DEFAULTS.hairStyle) as HairStyle,
    outfitStyle: (['hoodie', 'apron', 'sweater', 'cardigan', 'jacket'].includes(
      params.get('outfit') ?? ''
    )
      ? params.get('outfit')
      : DEFAULTS.outfitStyle) as OutfitStyle,
    accessory: (['none', 'glasses', 'beanie', 'cap', 'scarf', 'headphones'].includes(
      params.get('acc') ?? ''
    )
      ? params.get('acc')
      : DEFAULTS.accessory) as Accessory,
    previewSurface: params.get('surface') === 'light' ? 'light' : 'dark',
  };
}

function PixelLogo() {
  return (
    <svg viewBox="0 0 16 16" className="w-8 h-8" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="6" y="1" width="1" height="2" fill="#ffe4a6" opacity="0.8" />
      <rect x="9" y="2" width="1" height="2" fill="#ffe4a6" opacity="0.6" />
      <rect x="3" y="5" width="9" height="8" fill="#26181a" />
      <rect x="4" y="6" width="7" height="6" fill="#f5e6c8" />
      <rect x="4" y="6" width="7" height="2" fill="#754a34" />
      <rect x="12" y="7" width="2" height="4" fill="#26181a" />
      <rect x="12" y="8" width="1" height="2" fill="#f5e6c8" />
      <rect x="2" y="13" width="12" height="2" fill="#d39457" />
      <rect x="6" y="9" width="3" height="2" fill="#d39457" />
    </svg>
  );
}

export default function App() {
  const [cfg, setCfg] = useState<PlaygroundState>(loadInitialState);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    params.set('user', cfg.username);
    params.set('theme', cfg.theme);
    params.set('pet', cfg.pet);
    if (cfg.weather !== 'auto') params.set('weather', cfg.weather);
    if (cfg.timeOfDay !== 'auto') params.set('time', cfg.timeOfDay);
    if (cfg.state !== 'FOCUSED') params.set('state', cfg.state);
    params.set('visitors', String(cfg.visitors));
    if (cfg.animation !== 'full') params.set('anim', cfg.animation);
    if (!cfg.showUsernames) params.set('names', '0');
    if (!cfg.showBubbles) params.set('bubbles', '0');
    if (!cfg.showAchievements) params.set('ach', '0');
    if (cfg.allAchievements) params.set('allAch', '1');
    if (cfg.hairStyle !== DEFAULTS.hairStyle) params.set('hair', cfg.hairStyle);
    if (cfg.outfitStyle !== DEFAULTS.outfitStyle) params.set('outfit', cfg.outfitStyle);
    if (cfg.accessory !== DEFAULTS.accessory) params.set('acc', cfg.accessory);
    if (cfg.previewSurface === 'light') params.set('surface', 'light');
    window.history.replaceState(null, '', `?${params.toString()}`);
  }, [cfg]);

  const rendered = useMemo(() => {
    const activity = buildDemoActivity(cfg.username, cfg.state, cfg.visitors, cfg.allAchievements);
    return renderCafeSvg(
      activity,
      {
        username: activity.username,
        theme: cfg.theme,
        pet: cfg.pet,
        weather: cfg.weather,
        timeOfDay: cfg.timeOfDay,
        visitors: cfg.visitors > 0,
        maxVisitors: cfg.visitors,
        showUsernames: cfg.showUsernames,
        showBubbles: cfg.showBubbles,
        showAchievements: cfg.showAchievements,
        animation: cfg.animation,
        character: {
          hairStyle: cfg.hairStyle,
          outfitStyle: cfg.outfitStyle,
          accessory: cfg.accessory,
        },
      },
      { now: new Date() }
    );
  }, [cfg]);

  const safeUser = cfg.username.replace(/[^a-zA-Z0-9-]/g, '') || 'YOUR_USERNAME';

  const workflowYaml = `name: Merge Café

on:
  schedule:
    - cron: "17 */6 * * *"
  workflow_dispatch:

permissions:
  contents: write

concurrency:
  group: merge-cafe
  cancel-in-progress: false

jobs:
  generate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: vishnukothakapu/merge-cafe@v1
        id: cafe
        with:
          username: \${{ github.repository_owner }}
          theme: ${cfg.theme}
          pet: ${cfg.pet}
          weather: ${cfg.weather}
          time_of_day: ${cfg.timeOfDay}
          visitors: ${cfg.visitors > 0}
          max_visitors: ${cfg.visitors}
          show_usernames: ${cfg.showUsernames}
          show_bubbles: ${cfg.showBubbles}
          show_achievements: ${cfg.showAchievements}
          animation: ${cfg.animation}
          hair_style: ${cfg.hairStyle}
          outfit_style: ${cfg.outfitStyle}
          accessory: ${cfg.accessory}
          token: \${{ secrets.GITHUB_TOKEN }}
      - name: Commit updated café
        if: steps.cafe.outputs.changed == 'true'
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add merge-cafe.svg .merge-cafe/state.json
          git commit -m "chore(merge-cafe): update café scene"
          git pull --rebase --autostash
          git push`;

  const readmeMarkdown = `![${safeUser}'s Merge Café](./merge-cafe.svg)`;

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied(null);
    }
  };

  const downloadSvg = (staticMode: boolean) => {
    const activity = buildDemoActivity(cfg.username, cfg.state, cfg.visitors, cfg.allAchievements);
    const out = renderCafeSvg(
      activity,
      {
        username: activity.username,
        theme: cfg.theme,
        pet: cfg.pet,
        weather: cfg.weather,
        timeOfDay: cfg.timeOfDay,
        visitors: cfg.visitors > 0,
        maxVisitors: cfg.visitors,
        showUsernames: cfg.showUsernames,
        showBubbles: cfg.showBubbles,
        showAchievements: cfg.showAchievements,
        animation: staticMode ? 'static' : cfg.animation,
        character: {
          hairStyle: cfg.hairStyle,
          outfitStyle: cfg.outfitStyle,
          accessory: cfg.accessory,
        },
      },
      { now: new Date() }
    );
    const blob = new Blob([out.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `merge-cafe-${cfg.theme}${staticMode ? '-static' : ''}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const update = <K extends keyof PlaygroundState>(key: K, value: PlaygroundState[K]) =>
    setCfg((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="min-h-screen bg-[#0f1422] text-[#f5ebd6]">
      {/* Header */}
      <header className="max-w-6xl mx-auto px-5 pt-6 pb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <PixelLogo />
          <div>
            <div className="font-semibold tracking-tight text-lg leading-none text-[#ffe9b8]">
              Merge Café
            </div>
            <div className="text-xs text-[#9cb0d4] mt-0.5">
              Your little corner of the internet, powered by GitHub.
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              update('previewSurface', cfg.previewSurface === 'dark' ? 'light' : 'dark')
            }
            className="px-3 py-1.5 rounded-lg text-xs border border-[#2d3b5c] bg-[#161e33] hover:bg-[#1e2947] transition cursor-pointer"
          >
            {cfg.previewSurface === 'dark' ? 'Light README' : 'Dark README'}
          </button>
          <a
            href="https://github.com/vishnukothakapu/merge-cafe"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#d39457] text-[#1a1210] hover:bg-[#f3bd73] transition"
          >
            View on GitHub
          </a>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 pb-16 space-y-6">
        {/* Hero */}
        <section className="text-center max-w-2xl mx-auto pt-2 pb-1">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#fff4d9]">
            Your GitHub profile has a new hangout.
          </h1>
          <p className="text-sm sm:text-base text-[#a6b6d4] mt-2">
            A tiny animated café where your code comes to life and your collaborators stop by for
            coffee.
          </p>
        </section>

        {/* Live Café Preview Stage */}
        <section
          className={`rounded-2xl p-4 sm:p-6 border transition ${
            cfg.previewSurface === 'light'
              ? 'bg-[#ffffff] border-[#d0d7de] text-[#1f2328]'
              : 'bg-[#0d1117] border-[#30363d] text-[#c9d1d9]'
          }`}
        >
          <div
            className="cafe-stage w-full overflow-hidden rounded-lg"
            dangerouslySetInnerHTML={{ __html: rendered.svg }}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs opacity-80">
            <span>
              Demo preview · <strong>{THEMES[cfg.theme].name}</strong> ·{' '}
              <code>{rendered.state}</code> · <code>{rendered.weather}</code> ·{' '}
              {(rendered.byteLength / 1024).toFixed(1)} KB SVG (zero JS)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadSvg(false)}
                className="px-2.5 py-1 rounded border border-current/20 hover:opacity-100 opacity-90 cursor-pointer"
              >
                Download SVG
              </button>
              <button
                type="button"
                onClick={() => downloadSvg(true)}
                className="px-2.5 py-1 rounded border border-current/20 hover:opacity-100 opacity-90 cursor-pointer"
              >
                Download Static
              </button>
              <button
                type="button"
                onClick={() => setCfg(DEFAULTS)}
                className="px-2.5 py-1 rounded border border-current/20 hover:opacity-100 opacity-90 cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
        </section>

        {/* Controls Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-[#151c30] border border-[#283554] rounded-2xl p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#c8d4ec]">GitHub Username</span>
                <input
                  value={cfg.username}
                  onChange={(e) => update('username', e.target.value)}
                  placeholder="vishnukothakapu"
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1221] border border-[#2d3b5c] text-sm text-[#fff4d9] focus:outline-none focus:border-[#d39457]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#c8d4ec]">Activity State (Demo)</span>
                <select
                  value={cfg.state}
                  onChange={(e) => update('state', e.target.value as ActivityState)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1221] border border-[#2d3b5c] text-sm text-[#fff4d9] focus:outline-none focus:border-[#d39457]"
                >
                  {[
                    'QUIET',
                    'LIGHT',
                    'FOCUSED',
                    'BUSY',
                    'CELEBRATING',
                    'COLLABORATING',
                    'RETURNING',
                  ].map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Theme Cards */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#c8d4ec]">Theme</div>
              <div className="grid grid-cols-3 gap-2.5">
                {(Object.values(THEMES) as (typeof THEMES)[ThemeId][]).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => update('theme', t.id)}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      cfg.theme === t.id
                        ? 'border-[#f3bd73] bg-[#212b47]'
                        : 'border-[#283554] bg-[#0f1526] hover:border-[#41537a]'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[#fff1d2]">{t.name}</div>
                    <div className="text-[11px] text-[#9cb0d4] mt-0.5 line-clamp-1">
                      {t.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Options row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-[#a8b8d8]">Companion</span>
                <select
                  value={cfg.pet}
                  onChange={(e) => update('pet', e.target.value as CompanionId)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1221] border border-[#2d3b5c] text-xs"
                >
                  <option value="cat">Cat</option>
                  <option value="dog">Dog</option>
                  <option value="rabbit">Rabbit</option>
                  <option value="none">None</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[#a8b8d8]">Weather</span>
                <select
                  value={cfg.weather}
                  onChange={(e) => update('weather', e.target.value as WeatherId)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1221] border border-[#2d3b5c] text-xs"
                >
                  <option value="auto">Auto</option>
                  <option value="rain">Rain</option>
                  <option value="petals">Petals</option>
                  <option value="fireflies">Fireflies</option>
                  <option value="clear">Clear</option>
                  <option value="mist">Mist</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[#a8b8d8]">Time of Day</span>
                <select
                  value={cfg.timeOfDay}
                  onChange={(e) => update('timeOfDay', e.target.value as TimeOfDay)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1221] border border-[#2d3b5c] text-xs"
                >
                  <option value="auto">Auto</option>
                  <option value="night">Night</option>
                  <option value="dusk">Dusk</option>
                  <option value="dawn">Dawn</option>
                  <option value="day">Day</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[#a8b8d8]">Animation</span>
                <select
                  value={cfg.animation}
                  onChange={(e) => update('animation', e.target.value as AnimationIntensity)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1221] border border-[#2d3b5c] text-xs"
                >
                  <option value="full">Full</option>
                  <option value="subtle">Subtle</option>
                  <option value="static">Static</option>
                </select>
              </label>
            </div>

            {/* Character customization */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-[#a8b8d8]">Visitors ({cfg.visitors})</span>
                <input
                  type="range"
                  min={0}
                  max={3}
                  value={cfg.visitors}
                  onChange={(e) => update('visitors', Number(e.target.value))}
                  className="w-full accent-[#d39457]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#a8b8d8]">Hair</span>
                <select
                  value={cfg.hairStyle}
                  onChange={(e) => update('hairStyle', e.target.value as HairStyle)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1221] border border-[#2d3b5c] text-xs"
                >
                  {['wavy', 'short', 'bob', 'spiky', 'bun', 'curly'].map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#a8b8d8]">Outfit</span>
                <select
                  value={cfg.outfitStyle}
                  onChange={(e) => update('outfitStyle', e.target.value as OutfitStyle)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1221] border border-[#2d3b5c] text-xs"
                >
                  {['apron', 'hoodie', 'sweater', 'cardigan', 'jacket'].map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#a8b8d8]">Accessory</span>
                <select
                  value={cfg.accessory}
                  onChange={(e) => update('accessory', e.target.value as Accessory)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1221] border border-[#2d3b5c] text-xs"
                >
                  {['none', 'glasses', 'beanie', 'cap', 'scarf', 'headphones'].map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Toggles */}
            <div className="flex flex-wrap gap-4 text-xs text-[#d6e0f5]">
              {(
                [
                  ['showUsernames', 'Show usernames'],
                  ['showBubbles', 'Show speech bubbles'],
                  ['showAchievements', 'Show memories'],
                  ['allAchievements', 'Showcase all 12 memories'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg[key]}
                    onChange={(e) => update(key, e.target.checked)}
                    className="accent-[#d39457]"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>

          {/* Install Snippets */}
          <div className="lg:col-span-5 bg-[#151c30] border border-[#283554] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#ffe9b8]">
                Install on your GitHub profile
              </h2>
              <button
                type="button"
                onClick={() => copyText('url', window.location.href)}
                className="text-xs px-2.5 py-1 rounded border border-[#324369] hover:bg-[#1e2947] cursor-pointer"
              >
                {copied === 'url' ? 'Copied link!' : 'Copy share URL'}
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#a8b8d8]">
                <span>1. .github/workflows/merge-cafe.yml</span>
                <button
                  type="button"
                  onClick={() => copyText('yaml', workflowYaml)}
                  className="text-[#f3bd73] hover:underline cursor-pointer"
                >
                  {copied === 'yaml' ? 'Copied!' : 'Copy YAML'}
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-[#0d1221] border border-[#24304d] text-[11px] leading-relaxed overflow-x-auto text-[#d8e3f5] max-h-64">
                <code>{workflowYaml}</code>
              </pre>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#a8b8d8]">
                <span>2. Add to your profile README.md</span>
                <button
                  type="button"
                  onClick={() => copyText('md', readmeMarkdown)}
                  className="text-[#f3bd73] hover:underline cursor-pointer"
                >
                  {copied === 'md' ? 'Copied!' : 'Copy Markdown'}
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-[#0d1221] border border-[#24304d] text-[11px] text-[#ffe9b8] overflow-x-auto">
                <code>{readmeMarkdown}</code>
              </pre>
            </div>

            <p className="text-[11px] text-[#8f9ec0] leading-relaxed">
              Works with GitHub’s built-in <code>GITHUB_TOKEN</code> — no backend server, no
              database, no sign-in required. Controls above preview demo fixtures locally in your
              browser.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
