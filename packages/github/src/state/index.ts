import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { NormalizedActivity, PersistentState } from '@merge-cafe/core';
import { PersistentStateSchema } from '@merge-cafe/core';

export const DEFAULT_STATE_PATH = '.merge-cafe/state.json';

export async function loadPersistentState(filePath: string): Promise<PersistentState | null> {
  try {
    const raw = await readFile(filePath, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    const result = PersistentStateSchema.safeParse(parsed);
    if (result.success) return result.data;
    return null;
  } catch {
    return null;
  }
}

export function mergePersistentState(
  previous: PersistentState | null,
  activity: NormalizedActivity,
  nowIso?: string,
  options?: { persistCollaborators?: boolean }
): PersistentState {
  const timestamp = nowIso ?? activity.fetchedAt;
  const currentDay = timestamp.slice(0, 10);
  const prevDay = previous?.lastUpdated?.slice(0, 10);
  const persistCollabs = options?.persistCollaborators ?? true;
  const freq: Record<string, number> = persistCollabs
    ? { ...(previous?.frequentCollaborators ?? {}) }
    : {};
  // Deduplicate per-day so repeated 6-hour cron runs don't falsely inflate collaborator counts
  const isNewDay = !prevDay || prevDay !== currentDay;
  if (persistCollabs && isNewDay) {
    for (const collab of activity.collaborators) {
      const key = collab.username.toLowerCase();
      freq[key] = (freq[key] ?? 0) + 1;
    }
  }

  const prevMetrics = previous?.metrics ?? {
    peakStars: 0,
    totalMergedPrsSeen: 0,
    totalReleasesSeen: 0,
    dailyBaselineHistory: [],
  };

  const baselineHistory = [...prevMetrics.dailyBaselineHistory, activity.todayActivityScore].slice(
    -90
  );

  // Merge achievements preserving earliest unlock metadata
  const achMap = new Map((previous?.achievements ?? []).map((a) => [a.id, a] as const));
  for (const ach of activity.achievements) {
    if (!achMap.has(ach.id)) {
      achMap.set(ach.id, ach);
    }
  }

  return {
    schemaVersion: 1,
    username: activity.username,
    lastUpdated: timestamp,
    lastActivityAt: activity.daysSinceLastActivity <= 1 ? timestamp : previous?.lastActivityAt,
    lastState: activity.activityState,
    achievements: [...achMap.values()],
    frequentCollaborators: freq,
    metrics: {
      peakStars: Math.max(prevMetrics.peakStars, activity.totalStars),
      totalMergedPrsSeen: Math.max(prevMetrics.totalMergedPrsSeen, activity.mergedPullRequests),
      totalReleasesSeen: Math.max(prevMetrics.totalReleasesSeen, activity.totalReleases),
      dailyBaselineHistory: baselineHistory,
    },
  };
}

/** Atomic write so partial/corrupted state or SVG files are never committed. */
export async function atomicWriteFile(filePath: string, content: string): Promise<void> {
  const dir = path.dirname(filePath);
  await mkdir(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}`;
  await writeFile(tmpPath, content, 'utf8');
  await rename(tmpPath, filePath);
}

export async function savePersistentState(filePath: string, state: PersistentState): Promise<void> {
  const validated = PersistentStateSchema.parse(state);
  await atomicWriteFile(filePath, `${JSON.stringify(validated, null, 2)}\n`);
}
