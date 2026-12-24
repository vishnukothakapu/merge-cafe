import { z } from 'zod';
import type { NormalizedActivity, PersistentState } from '@merge-cafe/core';
import {
  isBotAccount,
  selectCollaborators,
  type RawCollaboratorInteraction,
} from '../collaborators/index.js';
import {
  ACTIVITY_WINDOWS,
  calculatePersonalBaseline,
  classifyActivityState,
  evaluateAchievements,
} from '../normalization/index.js';
import {
  assertStateOwnership,
  buildOpaqueInteractionId,
  isLegacyUnverifiedState,
} from '../state/index.js';

const GitHubUserSchema = z.object({
  login: z.string(),
  id: z.number().int().positive(),
  type: z.string().optional(),
  created_at: z.string(),
  public_repos: z.number().int().nonnegative().default(0),
});

const GitHubRepoSchema = z.object({
  name: z.string(),
  full_name: z.string(),
  fork: z.boolean().default(false),
  stargazers_count: z.number().int().nonnegative().default(0),
  language: z.string().nullable().optional(),
  owner: z.object({ login: z.string(), type: z.string().optional() }),
  pushed_at: z.string().nullable().optional(),
  private: z.boolean().optional(),
});

const GitHubEventSchema = z.object({
  id: z.string().optional(),
  type: z.string(),
  created_at: z.string(),
  actor: z.object({ login: z.string(), id: z.number().optional() }).optional(),
  org: z.object({ id: z.number().int().positive(), login: z.string() }).optional(),
  repo: z.object({ name: z.string() }).optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
});

const GitHubContributorSchema = z.object({
  login: z.string(),
  id: z.number().int().positive().optional(),
  type: z.string().optional(),
  contributions: z.number().int().nonnegative().default(0),
});

const GitHubReleaseSchema = z.object({
  tag_name: z.string(),
  published_at: z.string().nullable().optional(),
  draft: z.boolean().default(false),
  prerelease: z.boolean().default(false),
});

const GraphQLCalendarSchema = z.object({
  data: z.object({
    user: z.object({
      contributionsCollection: z.object({
        contributionCalendar: z.object({
          weeks: z
            .array(
              z.object({
                contributionDays: z
                  .array(
                    z.object({
                      contributionCount: z.number().int().nonnegative(),
                    })
                  )
                  .min(1),
              })
            )
            .min(1),
        }),
      }),
    }),
  }),
  errors: z.array(z.unknown()).optional(),
});

export interface GitHubClientOptions {
  username: string;
  token?: string;
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
  excludedCollaborators?: readonly string[];
  maxVisitors?: number;
  previousState?: PersistentState | null;
  now?: Date;
  logger?: (msg: string) => void;
}

export class GitHubApiError extends Error {
  readonly status?: number;
  readonly rateLimited: boolean;

  constructor(message: string, status?: number, rateLimited = false) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
    this.rateLimited = rateLimited;
  }
}

function redactToken(text: string, token?: string): string {
  if (!token) return text;
  return text.split(token).join('[REDACTED]');
}

function isSameMonthDay(isoDate: string, now: Date): boolean {
  const created = new Date(isoDate);
  if (Number.isNaN(created.getTime())) return false;
  if (created.getUTCFullYear() >= now.getUTCFullYear()) return false;
  return created.getUTCMonth() === now.getUTCMonth() && created.getUTCDate() === now.getUTCDate();
}

const WORK_EVENT_TYPES = new Set([
  'PushEvent',
  'PullRequestEvent',
  'PullRequestReviewEvent',
  'IssuesEvent',
  'CreateEvent',
  'ReleaseEvent',
]);

export async function fetchGitHubActivity(
  options: GitHubClientOptions
): Promise<NormalizedActivity> {
  const username = options.username.trim();
  if (!/^[a-zA-Z0-9-]+$/.test(username)) {
    throw new GitHubApiError(`Invalid GitHub username: ${username}`);
  }

  const baseUrl = (options.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const maxRetries = options.maxRetries ?? 2;
  const now = options.now ?? new Date();
  const nowMs = now.getTime();
  const log = options.logger ?? (() => {});

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'merge-cafe/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  async function requestJson(url: string, init?: RequestInit): Promise<unknown> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const res = await fetchFn(url, {
          ...init,
          headers: { ...headers, ...(init?.headers ?? {}) },
          signal: AbortSignal.timeout(timeoutMs),
        });

        const remaining = res.headers.get('x-ratelimit-remaining');
        const retryAfterRaw = res.headers.get('retry-after');
        const retryAfterSec = retryAfterRaw ? Number.parseInt(retryAfterRaw, 10) : NaN;

        if (res.status === 403 && remaining === '0') {
          throw new GitHubApiError('GitHub API rate limit reached', 403, true);
        }
        if (res.status === 429) {
          if (attempt < maxRetries && Number.isFinite(retryAfterSec) && retryAfterSec <= 2) {
            await new Promise((r) => setTimeout(r, Math.max(200, retryAfterSec * 1000)));
            continue;
          }
          throw new GitHubApiError('GitHub API secondary rate limit hit', 429, true);
        }
        if (res.status >= 500 && attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
          continue;
        }
        if (!res.ok) {
          throw new GitHubApiError(`GitHub API request failed (${res.status})`, res.status);
        }
        return await res.json();
      } catch (err) {
        lastError = err;
        if (
          err instanceof GitHubApiError &&
          (err.rateLimited || (err.status && err.status < 500))
        ) {
          throw err;
        }
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
        }
      }
    }
    const rawMsg = lastError instanceof Error ? lastError.message : 'Unknown network error';
    throw new GitHubApiError(redactToken(rawMsg, options.token));
  }

  const completeness = {
    graphqlCalendar: false,
    restEvents: false,
    repos: false,
    collaborators: false,
    releases: false,
  };

  // 1. Profile (required baseline + stable ownership check)
  const userRaw = await requestJson(`${baseUrl}/users/${encodeURIComponent(username)}`);
  const user = GitHubUserSchema.parse(userRaw);

  assertStateOwnership(options.previousState ?? null, user.login, user.id);

  // 2. Public repos (capped to 100 recently pushed non-private repos)
  let repos: z.infer<typeof GitHubRepoSchema>[] = [];
  try {
    const reposRaw = await requestJson(
      `${baseUrl}/users/${encodeURIComponent(username)}/repos?type=owner&sort=pushed&per_page=100`
    );
    const parsedRepos = z.array(GitHubRepoSchema).safeParse(reposRaw);
    if (parsedRepos.success) {
      repos = parsedRepos.data.filter((r) => !r.private);
      completeness.repos = true;
    }
  } catch (err) {
    log(`Repos fetch degraded: ${redactToken(String(err), options.token)}`);
  }

  const totalStars = repos.reduce((sum, r) => sum + r.stargazers_count, 0);
  const langCounts = new Map<string, number>();
  for (const repo of repos) {
    if (repo.language && !repo.fork) {
      langCounts.set(repo.language, (langCounts.get(repo.language) ?? 0) + 1);
    }
  }
  const topLanguages = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([lang]) => lang);

  // 3. Public events with strict recency windows, verified authorship, opaque IDs & real org IDs
  let recentCommits = 0;
  let recentPullRequests = 0;
  let mergedPullRequests = 0;
  let authoredMergedPullRequests = 0;
  let pullRequestReviews = 0;
  let issuesOpened = 0;
  let issuesClosed = 0;
  let externalPushes = 0;
  let externalReviews = 0;
  let authoredExternalPullRequests = 0;
  let mostRecentWorkMs = 0;
  let mostRecentWorkIso: string | undefined;

  const workEventTimesMs: number[] = [];
  const verifiedOrgIds = new Set<number>();
  const rawInteractions: RawCollaboratorInteraction[] = [];
  const dailyBuckets = new Map<string, number>();

  const withinHours = (ts: number, hours: number) =>
    !Number.isNaN(ts) && ts <= nowMs + 60_000 && (nowMs - ts) / (1000 * 60 * 60) <= hours;
  const withinDays = (ts: number, days: number) => withinHours(ts, days * 24);

  const lowerOwner = user.login.toLowerCase();

  try {
    const eventsRaw = await requestJson(
      `${baseUrl}/users/${encodeURIComponent(username)}/events/public?per_page=100`
    );
    const parsedEvents = z.array(GitHubEventSchema).safeParse(eventsRaw);
    if (parsedEvents.success) {
      completeness.restEvents = true;
      for (const ev of parsedEvents.data) {
        const ts = Date.parse(ev.created_at);
        const isWorkEvent = WORK_EVENT_TYPES.has(ev.type);

        if (isWorkEvent && !Number.isNaN(ts)) {
          workEventTimesMs.push(ts);
          if (ts > mostRecentWorkMs) {
            mostRecentWorkMs = ts;
            mostRecentWorkIso = ev.created_at;
          }
          if (withinDays(ts, ACTIVITY_WINDOWS.baselineDays)) {
            const dayKey = ev.created_at.slice(0, 10);
            dailyBuckets.set(dayKey, (dailyBuckets.get(dayKey) ?? 0) + 1);
          }
        }

        const repoFullName = ev.repo?.name ?? '';
        const [repoOwner = ''] = repoFullName.split('/');
        const isExternal = Boolean(repoOwner) && repoOwner.toLowerCase() !== lowerOwner;
        const payload = ev.payload ?? {};

        if (isWorkEvent && isExternal && ev.org?.id) {
          verifiedOrgIds.add(ev.org.id);
        }

        if (ev.type === 'PushEvent') {
          const commits = Array.isArray(payload.commits) ? payload.commits.length : 1;
          if (withinHours(ts, ACTIVITY_WINDOWS.commitsHours)) {
            recentCommits += commits;
          }
          if (isExternal) {
            externalPushes += 1;
          }
        } else if (ev.type === 'PullRequestEvent') {
          const action = String(payload.action ?? '');
          const pr = payload.pull_request as Record<string, unknown> | undefined;
          // BUG 26: Support compact action === 'merged' event variant!
          const merged = Boolean(pr?.merged) || action === 'merged';
          const prNum = typeof pr?.number === 'number' ? `PR #${pr.number}` : undefined;
          const prAuthor = pr?.user as { login?: string; id?: number; type?: string } | undefined;

          // BUG 20: STRICT verified authorship (never assume owner authored when prAuthor is missing!)
          const isAuthoredByOwner =
            (typeof prAuthor?.id === 'number' && prAuthor.id === user.id) ||
            (typeof prAuthor?.login === 'string' && prAuthor.login.toLowerCase() === lowerOwner);

          if (isExternal && isAuthoredByOwner && (action === 'opened' || merged)) {
            authoredExternalPullRequests += 1;
          }
          if (withinHours(ts, ACTIVITY_WINDOWS.commitsHours)) {
            recentPullRequests += 1;
          }
          if (merged && withinHours(ts, ACTIVITY_WINDOWS.mergesHours)) {
            mergedPullRequests += 1;
          }
          if (merged && isAuthoredByOwner) {
            authoredMergedPullRequests += 1;
          }

          if (withinDays(ts, ACTIVITY_WINDOWS.collaboratorsDays)) {
            const mergedBy = pr?.merged_by as
              { login?: string; id?: number; type?: string } | undefined;
            if (
              merged &&
              mergedBy?.login &&
              mergedBy.login.toLowerCase() !== lowerOwner &&
              !isBotAccount(mergedBy.login, mergedBy.type)
            ) {
              // BUG 22: Opaque interaction IDs with NO embedded username!
              const idKey = ev.id
                ? `ev:${ev.id}:merge`
                : buildOpaqueInteractionId(
                    `pr:${repoFullName}#${pr?.number ?? 0}:merge:${mergedBy.login.toLowerCase()}`
                  );
              rawInteractions.push({
                username: mergedBy.login,
                id: mergedBy.id,
                accountType: mergedBy.type,
                interactionType: 'merge',
                occurredAt: ev.created_at,
                referenceLabel: prNum,
                interactionId: idKey,
              });
            }
            if (
              !isExternal &&
              prAuthor?.login &&
              prAuthor.login.toLowerCase() !== lowerOwner &&
              !isBotAccount(prAuthor.login, prAuthor.type)
            ) {
              const idKey = ev.id
                ? `ev:${ev.id}:pr`
                : buildOpaqueInteractionId(
                    `pr:${repoFullName}#${pr?.number ?? 0}:pr:${prAuthor.login.toLowerCase()}`
                  );
              rawInteractions.push({
                username: prAuthor.login,
                id: prAuthor.id,
                accountType: prAuthor.type,
                interactionType: merged ? 'merge' : 'collab',
                occurredAt: ev.created_at,
                referenceLabel: prNum,
                interactionId: idKey,
              });
            }
          }
        } else if (ev.type === 'PullRequestReviewEvent') {
          if (isExternal) {
            externalReviews += 1;
          }
          if (withinDays(ts, ACTIVITY_WINDOWS.collaboratorsDays)) {
            pullRequestReviews += 1;
            const pr = payload.pull_request as Record<string, unknown> | undefined;
            const prAuthor = pr?.user as { login?: string; id?: number; type?: string } | undefined;
            const review = payload.review as Record<string, unknown> | undefined;
            const reviewer = review?.user as
              { login?: string; id?: number; type?: string } | undefined;
            const prNum = typeof pr?.number === 'number' ? `PR #${pr.number}` : undefined;
            if (
              prAuthor?.login &&
              prAuthor.login.toLowerCase() !== lowerOwner &&
              !isBotAccount(prAuthor.login, prAuthor.type)
            ) {
              const idKey = ev.id
                ? `ev:${ev.id}:prauthor`
                : buildOpaqueInteractionId(
                    `rev:${repoFullName}#${pr?.number ?? 0}:a:${prAuthor.login.toLowerCase()}:${ev.created_at.slice(0, 10)}`
                  );
              rawInteractions.push({
                username: prAuthor.login,
                id: prAuthor.id,
                accountType: prAuthor.type,
                interactionType: 'review',
                occurredAt: ev.created_at,
                referenceLabel: prNum,
                interactionId: idKey,
              });
            }
            if (
              reviewer?.login &&
              reviewer.login.toLowerCase() !== lowerOwner &&
              !isBotAccount(reviewer.login, reviewer.type)
            ) {
              const idKey = ev.id
                ? `ev:${ev.id}:reviewer`
                : buildOpaqueInteractionId(
                    `rev:${repoFullName}#${pr?.number ?? 0}:r:${reviewer.login.toLowerCase()}:${ev.created_at.slice(0, 10)}`
                  );
              rawInteractions.push({
                username: reviewer.login,
                id: reviewer.id,
                accountType: reviewer.type,
                interactionType: 'review',
                occurredAt: ev.created_at,
                referenceLabel: prNum,
                interactionId: idKey,
              });
            }
          }
        } else if (ev.type === 'IssuesEvent') {
          const action = String(payload.action ?? '');
          if (withinHours(ts, ACTIVITY_WINDOWS.commitsHours)) {
            if (action === 'opened') issuesOpened += 1;
            if (action === 'closed') issuesClosed += 1;
          }
        }
      }
    }
  } catch (err) {
    log(`Events fetch degraded: ${redactToken(String(err), options.token)}`);
  }

  // 4. Optional GraphQL contributionsCollection with strict validation (BUG 25)
  let graphqlDailyCounts: number[] = [];
  if (options.token) {
    try {
      const gqlBody = {
        query: `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{contributionCount}}}}}}`,
        variables: { login: username },
      };
      const gqlRaw = await requestJson(`${baseUrl}/graphql`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gqlBody),
      });
      const parsedGql = GraphQLCalendarSchema.safeParse(gqlRaw);
      if (parsedGql.success && (!parsedGql.data.errors || parsedGql.data.errors.length === 0)) {
        const counts = parsedGql.data.data.user.contributionsCollection.contributionCalendar.weeks
          .flatMap((w) => w.contributionDays.map((d) => d.contributionCount))
          .slice(-ACTIVITY_WINDOWS.baselineDays);
        if (counts.length > 0) {
          graphqlDailyCounts = counts;
          completeness.graphqlCalendar = true;
        }
      } else {
        log('GraphQL calendar returned errors or malformed data; ignoring.');
      }
    } catch (err) {
      log(
        `GraphQL calendar unavailable (falling back to REST): ${redactToken(String(err), options.token)}`
      );
    }
  }

  // 5. Inspect top 3 owned non-fork repos for historical contributor count & releases
  const inspectRepos = repos.filter((r) => !r.fork).slice(0, 3);
  let contributorCount = 0;
  let totalReleases = 0;
  let recentReleases = 0;

  for (const repo of inspectRepos) {
    try {
      const contribRaw = await requestJson(
        `${baseUrl}/repos/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}/contributors?per_page=15`
      );
      const parsedContrib = z.array(GitHubContributorSchema).safeParse(contribRaw);
      if (parsedContrib.success) {
        completeness.collaborators = true;
        for (const c of parsedContrib.data) {
          if (c.login.toLowerCase() === lowerOwner) continue;
          if (isBotAccount(c.login, c.type)) continue;
          contributorCount += 1;
        }
      }
    } catch {
      // Gracefully ignore single-repo contributor failure
    }

    try {
      const relRaw = await requestJson(
        `${baseUrl}/repos/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}/releases?per_page=5`
      );
      const parsedRel = z.array(GitHubReleaseSchema).safeParse(relRaw);
      if (parsedRel.success) {
        completeness.releases = true;
        const published = parsedRel.data.filter((r) => !r.draft && !r.prerelease);
        totalReleases += published.length;
        for (const rel of published) {
          const rMs = rel.published_at ? Date.parse(rel.published_at) : NaN;
          if (withinHours(rMs, ACTIVITY_WINDOWS.releasesHours)) {
            recentReleases += 1;
          }
        }
      }
    } catch {
      // Gracefully ignore single-repo release failure
    }
  }

  // 6. Select collaborators for classification BEFORE applying visual display limits
  const allEligibleCollaborators = selectCollaborators(rawInteractions, {
    ownerUsername: user.login,
    excluded: options.excludedCollaborators,
    maxCount: 12,
    now,
  });

  // 7. BUG 21: Deduplicate baseline datasets BY CALENDAR DATE before computing personal baseline!
  const todayKey = now.toISOString().slice(0, 10);
  const persistedByDate = options.previousState?.metrics.dailyBaselineByDate ?? {};
  const mergedByDate = new Map<string, number>();
  for (const [d, v] of Object.entries(persistedByDate)) {
    mergedByDate.set(d, v);
  }
  for (const [d, v] of dailyBuckets.entries()) {
    mergedByDate.set(d, Math.max(mergedByDate.get(d) ?? 0, v));
  }
  const sortedMergedDates = [...mergedByDate.keys()].sort().slice(-ACTIVITY_WINDOWS.baselineDays);
  const dedupRestValues = sortedMergedDates.map((d) => mergedByDate.get(d)!);
  const legacyBaselineValues = options.previousState?.metrics.dailyBaselineHistory ?? [];

  const mergedBaselineValues =
    graphqlDailyCounts.length > 0
      ? graphqlDailyCounts
      : dedupRestValues.length > 0
        ? dedupRestValues
        : legacyBaselineValues;
  const dailyAverageBaseline = calculatePersonalBaseline(mergedBaselineValues, 2);

  const todayActivityScore =
    graphqlDailyCounts.length > 0
      ? (graphqlDailyCounts[graphqlDailyCounts.length - 1] ?? 0)
      : (dailyBuckets.get(todayKey) ?? 0);

  const daysSinceLastActivity =
    mostRecentWorkMs > 0 ? Math.max(0, (nowMs - mostRecentWorkMs) / (1000 * 60 * 60 * 24)) : 14;

  // BUG 24: Check gap between consecutive real work events (including intermediate events in feed!)
  const previousLastMs = options.previousState?.lastActivityAt
    ? Date.parse(options.previousState.lastActivityAt)
    : NaN;
  if (!Number.isNaN(previousLastMs)) {
    workEventTimesMs.push(previousLastMs);
  }
  const sortedWorkTimes = [...new Set(workEventTimesMs)].sort((a, b) => a - b);
  let gapBeforeLatestDays = 0;
  if (sortedWorkTimes.length >= 2) {
    const latestIdx = sortedWorkTimes.lastIndexOf(mostRecentWorkMs);
    if (latestIdx > 0) {
      gapBeforeLatestDays =
        (sortedWorkTimes[latestIdx]! - sortedWorkTimes[latestIdx - 1]!) / (1000 * 60 * 60 * 24);
    }
  }
  const isReturning =
    mostRecentWorkMs > 0 &&
    withinHours(mostRecentWorkMs, ACTIVITY_WINDOWS.commitsHours) &&
    gapBeforeLatestDays >= 7 &&
    !Number.isNaN(previousLastMs) &&
    mostRecentWorkMs > previousLastMs;

  const hasRecentCollaboration = allEligibleCollaborators.some((c) => {
    const ms = c.lastInteractionAt ? Date.parse(c.lastInteractionAt) : NaN;
    return withinDays(ms, ACTIVITY_WINDOWS.collaboratorsDays);
  });

  const activityState = classifyActivityState({
    recentCommits,
    recentPullRequests,
    mergedPullRequests,
    pullRequestReviews,
    recentReleases,
    daysSinceLastActivity,
    dailyAverageBaseline,
    todayActivityScore,
    isReturning,
    collaborators: allEligibleCollaborators,
    hasRecentCollaboration,
  });

  // BUG 23: Ignore unverified legacy collaborator counts when unlocking frequent_collaborator
  const legacyUpgrade = isLegacyUnverifiedState(options.previousState ?? null);
  const seenIds = new Set<string>(
    legacyUpgrade ? [] : (options.previousState?.seenInteractionIds ?? [])
  );
  const excludedSet = new Set(
    (options.excludedCollaborators ?? []).map((u) => u.toLowerCase().trim()).filter(Boolean)
  );
  const freqCounts: Record<string, number> = {};
  if (!legacyUpgrade) {
    for (const [k, v] of Object.entries(options.previousState?.frequentCollaborators ?? {})) {
      if (!excludedSet.has(k.toLowerCase())) freqCounts[k] = v;
    }
  }
  for (const c of allEligibleCollaborators) {
    const k = c.username.toLowerCase();
    for (const id of c.interactionIds ?? []) {
      if (!seenIds.has(id)) {
        seenIds.add(id);
        freqCounts[k] = (freqCounts[k] ?? 0) + 1;
      }
    }
  }

  const isAnniversary = isSameMonthDay(user.created_at, now);
  const externalContributions = authoredExternalPullRequests + externalPushes + externalReviews;

  const achievements = evaluateAchievements(
    {
      totalStars,
      mergedPullRequests,
      authoredMergedPullRequests,
      externalContributions,
      authoredExternalPullRequests,
      totalReleases,
      contributorCount,
      organizationsContributed: verifiedOrgIds.size,
      isAnniversary,
      frequentCollaboratorCounts: freqCounts,
    },
    options.previousState,
    now.toISOString()
  );

  const visibleLimit = Math.max(0, Math.min(12, options.maxVisitors ?? 3));

  return {
    username: user.login,
    userId: user.id,
    accountCreatedAt: user.created_at,
    source: 'github',
    fetchedAt: now.toISOString(),
    publicRepos: user.public_repos,
    totalStars,
    recentCommits,
    recentPullRequests,
    mergedPullRequests,
    authoredMergedPullRequests,
    pullRequestReviews,
    issuesOpened,
    issuesClosed,
    recentReleases,
    totalReleases,
    externalContributions,
    authoredExternalPullRequests,
    externalPushes,
    externalReviews,
    contributorCount,
    organizationsContributed: verifiedOrgIds.size,
    daysSinceLastActivity: Number(daysSinceLastActivity.toFixed(1)),
    lastWorkEventAt: mostRecentWorkIso,
    dailyAverageBaseline,
    todayActivityScore,
    topLanguages,
    activityState,
    isAnniversary,
    collaborators: allEligibleCollaborators.slice(0, visibleLimit),
    allCollaborators: allEligibleCollaborators,
    achievements,
    dataCompleteness: completeness,
  };
}
