import type { NormalizedActivity } from '@merge-cafe/core';

const NOW = '2026-12-24T12:00:00.000Z';

export const DEMO_COLLABORATORS = [
  {
    username: 'mei-tanaka',
    id: 204811,
    interactionType: 'review' as const,
    interactionCount: 5,
    significance: 9,
    bubbleText: 'LGTM!',
  },
  {
    username: 'lucas-m',
    id: 412098,
    interactionType: 'merge' as const,
    interactionCount: 3,
    significance: 7,
    bubbleText: 'PR #1618',
  },
  {
    username: 'priya-s',
    id: 891342,
    interactionType: 'commit' as const,
    interactionCount: 3,
    significance: 6,
    bubbleText: 'Coffee?',
  },
];

export const ALL_ACHIEVEMENTS: NormalizedActivity['achievements'] = [
  { id: 'first_merged_pr', source: 'historical' },
  { id: 'first_external_pr', source: 'historical' },
  { id: 'first_release', source: 'historical' },
  { id: 'stars_10', source: 'historical' },
  { id: 'stars_50', source: 'historical' },
  { id: 'stars_100', source: 'historical' },
  { id: 'stars_500', source: 'historical' },
  { id: 'stars_1000', source: 'historical' },
  { id: 'first_contributor', source: 'historical' },
  { id: 'github_anniversary', source: 'observed' },
  { id: 'frequent_collaborator', source: 'observed' },
  { id: 'multi_org_contributor', source: 'historical' },
];

export function buildDemoActivity(
  username: string,
  state: NormalizedActivity['activityState'],
  visitorCount: number,
  showAllAchievements: boolean
): NormalizedActivity {
  const safeUser = username.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 39) || 'vishnukothakapu';
  return {
    username: safeUser,
    source: 'demo',
    fetchedAt: NOW,
    publicRepos: 28,
    totalStars: showAllAchievements ? 1420 : 168,
    recentCommits: state === 'QUIET' ? 0 : state === 'BUSY' ? 36 : 14,
    recentPullRequests: state === 'QUIET' ? 0 : 4,
    mergedPullRequests: state === 'CELEBRATING' ? 3 : 1,
    pullRequestReviews: state === 'COLLABORATING' ? 5 : 2,
    issuesOpened: 1,
    issuesClosed: 2,
    recentReleases: state === 'CELEBRATING' ? 1 : 0,
    totalReleases: 5,
    externalContributions: 6,
    contributorCount: 8,
    organizationsContributed: 3,
    daysSinceLastActivity: state === 'QUIET' ? 6 : 0.1,
    dailyAverageBaseline: 5,
    todayActivityScore: state === 'BUSY' ? 16 : state === 'QUIET' ? 0 : 6,
    topLanguages: ['TypeScript', 'Python'],
    activityState: state,
    isAnniversary: showAllAchievements,
    collaborators: DEMO_COLLABORATORS.slice(0, visitorCount),
    achievements: showAllAchievements ? ALL_ACHIEVEMENTS : ALL_ACHIEVEMENTS.slice(0, 6),
  };
}
