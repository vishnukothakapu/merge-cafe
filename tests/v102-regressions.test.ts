import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderCafeSvg } from '@merge-cafe/core';
import {
  fetchGitHubActivity,
  loadPersistentStateDetailed,
  mergePersistentState,
} from '@merge-cafe/github';
import { DEMO_FIXTURES } from '../packages/cli/src/fixtures.js';

const tempDirs: string[] = [];
afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

function makeFetch(handlers: {
  user?: Record<string, unknown>;
  repos?: unknown[];
  events?: unknown[];
  contributors?: unknown[];
  releases?: unknown[];
}) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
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
      return new Response(JSON.stringify(handlers.events ?? []), { status: 200 });
    }
    if (url.includes('/contributors')) {
      return new Response(JSON.stringify(handlers.contributors ?? []), { status: 200 });
    }
    if (url.includes('/releases')) {
      return new Response(JSON.stringify(handlers.releases ?? []), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  }) as unknown as typeof fetch;
}

describe('v1.0.2 activity accuracy & state reliability regressions', () => {
  it('BUG 01: historical contributor on recently pushed repo does NOT become a visitor', async () => {
    const now = new Date('2026-12-24T12:00:00Z');
    const activity = await fetchGitHubActivity({
      username: 'alice',
      now,
      fetchImpl: makeFetch({
        repos: [
          {
            name: 'linkid',
            full_name: 'alice/linkid',
            fork: false,
            stargazers_count: 5,
            language: 'TypeScript',
            owner: { login: 'alice' },
            pushed_at: '2026-12-24T11:00:00Z',
          },
        ],
        events: [],
        contributors: [{ login: 'bob', id: 200, type: 'User', contributions: 10 }],
      }),
    });
    expect(activity.collaborators).toEqual([]);
    expect(activity.activityState).toBe('QUIET');
    expect(activity.achievements.some((a) => a.id === 'first_contributor')).toBe(true);
  });

  it('BUG 02 & 03: external pushes, reviews, and personal owners do NOT unlock PR or org achievements', async () => {
    const now = new Date('2026-12-24T12:00:00Z');
    const activity = await fetchGitHubActivity({
      username: 'alice',
      now,
      fetchImpl: makeFetch({
        events: [
          {
            id: 'e1',
            type: 'PushEvent',
            created_at: '2026-12-24T09:00:00Z',
            repo: { name: 'bob/test' },
            payload: { commits: [{ sha: '1' }] },
          },
          {
            id: 'e2',
            type: 'PushEvent',
            created_at: '2026-12-24T10:00:00Z',
            repo: { name: 'carol/test' },
            payload: { commits: [{ sha: '2' }] },
          },
          {
            id: 'e3',
            type: 'PullRequestReviewEvent',
            created_at: '2026-12-24T11:00:00Z',
            repo: { name: 'dave/lib' },
            payload: {
              pull_request: { number: 5, user: { login: 'dave', id: 400, type: 'User' } },
            },
          },
        ],
      }),
    });
    expect(activity.authoredExternalPullRequests).toBe(0);
    expect(activity.externalPushes).toBe(2);
    expect(activity.externalReviews).toBe(1);
    expect(activity.organizationsContributed).toBe(0);
    expect(activity.achievements.some((a) => a.id === 'first_external_pr')).toBe(false);
    expect(activity.achievements.some((a) => a.id === 'multi_org_contributor')).toBe(false);
  });

  it('BUG 04: merging another developer PR celebrates without unlocking owner first_merged_pr', async () => {
    const activity = await fetchGitHubActivity({
      username: 'alice',
      now: new Date('2026-12-24T12:00:00Z'),
      fetchImpl: makeFetch({
        events: [
          {
            id: 'm1',
            type: 'PullRequestEvent',
            created_at: '2026-12-24T10:00:00Z',
            repo: { name: 'alice/repo' },
            payload: {
              action: 'closed',
              pull_request: {
                number: 11,
                merged: true,
                user: { login: 'bob', id: 200, type: 'User' },
                merged_by: { login: 'alice', id: 100, type: 'User' },
              },
            },
          },
        ],
      }),
    });
    expect(activity.activityState).toBe('CELEBRATING');
    expect(activity.authoredMergedPullRequests).toBe(0);
    expect(activity.achievements.some((a) => a.id === 'first_merged_pr')).toBe(false);
  });

  it('BUG 05: polling the exact same review event ID across 4 days counts ONCE', async () => {
    const ev = {
      id: 'rev-12345',
      type: 'PullRequestReviewEvent',
      created_at: '2026-12-24T08:00:00Z',
      repo: { name: 'org/app' },
      org: { id: 999, login: 'org' },
      payload: {
        pull_request: { number: 7, user: { login: 'rene', id: 777, type: 'User' } },
      },
    };
    let state = null;
    for (const day of ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-29']) {
      const activity = await fetchGitHubActivity({
        username: 'alice',
        now: new Date(`${day}T12:00:00Z`),
        previousState: state,
        fetchImpl: makeFetch({ events: [ev] }),
      });
      state = mergePersistentState(state, activity, `${day}T12:00:00Z`);
    }
    expect(state?.frequentCollaborators['rene']).toBe(1);
    expect(state?.achievements.some((a) => a.id === 'frequent_collaborator')).toBe(false);
  });

  it('BUG 06: four identical same-day runs update ONE date-keyed baseline entry', () => {
    let state = null;
    for (const hr of ['00', '06', '12', '18']) {
      state = mergePersistentState(state, DEMO_FIXTURES.active, `2026-12-24T${hr}:00:00.000Z`);
    }
    expect(Object.keys(state?.metrics.dailyBaselineByDate ?? {})).toEqual(['2026-12-24']);
    expect(state?.metrics.dailyBaselineHistory.length).toBe(1);
  });

  it('BUG 08: changing username with existing state throws instead of transferring achievements', () => {
    const aliceState = mergePersistentState(null, {
      ...DEMO_FIXTURES.achievements,
      username: 'alice',
      userId: 100,
    });
    expect(() =>
      mergePersistentState(aliceState, {
        ...DEMO_FIXTURES['new-user'],
        username: 'eve',
        userId: 999,
      })
    ).toThrow(/Refusing to transfer achievements/);
  });

  it('BUG 09: corrupted state JSON is reported and preserved untouched', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'mc-corrupt-'));
    tempDirs.push(dir);
    const stateFile = path.join(dir, 'state.json');
    await writeFile(stateFile, '{not valid json', 'utf8');

    const loaded = await loadPersistentStateDetailed(stateFile);
    expect(loaded.status).toBe('corrupted');
    expect(await readFile(stateFile, 'utf8')).toBe('{not valid json');
  });

  it('BUG 10 & 11: same-day WatchEvent stays QUIET and RETURNING does not repeat', async () => {
    const starActivity = await fetchGitHubActivity({
      username: 'alice',
      now: new Date('2026-12-24T12:00:00Z'),
      previousState: {
        schemaVersion: 1,
        username: 'alice',
        userId: 100,
        lastUpdated: '2026-12-10T12:00:00Z',
        lastActivityAt: '2026-12-10T12:00:00Z',
        achievements: [],
        frequentCollaborators: {},
        seenInteractionIds: [],
        metrics: {
          peakStars: 0,
          totalMergedPrsSeen: 0,
          totalReleasesSeen: 0,
          dailyBaselineHistory: [],
          dailyBaselineByDate: {},
        },
      },
      fetchImpl: makeFetch({
        events: [
          {
            id: 'star1',
            type: 'WatchEvent',
            created_at: '2026-12-24T10:00:00Z',
            repo: { name: 'someone/repo' },
          },
        ],
      }),
    });
    expect(starActivity.todayActivityScore).toBe(0);
    expect(starActivity.activityState).toBe('QUIET');

    // Genuine work event after 10-day gap triggers RETURNING once, NOT on repeat
    const pushEvent = {
      id: 'p1',
      type: 'PushEvent',
      created_at: '2026-12-24T09:00:00Z',
      repo: { name: 'alice/app' },
      payload: { commits: [{ sha: 'x' }] },
    };
    const prev = {
      schemaVersion: 1 as const,
      username: 'alice',
      userId: 100,
      lastUpdated: '2026-12-14T09:00:00Z',
      lastActivityAt: '2026-12-14T09:00:00Z',
      achievements: [],
      frequentCollaborators: {},
      seenInteractionIds: [],
      metrics: {
        peakStars: 0,
        totalMergedPrsSeen: 0,
        totalReleasesSeen: 0,
        dailyBaselineHistory: [],
        dailyBaselineByDate: {},
      },
    };
    const firstRun = await fetchGitHubActivity({
      username: 'alice',
      now: new Date('2026-12-24T12:00:00Z'),
      previousState: prev,
      fetchImpl: makeFetch({ events: [pushEvent] }),
    });
    expect(firstRun.activityState).toBe('RETURNING');

    const saved = mergePersistentState(prev, firstRun);
    const secondRun = await fetchGitHubActivity({
      username: 'alice',
      now: new Date('2026-12-24T18:00:00Z'),
      previousState: saved,
      fetchImpl: makeFetch({ events: [pushEvent] }),
    });
    expect(secondRun.activityState).not.toBe('RETURNING');
  });

  it('BUG 12: maxVisitors display limit does NOT alter activityState', async () => {
    const rev = {
      id: 'r1',
      type: 'PullRequestReviewEvent',
      created_at: '2026-12-24T10:00:00Z',
      repo: { name: 'org/app' },
      org: { id: 55, login: 'org' },
      payload: {
        pull_request: { number: 3, user: { login: 'rene', id: 77, type: 'User' } },
      },
    };
    const withThree = await fetchGitHubActivity({
      username: 'alice',
      now: new Date('2026-12-24T12:00:00Z'),
      maxVisitors: 3,
      fetchImpl: makeFetch({ events: [rev] }),
    });
    const withZero = await fetchGitHubActivity({
      username: 'alice',
      now: new Date('2026-12-24T12:00:00Z'),
      maxVisitors: 0,
      fetchImpl: makeFetch({ events: [rev] }),
    });
    expect(withThree.activityState).toBe('COLLABORATING');
    expect(withZero.activityState).toBe('COLLABORATING');
    expect(withZero.collaborators).toEqual([]);
  });

  it('BUG 14: automatic timeOfDay lighting reflects timezone when now is provided', () => {
    const fixedNow = new Date('2026-12-24T12:00:00Z');
    const utcDay = renderCafeSvg(
      DEMO_FIXTURES.active,
      { username: 'alice', theme: 'midnight', timeOfDay: 'auto', timezone: 'UTC' },
      { now: fixedNow }
    );
    const tokyoNight = renderCafeSvg(
      DEMO_FIXTURES.active,
      { username: 'alice', theme: 'midnight', timeOfDay: 'auto', timezone: 'Asia/Tokyo' },
      { now: fixedNow }
    );
    expect(utcDay.timeOfDay).toBe('day');
    expect(tokyoNight.timeOfDay).toBe('night');
    expect(utcDay.svg).not.toBe(tokyoNight.svg);
  });

  it('BUG 19: excluding a previously stored collaborator prunes them from state', () => {
    const initial = mergePersistentState(null, DEMO_FIXTURES.collaborators);
    expect(initial.frequentCollaborators['mei-tanaka']).toBeGreaterThan(0);

    const pruned = mergePersistentState(initial, DEMO_FIXTURES.collaborators, undefined, {
      excludedCollaborators: ['mei-tanaka'],
    });
    expect(pruned.frequentCollaborators['mei-tanaka']).toBeUndefined();
  });
});
