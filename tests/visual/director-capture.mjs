import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const browser = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].find((p) => existsSync(p));

if (!browser) {
  console.error('No Chromium browser found.');
  process.exit(1);
}

const tag = process.argv[2] || 'before';
const outDir = path.resolve('tests/screenshots/director');
mkdirSync(outDir, { recursive: true });

function capture(svgPath, outName, w, h, cropStyle = '') {
  const htmlPath = path.join(outDir, `${outName}.html`);
  const svgUrl = pathToFileURL(path.resolve(svgPath)).href;
  const imgStyle = cropStyle
    ? cropStyle
    : `width:${w}px;height:${h}px;display:block;image-rendering:pixelated;`;
  writeFileSync(
    htmlPath,
    `<!doctype html><html><head><meta charset="utf-8"><style>
      *{margin:0;padding:0;box-sizing:border-box}
      body{background:#0d1117;width:${w}px;height:${h}px;overflow:hidden;position:relative}
      img{${imgStyle}}
    </style></head><body><img src="${svgUrl}" alt="cafe"/></body></html>`,
    'utf8'
  );
  const pngPath = path.join(outDir, `${outName}.png`);
  const res = spawnSync(
    browser,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      `--window-size=${w},${h}`,
      `--screenshot=${pngPath}`,
      '--hide-scrollbars',
      '--virtual-time-budget=2200',
      pathToFileURL(htmlPath).href,
    ],
    { encoding: 'utf8' }
  );
  if (res.status === 0) {
    console.log(`Saved ${path.relative(process.cwd(), pngPath)}`);
  } else {
    console.error(`Failed ${outName}:`, res.stderr || res.stdout);
  }
}

// Full flagship Midnight Café (960x360)
capture('examples/midnight/cafe.svg', `${tag}-midnight`, 960, 360);

// Zoomed 2x pixel-inspection crops (full SVG rendered at 1920x720, cropped into 960x480)
capture(
  'examples/midnight/cafe.svg',
  `${tag}-zoom-left`,
  960,
  480,
  'position:absolute;width:1920px;height:720px;left:-140px;top:-195px;image-rendering:pixelated;'
);
capture(
  'examples/midnight/cafe.svg',
  `${tag}-zoom-right`,
  960,
  480,
  'position:absolute;width:1920px;height:720px;left:-760px;top:-195px;image-rendering:pixelated;'
);

// Small README width readability (375px)
capture('examples/midnight/cafe.svg', `${tag}-375`, 375, 141);

// Full Sakura & Forest
if (tag === 'before' || tag === 'final') {
  capture('examples/sakura/cafe.svg', `${tag}-sakura`, 960, 360);
  capture('examples/forest/cafe.svg', `${tag}-forest`, 960, 360);
}
