import type {
  AchievementId,
  ActivityState,
  Collaborator,
  PersistentState,
  UnlockedAchievement,
} from '@merge-cafe/core';

export const ACTIVITY_WINDOWS = {
  commitsHours: 24,
  mergesHours: 48,
  releasesHours: 72,
  collaboratorsDays: 7,
  baselineDays: 90,
} as const;

export interface ActivityClassificationInput {
  recentCommits: number;
  recentPullRequests: number;
  mergedPullRequests: number;
  pullRequestReviews: number;
  recentReleases: number;
  daysSinceLastActivity: number;
  dailyAverageBaseline: number;
  todayActivityScore: number;
  previousDaysSinceActivity?: number;
  isReturning?: boolean;
  collaborators: readonly Collaborator[];
  hasRecentCollaboration?: boolean;
}

/**
 * Classifies developer activity relative to their own personal baseline
 * using explicit recency windows (commits 24h, merges 48h, releases 72h, collabs 7d).
 * Never punishes quiet periods or compares developers against each other.
 */
export function classifyActivityState(input: ActivityClassificationInput): ActivityState {
  const hasRecentWork =
    input.todayActivityScore > 0 ||
    input.recentCommits > 0 ||
    input.recentPullRequests > 0 ||
    input.pullRequestReviews > 0 ||
    input.mergedPullRequests > 0 ||
    input.recentReleases > 0;

  // Returning warmly after a genuine break between real work events (>= 7 days gap)
  if (
    hasRecentWork &&
    (input.isReturning === true ||
      (input.isReturning === undefined &&
        input.previousDaysSinceActivity !== undefined &&
        input.previousDaysSinceActivity >= 7))
  ) {
    return 'RETURNING';
  }

  // Celebrating a merged PR (48h) or release (72h)
  if (input.recentReleases > 0 || input.mergedPullRequests > 0) {
    return 'CELEBRATING';
  }

  // Collaborating only when there is genuinely recent human collaboration (7d window)
  const collabActive = input.hasRecentCollaboration ?? input.collaborators.length > 0;
  if (
    collabActive &&
    input.collaborators.length > 0 &&
    (input.pullRequestReviews > 0 || input.collaborators.some((c) => c.interactionCount >= 1))
  ) {
    if (
      input.todayActivityScore <= input.dailyAverageBaseline * 1.4 ||
      input.pullRequestReviews > 0
    ) {
      return 'COLLABORATING';
    }
  }

  // Quiet cozy day when no work happened in active recency windows
  if (!hasRecentWork) {
    return 'QUIET';
  }

  const baseline = Math.max(1, input.dailyAverageBaseline);
  const ratio = input.todayActivityScore / baseline;

  if (ratio >= 1.6) return 'BUSY';
  if (ratio >= 0.7) return 'FOCUSED';
  return 'LIGHT';
}

export function calculatePersonalBaseline(dailyCounts: readonly number[], fallback = 2): number {
  const nonZero = dailyCounts.filter((n) => n > 0);
  if (nonZero.length === 0) return fallback;
  // Median-like trimmed mean for compassionate, spike-resistant baseline
  const sorted = [...nonZero].sort((a, b) => a - b);
  const trim = Math.floor(sorted.length * 0.1);
  const slice = sorted.slice(trim, Math.max(trim + 1, sorted.length - trim));
  const avg = slice.reduce((sum, n) => sum + n, 0) / slice.length;
  return Number(Math.max(1, avg).toFixed(2));
}

export function evaluateAchievements(
  metrics: {
    totalStars: number;
    mergedPullRequests: number;
    authoredMergedPullRequests?: number;
    externalContributions: number;
    authoredExternalPullRequests?: number;
    totalReleases: number;
    contributorCount: number;
    organizationsContributed: number;
    isAnniversary: boolean;
    frequentCollaboratorCounts: Record<string, number>;
  },
  existingState?: PersistentState | null,
  nowIso?: string
): UnlockedAchievement[] {
  const timestamp = nowIso ?? new Date().toISOString();
  const map = new Map<AchievementId, UnlockedAchievement>();

  // Preserve ALL previously unlocked achievements permanently (never lose memories!)
  for (const prev of existingState?.achievements ?? []) {
    map.set(prev.id, prev);
  }

  const unlock = (id: AchievementId, source: 'historical' | 'observed' = 'historical') => {
    if (!map.has(id)) {
      map.set(id, { id, unlockedAt: timestamp, source });
    }
  };

  const peakStars = Math.max(metrics.totalStars, existingState?.metrics.peakStars ?? 0);
  const authoredMerges = metrics.authoredMergedPullRequests ?? metrics.mergedPullRequests;
  if (authoredMerges > 0 || (existingState?.metrics.totalMergedPrsSeen ?? 0) > 0) {
    unlock('first_merged_pr', 'historical');
  }
  const authoredExtPrs = metrics.authoredExternalPullRequests ?? metrics.externalContributions;
  if (authoredExtPrs > 0) unlock('first_external_pr', 'historical');
  if (metrics.totalReleases > 0 || (existingState?.metrics.totalReleasesSeen ?? 0) > 0) {
    unlock('first_release', 'historical');
  }
  if (peakStars >= 10) unlock('stars_10', 'historical');
  if (peakStars >= 50) unlock('stars_50', 'historical');
  if (peakStars >= 100) unlock('stars_100', 'historical');
  if (peakStars >= 500) unlock('stars_500', 'historical');
  if (peakStars >= 1000) unlock('stars_1000', 'historical');
  if (metrics.contributorCount > 0) unlock('first_contributor', 'historical');
  if (metrics.isAnniversary) unlock('github_anniversary', 'observed');
  if (metrics.organizationsContributed >= 2) unlock('multi_org_contributor', 'historical');
  if (Object.values(metrics.frequentCollaboratorCounts).some((count) => count >= 3)) {
    unlock('frequent_collaborator', 'observed');
  }

  return [...map.values()];
}
