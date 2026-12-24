import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const browserCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];
const browser = browserCandidates.find((p) => existsSync(p));
if (!browser) {
  console.error('No Chromium browser found for screenshot capture.');
  process.exit(1);
}

const outDir = path.resolve('tests/screenshots');
mkdirSync(outDir, { recursive: true });

const targets = [
  { svg: 'examples/midnight/cafe.svg', out: 'midnight-active.png', w: 960, h: 360, bg: '#0d1117' },
  { svg: 'examples/sakura/cafe.svg', out: 'sakura-collab.png', w: 960, h: 360, bg: '#0d1117' },
  { svg: 'examples/forest/cafe.svg', out: 'forest-quiet.png', w: 960, h: 360, bg: '#0d1117' },
  {
    svg: 'examples/states/achievements.svg',
    out: 'midnight-achievements.png',
    w: 960,
    h: 360,
    bg: '#0d1117',
  },
  {
    svg: 'examples/states/celebrating.svg',
    out: 'midnight-celebrating.png',
    w: 960,
    h: 360,
    bg: '#0d1117',
  },
  {
    svg: 'examples/midnight/cafe.svg',
    out: 'midnight-mobile-375.png',
    w: 375,
    h: 141,
    bg: '#0d1117',
  },
];

for (const t of targets) {
  const htmlPath = path.join(outDir, `${t.out}.html`);
  const svgUrl = pathToFileURL(path.resolve(t.svg)).href;
  writeFileSync(
    htmlPath,
    `<!doctype html><html><head><meta charset="utf-8"><style>
      *{margin:0;padding:0;box-sizing:border-box}
      body{background:${t.bg};width:${t.w}px;height:${t.h}px;overflow:hidden;display:block}
      img{width:${t.w}px;height:${t.h}px;display:block;image-rendering:pixelated}
    </style></head><body><img src="${svgUrl}" alt="cafe"/></body></html>`,
    'utf8'
  );
  const pngPath = path.join(outDir, t.out);
  const htmlUrl = pathToFileURL(htmlPath).href;
  const res = spawnSync(
    browser,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      `--window-size=${t.w},${t.h}`,
      `--screenshot=${pngPath}`,
      '--hide-scrollbars',
      '--virtual-time-budget=2500',
      htmlUrl,
    ],
    { encoding: 'utf8' }
  );
  if (res.status !== 0) {
    console.error(`Failed capturing ${t.out}:`, res.stderr || res.stdout);
  } else {
    console.log(`Captured ${pngPath}`);
  }
}
