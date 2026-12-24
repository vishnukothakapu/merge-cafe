#!/usr/bin/env node
import { runCli } from './index.js';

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

runCli(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err) => {
    console.error(`[merge-cafe] ${formatError(err)}`);
    process.exitCode = 1;
  });
