import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  calculatePersonalBaseline,
  classifyActivityState,
  evaluateAchievements,
  fetchGitHubActivity,
  GitHubApiError,
  isBotAccount,
  loadPersistentState,
  mergePersistentState,
  savePersistentState,
  selectCollaborators,
} from '@merge-cafe/github';
import { DEMO_FIXTURES } from '../packages/cli/src/fixtures.js';

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe('@merge-cafe/github collaborator filtering', () => {
  it('filters automated bots and self-interactions', () => {
    expect(isBotAccount('dependabot[bot]')).toBe(true);
    expect(isBotAccount('github-actions')).toBe(true);
    expect(isBotAccount('renovate-bot')).toBe(true);
    expect(isBotAccount('my-helper', 'Bot')).toBe(true);
    expect(isBotAccount('mei-tanaka', 'User')).toBe(false);

    const chosen = selectCollaborators(
      [
        { username: 'owner', interactionType: 'commit' },
        { username: 'dependabot[bot]', interactionType: 'merge' },
        { username: 'github-actions[bot]', interactionType: 'commit' },
        { username: 'alice', interactionType: 'review', occurredAt: '2026-12-23T10:00:00Z' },
        { username: 'bob', interactionType: 'merge', occurredAt: '2026-12-24T08:00:00Z' },
        { username: 'blocked', interactionType: 'review' },
      ],
      {
        ownerUsername: 'owner',
        excluded: ['blocked'],
        maxCount: 3,
        now: new Date('2026-12-24T12:00:00Z'),
      }
    );

    expect(chosen.map((c) => c.username)).toEqual(['bob', 'alice']);
  });
});

describe('@merge-cafe/github baseline & classification', () => {
  it('uses compassionate personal baselines without punishing breaks', () => {
    expect(calculatePersonalBaseline([0, 0, 2, 3, 2, 40])).toBeGreaterThanOrEqual(2);
    expect(calculatePersonalBaseline([0, 0, 0], 2)).toBe(2);

    expect(
      classifyActivityState({
        recentCommits: 0,
        recentPullRequests: 0,
        mergedPullRequests: 0,
        pullRequestReviews: 0,
        recentReleases: 0,
        daysSinceLastActivity: 6,
        dailyAverageBaseline: 4,
        todayActivityScore: 0,
        collaborators: [],
      })
    ).toBe('QUIET');

    expect(
      classifyActivityState({
        recentCommits: 3,
        recentPullRequests: 0,
        mergedPullRequests: 0,
        pullRequestReviews: 0,
        recentReleases: 0,
        daysSinceLastActivity: 0.2,
        dailyAverageBaseline: 4,
        todayActivityScore: 3,
        previousDaysSinceActivity: 12,
        collaborators: [],
      })
    ).toBe('RETURNING');

    expect(
      classifyActivityState({
        recentCommits: 4,
        recentPullRequests: 1,
        mergedPullRequests: 1,
        pullRequestReviews: 0,
        recentReleases: 0,
        daysSinceLastActivity: 0.1,
        dailyAverageBaseline: 4,
        todayActivityScore: 4,
        collaborators: [],
      })
    ).toBe('CELEBRATING');
  });

  it('never loses previously unlocked achievements', () => {
    const prev = mergePersistentState(null, DEMO_FIXTURES.achievements);
    const evaluated = evaluateAchievements(
      {
        totalStars: 0,
        mergedPullRequests: 0,
        externalContributions: 0,
        totalReleases: 0,
        contributorCount: 0,
        organizationsContributed: 0,
        isAnniversary: false,
        frequentCollaboratorCounts: {},
      },
      prev
    );
    expect(evaluated.length).toBe(DEMO_FIXTURES.achievements.achievements.length);
  });
});

describe('@merge-cafe/github state persistence', () => {
  it('writes and reads versioned state atomically', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'merge-cafe-'));
    tempDirs.push(dir);
    const file = path.join(dir, '.merge-cafe', 'state.json');

    const state = mergePersistentState(null, DEMO_FIXTURES.active);
    await savePersistentState(file, state);
    const loaded = await loadPersistentState(file);
    expect(loaded?.schemaVersion).toBe(1);
    expect(loaded?.username).toBe('vishnukothakapu');
    expect(loaded?.achievements.length).toBeGreaterThan(0);

    // Same-day cron re-run must NOT inflate frequentCollaborators
    const rerunSameDay = mergePersistentState(loaded, DEMO_FIXTURES.active);
    expect(rerunSameDay.frequentCollaborators['mei-tanaka']).toBe(
      loaded?.frequentCollaborators['mei-tanaka']
    );

    // Distinct new interaction ID on a later day SHOULD increment frequentCollaborators
    const nextDayActivity = {
      ...DEMO_FIXTURES.active,
      collaborators: DEMO_FIXTURES.active.collaborators.map((c) =>
        c.username === 'mei-tanaka' ? { ...c, interactionIds: ['ev:new-review-999'] } : c
      ),
    };
    const nextDay = mergePersistentState(loaded, nextDayActivity, '2026-12-25T12:00:00.000Z');
    expect(nextDay.frequentCollaborators['mei-tanaka']).toBe(
      (loaded?.frequentCollaborators['mei-tanaka'] ?? 0) + 1
    );
  });
});

describe('@merge-cafe/github mocked API integration', () => {
  it('normalizes public REST responses and falls back cleanly without GraphQL', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/users/testdev')) {
        return new Response(
          JSON.stringify({
            login: 'testdev',
            id: 4242,
            created_at: '2022-12-24T00:00:00Z',
            public_repos: 5,
          }),
          { status: 200 }
        );
      }
      if (url.includes('/users/testdev/repos')) {
        return new Response(
          JSON.stringify([
            {
              name: 'cozy-app',
              full_name: 'testdev/cozy-app',
              fork: false,
              stargazers_count: 120,
              language: 'TypeScript',
              owner: { login: 'testdev' },
              pushed_at: '2026-12-24T06:00:00Z',
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('/events/public')) {
        return new Response(
          JSON.stringify([
            {
              type: 'PullRequestReviewEvent',
              created_at: '2026-12-24T09:00:00Z',
              repo: { name: 'otherorg/repo' },
              payload: {
                pull_request: {
                  number: 42,
                  user: { login: 'friend-dev', id: 9991, type: 'User' },
                },
              },
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('/contributors')) {
        return new Response(
          JSON.stringify([
            { login: 'dependabot[bot]', type: 'Bot', contributions: 10 },
            { login: 'friend-dev', id: 9991, type: 'User', contributions: 8 },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('/releases')) {
        return new Response(
          JSON.stringify([
            {
              tag_name: 'v1.0.0',
              published_at: '2026-12-23T12:00:00Z',
              draft: false,
              prerelease: false,
            },
          ]),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    });

    const activity = await fetchGitHubActivity({
      username: 'testdev',
      fetchImpl: mockFetch as unknown as typeof fetch,
      now: new Date('2026-12-24T12:00:00Z'),
    });

    expect(activity.source).toBe('github');
    expect(activity.totalStars).toBe(120);
    expect(activity.isAnniversary).toBe(true);
    expect(activity.activityState).toBe('CELEBRATING');
    expect(activity.collaborators.map((c) => c.username)).toEqual(['friend-dev']);
    expect(activity.achievements.some((a) => a.id === 'stars_100')).toBe(true);
    expect(activity.achievements.some((a) => a.id === 'github_anniversary')).toBe(true);
  });

  it('does not treat organizations, stars, or stale events as visitors or achievements', async () => {
    const now = new Date('2026-12-24T12:00:00Z');
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/users/devuser')) {
        return new Response(
          JSON.stringify({
            login: 'devuser',
            id: 1001,
            created_at: '2022-01-01T00:00:00Z',
            public_repos: 2,
          }),
          { status: 200 }
        );
      }
      if (url.includes('/users/devuser/repos')) {
        return new Response(
          JSON.stringify([
            {
              name: 'old-repo',
              full_name: 'devuser/old-repo',
              fork: false,
              stargazers_count: 5,
              language: 'Go',
              owner: { login: 'devuser' },
              // Last pushed 20 days ago -> historical contributor should NOT trigger COLLABORATING
              pushed_at: '2026-12-04T00:00:00Z',
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('/events/public')) {
        return new Response(
          JSON.stringify([
            // Starring someone else's repo must NOT unlock first_external_pr
            {
              type: 'WatchEvent',
              created_at: '2026-12-23T12:00:00Z',
              repo: { name: 'coolorg/awesome' },
              payload: { action: 'started' },
            },
            // Opening a PR against an organization must NOT turn the org into a visitor
            {
              type: 'PullRequestEvent',
              created_at: '2026-12-23T10:00:00Z',
              repo: { name: 'kubernetes/kubernetes' },
              org: { id: 13629408, login: 'kubernetes' },
              payload: {
                action: 'opened',
                pull_request: {
                  number: 99,
                  merged: false,
                  user: { login: 'devuser', type: 'User' },
                },
              },
            },
            // Push 10 days ago must NOT count as active 24h commits
            {
              type: 'PushEvent',
              created_at: '2026-12-14T10:00:00Z',
              repo: { name: 'devuser/old-repo' },
              payload: { commits: [{ sha: 'abc' }] },
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('/contributors')) {
        return new Response(
          JSON.stringify([
            { login: 'old-friend', id: 555, type: 'User', contributions: 3 },
            { login: 'some-org', id: 666, type: 'Organization', contributions: 1 },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('/releases')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    });

    const activity = await fetchGitHubActivity({
      username: 'devuser',
      fetchImpl: mockFetch as unknown as typeof fetch,
      now,
    });

    expect(activity.collaborators).toEqual([]);
    expect(activity.recentCommits).toBe(0);
    expect(activity.activityState).toBe('QUIET');
    // WatchEvent should NOT unlock multi_org_contributor; only genuine PR to kubernetes counts
    expect(activity.organizationsContributed).toBe(1);
    expect(activity.achievements.some((a) => a.id === 'multi_org_contributor')).toBe(false);
    // Historical contributor still unlocks permanent memory without becoming a live visitor
    expect(activity.achievements.some((a) => a.id === 'first_contributor')).toBe(true);
  });

  it('does not unlock first_external_pr from WatchEvent alone', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/users/staronly')) {
        return new Response(
          JSON.stringify({
            login: 'staronly',
            id: 2002,
            created_at: '2023-05-01T00:00:00Z',
            public_repos: 0,
          }),
          { status: 200 }
        );
      }
      if (url.includes('/repos')) return new Response(JSON.stringify([]), { status: 200 });
      if (url.includes('/events/public')) {
        return new Response(
          JSON.stringify([
            {
              type: 'WatchEvent',
              created_at: '2026-12-23T12:00:00Z',
              repo: { name: 'other/repo' },
              payload: { action: 'started' },
            },
          ]),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    });

    const activity = await fetchGitHubActivity({
      username: 'staronly',
      fetchImpl: mockFetch as unknown as typeof fetch,
      now: new Date('2026-12-24T12:00:00Z'),
    });

    expect(activity.externalContributions).toBe(0);
    expect(activity.achievements.some((a) => a.id === 'first_external_pr')).toBe(false);
    expect(activity.activityState).toBe('QUIET');
  });

  it('does not persist collaborators in state when persistCollaborators is false', () => {
    const next = mergePersistentState(null, DEMO_FIXTURES.collaborators, undefined, {
      persistCollaborators: false,
    });
    expect(next.frequentCollaborators).toEqual({});
  });

  it('surfaces rate-limit errors explicitly', async () => {
    const rateLimitedFetch = vi.fn(
      async () =>
        new Response('rate limit exceeded', {
          status: 403,
          headers: { 'x-ratelimit-remaining': '0' },
        })
    );

    await expect(
      fetchGitHubActivity({
        username: 'testdev',
        fetchImpl: rateLimitedFetch as unknown as typeof fetch,
      })
    ).rejects.toBeInstanceOf(GitHubApiError);
  });
});
