import { describe, expect, it, vi } from 'vitest';
import { fetchGitHubActivity, mergePersistentState } from '@merge-cafe/github';
import { DEMO_FIXTURES } from '../packages/cli/src/fixtures.js';

function makeFetch(handlers: {
  user?: Record<string, unknown>;
  repos?: unknown[];
  events?: unknown[];
  graphql?: Record<string, unknown>;
}) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/graphql')) {
      if (handlers.graphql) {
        return new Response(JSON.stringify(handlers.graphql), { status: 200 });
      }
      return new Response('{}', { status: 403 });
    }
    if (url.match(/\/users\/[^/]+$/)) {
      return new Response(
        JSON.stringify(
          handlers.user ?? {
            login: 'alice',
            id: 100,
            created_at: '2022-01-01T00:00:00Z',
            public_repos: 1,
          }
        ),
        { status: 200 }
      );
    }
    if (url.includes('/repos?')) {
      return new Response(JSON.stringify(handlers.repos ?? []), { status: 200 });
    }
    if (url.includes('/events/public')) {
      if (!handlers.events) return new Response('{}', { status: 403 });
      return new Response(JSON.stringify(handlers.events), { status: 200 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  }) as unknown as typeof fetch;
}

describe('v1.0.3 edge-case regressions (BUG 20-26)', () => {
  it('BUG 20: missing PR author does NOT unlock first_merged_pr or first_external_pr', async () => {
    const activity = await fetchGitHubActivity({
      username: 'alice',
      now: new Date('2026-12-24T12:00:00Z'),
      fetchImpl: makeFetch({
        events: [
          {
            id: 'no-author-1',
            type: 'PullRequestEvent',
            created_at: '2026-12-24T10:00:00Z',
            repo: { name: 'org/repo' },
            org: { id: 500, login: 'org' },
            payload: {
              action: 'closed',
              pull_request: {
                number: 42,
                merged: true,
                merged_by: { login: 'maintainer', id: 202, type: 'User' },
              },
            },
          },
        ],
      }),
    });
    expect(activity.authoredMergedPullRequests).toBe(0);
    expect(activity.authoredExternalPullRequests).toBe(0);
    expect(activity.achievements.some((a) => a.id === 'first_merged_pr')).toBe(false);
    expect(activity.achievements.some((a) => a.id === 'first_external_pr')).toBe(false);
  });

  it('BUG 21: repeated runs with identical API data produce identical baseline and state', async () => {
    const now = new Date('2026-12-24T12:00:00Z');
    const events = [
      {
        id: 't1',
        type: 'PushEvent',
        created_at: '2026-12-24T08:00:00Z',
        repo: { name: 'alice/a' },
      },
      {
        id: 't2',
        type: 'PushEvent',
        created_at: '2026-12-24T09:00:00Z',
        repo: { name: 'alice/a' },
      },
      {
        id: 't3',
        type: 'PushEvent',
        created_at: '2026-12-24T10:00:00Z',
        repo: { name: 'alice/a' },
      },
      {
        id: 't4',
        type: 'PushEvent',
        created_at: '2026-12-24T11:00:00Z',
        repo: { name: 'alice/a' },
      },
      {
        id: 't5',
        type: 'PushEvent',
        created_at: '2026-12-24T11:30:00Z',
        repo: { name: 'alice/a' },
      },
      {
        id: 'y1',
        type: 'PushEvent',
        created_at: '2026-12-23T10:00:00Z',
        repo: { name: 'alice/a' },
      },
    ];
    const r1 = await fetchGitHubActivity({
      username: 'alice',
      now,
      fetchImpl: makeFetch({ events }),
    });
    const st1 = mergePersistentState(null, r1, now.toISOString());
    const r2 = await fetchGitHubActivity({
      username: 'alice',
      now,
      previousState: st1,
      fetchImpl: makeFetch({ events }),
    });
    expect(r1.dailyAverageBaseline).toBe(3);
    expect(r2.dailyAverageBaseline).toBe(3);
    expect(r1.activityState).toBe('BUSY');
    expect(r2.activityState).toBe('BUSY');
  });

  it('BUG 22: excluded collaborator is removed from EVERY serialized state field & IDs are opaque', async () => {
    const rev = {
      id: '100',
      type: 'PullRequestReviewEvent',
      created_at: '2026-12-24T10:00:00Z',
      repo: { name: 'org/app' },
      org: { id: 1, login: 'org' },
      payload: {
        pull_request: { number: 1, user: { login: 'bob', id: 222, type: 'User' } },
      },
    };
    const r1 = await fetchGitHubActivity({
      username: 'alice',
      now: new Date('2026-12-24T12:00:00Z'),
      fetchImpl: makeFetch({ events: [rev] }),
    });
    const st1 = mergePersistentState(null, r1);
    expect(JSON.stringify(st1.seenInteractionIds)).not.toContain('bob');

    // Also scrub legacy non-opaque IDs containing ':bob'
    const withLegacyId = {
      ...st1,
      seenInteractionIds: [...st1.seenInteractionIds, 'ev:100:prauthor:bob'],
    };
    const st2 = mergePersistentState(withLegacyId, r1, undefined, {
      excludedCollaborators: ['bob'],
    });
    expect(JSON.stringify(st2)).not.toContain('bob');
  });

  it('BUG 23: legacy v1.0.1 unverified collaborator counts cannot trigger frequent_collaborator', async () => {
    const legacyState = {
      schemaVersion: 1 as const,
      username: 'alice',
      lastUpdated: '2026-12-23T12:00:00Z',
      achievements: [
        {
          id: 'stars_10' as const,
          unlockedAt: '2026-12-01T00:00:00Z',
          source: 'historical' as const,
        },
      ],
      frequentCollaborators: { rene: 2 },
      seenInteractionIds: [],
      metrics: {
        peakStars: 15,
        totalMergedPrsSeen: 0,
        totalReleasesSeen: 0,
        dailyBaselineHistory: [3, 4],
        dailyBaselineByDate: {},
      },
    };
    const activity = await fetchGitHubActivity({
      username: 'alice',
      now: new Date('2026-12-24T12:00:00Z'),
      previousState: legacyState,
      fetchImpl: makeFetch({
        events: [
          {
            id: 'rev-once',
            type: 'PullRequestReviewEvent',
            created_at: '2026-12-24T09:00:00Z',
            repo: { name: 'org/repo' },
            org: { id: 9, login: 'org' },
            payload: {
              pull_request: { number: 8, user: { login: 'rene', id: 777, type: 'User' } },
            },
          },
        ],
      }),
    });
    const migrated = mergePersistentState(legacyState, activity);
    expect(migrated.frequentCollaborators['rene']).toBe(1);
    expect(migrated.achievements.some((a) => a.id === 'stars_10')).toBe(true);
    expect(migrated.achievements.some((a) => a.id === 'frequent_collaborator')).toBe(false);
    expect(migrated.metrics.dailyBaselineHistory.length).toBeGreaterThanOrEqual(2);
  });

  it('BUG 24: intermediate work event prevents false RETURNING classification', async () => {
    const prev = {
      schemaVersion: 1 as const,
      username: 'alice',
      userId: 100,
      lastUpdated: '2026-12-17T12:00:00Z',
      lastActivityAt: '2026-12-17T12:00:00Z',
      achievements: [],
      frequentCollaborators: {},
      seenInteractionIds: [],
      migrationVersion: 2,
      metrics: {
        peakStars: 0,
        totalMergedPrsSeen: 0,
        totalReleasesSeen: 0,
        dailyBaselineHistory: [],
        dailyBaselineByDate: {},
      },
    };
    const activity = await fetchGitHubActivity({
      username: 'alice',
      now: new Date('2026-12-24T12:00:00Z'),
      previousState: prev,
      fetchImpl: makeFetch({
        events: [
          {
            id: 'p21',
            type: 'PushEvent',
            created_at: '2026-12-21T12:00:00Z',
            repo: { name: 'alice/a' },
          },
          {
            id: 'p24',
            type: 'PushEvent',
            created_at: '2026-12-24T10:00:00Z',
            repo: { name: 'alice/a' },
          },
        ],
      }),
    });
    expect(activity.activityState).not.toBe('RETURNING');
  });

  it('BUG 25: GraphQL response with errors or incomplete days is rejected', async () => {
    const activity = await fetchGitHubActivity({
      username: 'alice',
      token: 'ghp_test',
      now: new Date('2026-12-24T12:00:00Z'),
      fetchImpl: makeFetch({
        graphql: {
          errors: [{ message: 'Resource not accessible' }],
          data: {
            user: {
              contributionsCollection: {
                contributionCalendar: {
                  weeks: [{ contributionDays: [{}] }],
                },
              },
            },
          },
        },
      }),
    });
    expect(activity.dataCompleteness?.graphqlCalendar).toBe(false);
    expect(activity.dataCompleteness?.restEvents).toBe(false);
  });

  it('BUG 26: compact PR event with action="merged" celebrates and unlocks verified owner PR', async () => {
    const activity = await fetchGitHubActivity({
      username: 'alice',
      now: new Date('2026-12-24T12:00:00Z'),
      fetchImpl: makeFetch({
        events: [
          {
            id: 'cm1',
            type: 'PullRequestEvent',
            created_at: '2026-12-24T10:00:00Z',
            repo: { name: 'alice/app' },
            payload: {
              action: 'merged',
              pull_request: {
                number: 15,
                user: { login: 'alice', id: 100, type: 'User' },
              },
            },
          },
        ],
      }),
    });
    expect(activity.activityState).toBe('CELEBRATING');
    expect(activity.authoredMergedPullRequests).toBe(1);
    expect(activity.achievements.some((a) => a.id === 'first_merged_pr')).toBe(true);
  });

  it('persists eligible collaborators even when display max_visitors=0', () => {
    const activity = {
      ...DEMO_FIXTURES.collaborators,
      collaborators: [],
      allCollaborators: DEMO_FIXTURES.collaborators.collaborators,
    };
    const next = mergePersistentState(null, activity, undefined, { persistCollaborators: true });
    expect(Object.keys(next.frequentCollaborators).length).toBe(3);
  });
});
