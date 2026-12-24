import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { NormalizedActivity, PersistentState } from '@merge-cafe/core';
import { hashString, PersistentStateSchema } from '@merge-cafe/core';

export const DEFAULT_STATE_PATH = '.merge-cafe/state.json';
export const CURRENT_MIGRATION_VERSION = 2;

export type LoadStateResult =
  | { status: 'ok'; state: PersistentState }
  | { status: 'missing' }
  | { status: 'corrupted'; error: string };

/**
 * Strictly distinguishes missing state files from corrupted/incompatible JSON
 * so permanent memories are never silently overwritten on parse errors.
 */
export async function loadPersistentStateDetailed(filePath: string): Promise<LoadStateResult> {
  let raw: string;
  try {
    raw = await readFile(filePath, 'utf8');
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 'ENOENT') {
      return { status: 'missing' };
    }
    return {
      status: 'corrupted',
      error: err instanceof Error ? err.message : 'Unable to read state file',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return {
      status: 'corrupted',
      error: `Invalid JSON in state file: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  const result = PersistentStateSchema.safeParse(parsed);
  if (!result.success) {
    return {
      status: 'corrupted',
      error: `Incompatible state schema in ${filePath}`,
    };
  }

  return { status: 'ok', state: result.data };
}

export async function loadPersistentState(filePath: string): Promise<PersistentState | null> {
  const res = await loadPersistentStateDetailed(filePath);
  return res.status === 'ok' ? res.state : null;
}

/**
 * Detect legacy v1.0.0/v1.0.1 state containing unverified collaborator frequencies
 * (recorded before event-ID deduplication existed).
 */
export function isLegacyUnverifiedState(previous: PersistentState | null): boolean {
  if (!previous) return false;
  if ((previous.migrationVersion ?? 0) >= CURRENT_MIGRATION_VERSION) return false;
  return (
    previous.seenInteractionIds.length === 0 &&
    Object.keys(previous.frequentCollaborators).length > 0
  );
}

export function assertStateOwnership(
  previous: PersistentState | null,
  ownerUsername: string,
  ownerUserId?: number
): void {
  if (!previous) return;
  if (previous.userId !== undefined && ownerUserId !== undefined) {
    if (previous.userId !== ownerUserId) {
      throw new Error(
        `State file belongs to GitHub user ID ${previous.userId} (${previous.username}), not ${ownerUserId} (${ownerUsername}). Refusing to transfer achievements.`
      );
    }
    return;
  }
  if (previous.username.toLowerCase() !== ownerUsername.toLowerCase()) {
    throw new Error(
      `State file belongs to "${previous.username}", not "${ownerUsername}". Refusing to transfer achievements.`
    );
  }
}

export function buildOpaqueInteractionId(rawKey: string): string {
  return `h:${hashString(rawKey).toString(16)}`;
}

export function mergePersistentState(
  previous: PersistentState | null,
  activity: NormalizedActivity,
  nowIso?: string,
  options?: { persistCollaborators?: boolean; excludedCollaborators?: readonly string[] }
): PersistentState {
  assertStateOwnership(previous, activity.username, activity.userId);

  const timestamp = nowIso ?? activity.fetchedAt;
  const currentDay = timestamp.slice(0, 10);
  const persistCollabs = options?.persistCollaborators ?? true;
  const excludedSet = new Set(
    (options?.excludedCollaborators ?? []).map((u) => u.toLowerCase().trim()).filter(Boolean)
  );

  // BUG 23: When upgrading from legacy v1.0.1 state with unverified counts and no event IDs,
  // reset unverified collaborator frequency counts while preserving all achievements & timestamps.
  const legacyUpgrade = isLegacyUnverifiedState(previous);

  // BUG 22: Strip excluded handles from BOTH frequentCollaborators AND legacy seenInteractionIds
  const idContainsExcluded = (id: string): boolean => {
    if (excludedSet.size === 0) return false;
    const lowerId = id.toLowerCase();
    for (const ex of excludedSet) {
      if (lowerId.includes(`:${ex}`) || lowerId.endsWith(ex)) return true;
    }
    return false;
  };

  const seenIds = new Set<string>(
    persistCollabs && !legacyUpgrade
      ? (previous?.seenInteractionIds ?? []).filter((id) => !idContainsExcluded(id))
      : []
  );

  const freq: Record<string, number> = {};
  if (persistCollabs) {
    if (!legacyUpgrade) {
      for (const [handle, count] of Object.entries(previous?.frequentCollaborators ?? {})) {
        if (!excludedSet.has(handle.toLowerCase())) {
          freq[handle] = count;
        }
      }
    }

    // Use unsliced eligible collaborators so visual max_visitors never hides persistence!
    const sourceCollabs = activity.allCollaborators ?? activity.collaborators;
    for (const collab of sourceCollabs) {
      const key = collab.username.toLowerCase();
      if (excludedSet.has(key)) continue;
      const ids = collab.interactionIds ?? [];
      if (ids.length > 0) {
        let addedCount = 0;
        for (const id of ids) {
          if (!seenIds.has(id)) {
            seenIds.add(id);
            addedCount += 1;
          }
        }
        if (addedCount > 0) {
          freq[key] = (freq[key] ?? 0) + addedCount;
        }
      } else {
        // Opaque deterministic hash (no raw username embedded in seenInteractionIds!)
        const fallbackId = buildOpaqueInteractionId(
          `syn:${key}:${collab.interactionType}:${collab.lastInteractionAt ?? currentDay}`
        );
        if (!seenIds.has(fallbackId)) {
          seenIds.add(fallbackId);
          freq[key] = (freq[key] ?? 0) + 1;
        }
      }
    }
  }

  // Cap frequentCollaborators to top 100 entries to prevent unbounded state growth
  const boundedFreq: Record<string, number> = {};
  for (const [k, v] of Object.entries(freq)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 100)) {
    boundedFreq[k] = v;
  }

  const prevMetrics = previous?.metrics ?? {
    peakStars: 0,
    totalMergedPrsSeen: 0,
    totalReleasesSeen: 0,
    dailyBaselineHistory: [],
    dailyBaselineByDate: {},
  };

  // Date-keyed 90-day baseline (update current UTC day in place -> zero duplicate same-day commits!)
  const byDate: Record<string, number> = { ...(prevMetrics.dailyBaselineByDate ?? {}) };
  byDate[currentDay] = Math.max(byDate[currentDay] ?? 0, activity.todayActivityScore);
  const sortedDates = Object.keys(byDate).sort().slice(-90);
  const trimmedByDate: Record<string, number> = {};
  for (const d of sortedDates) {
    trimmedByDate[d] = byDate[d]!;
  }
  const hasDateMap = Object.keys(prevMetrics.dailyBaselineByDate ?? {}).length > 0;
  // Preserve legacy dailyBaselineHistory values when upgrading from v1.0.1 state
  const baselineHistory = hasDateMap
    ? sortedDates.map((d) => trimmedByDate[d]!)
    : [...prevMetrics.dailyBaselineHistory, activity.todayActivityScore].slice(-90);

  // Merge achievements preserving earliest unlock metadata
  const achMap = new Map((previous?.achievements ?? []).map((a) => [a.id, a] as const));
  for (const ach of activity.achievements) {
    if (!achMap.has(ach.id)) {
      achMap.set(ach.id, ach);
    }
  }

  // Track real work event timestamp, NOT workflow execution timestamp!
  let nextLastActivityAt = previous?.lastActivityAt;
  if (activity.lastWorkEventAt) {
    const prevMs = previous?.lastActivityAt ? Date.parse(previous.lastActivityAt) : 0;
    const candMs = Date.parse(activity.lastWorkEventAt);
    if (!Number.isNaN(candMs) && candMs > (Number.isNaN(prevMs) ? 0 : prevMs)) {
      nextLastActivityAt = activity.lastWorkEventAt;
    }
  }

  const mergedPrsSeen = Math.max(
    prevMetrics.totalMergedPrsSeen,
    activity.authoredMergedPullRequests ?? 0
  );

  return {
    schemaVersion: 1,
    username: activity.username,
    userId: activity.userId ?? previous?.userId,
    lastUpdated: timestamp,
    lastActivityAt: nextLastActivityAt,
    lastState: activity.activityState,
    achievements: [...achMap.values()],
    frequentCollaborators: boundedFreq,
    seenInteractionIds: [...seenIds].slice(-500),
    migrationVersion: CURRENT_MIGRATION_VERSION,
    metrics: {
      peakStars: Math.max(prevMetrics.peakStars, activity.totalStars),
      totalMergedPrsSeen: mergedPrsSeen,
      totalReleasesSeen: Math.max(prevMetrics.totalReleasesSeen, activity.totalReleases),
      dailyBaselineHistory: baselineHistory,
      dailyBaselineByDate: trimmedByDate,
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
