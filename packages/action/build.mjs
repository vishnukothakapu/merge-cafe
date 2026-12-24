import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('dist', { recursive: true });
await build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  outfile: 'dist/index.cjs',
  sourcemap: false,
  minify: true,
  banner: {
    js: '// Merge Café GitHub Action — bundled distributable (MIT License)',
  },
});
console.log('Bundled packages/action/dist/index.cjs');
