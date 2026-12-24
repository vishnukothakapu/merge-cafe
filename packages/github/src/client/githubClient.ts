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

const GitHubUserSchema = z.object({
  login: z.string(),
  id: z.number().int().positive(),
  created_at: z.string(),
  public_repos: z.number().int().nonnegative().default(0),
});

const GitHubRepoSchema = z.object({
  name: z.string(),
  full_name: z.string(),
  fork: z.boolean().default(false),
  stargazers_count: z.number().int().nonnegative().default(0),
  language: z.string().nullable().optional(),
  owner: z.object({ login: z.string() }),
  pushed_at: z.string().nullable().optional(),
  private: z.boolean().optional(),
});

const GitHubEventSchema = z.object({
  type: z.string(),
  created_at: z.string(),
  actor: z.object({ login: z.string(), id: z.number().optional() }).optional(),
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
        if (res.status === 403 && remaining === '0') {
          throw new GitHubApiError('GitHub API rate limit reached', 403, true);
        }
        if (res.status === 429) {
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

  // 1. Profile (required baseline)
  const userRaw = await requestJson(`${baseUrl}/users/${encodeURIComponent(username)}`);
  const user = GitHubUserSchema.parse(userRaw);

  // 2. Public repos (capped pagination: up to 100 recently pushed non-private repos)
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

  // 3. Public events with strict recency windows & real human collaborator extraction
  let recentCommits = 0;
  let recentPullRequests = 0;
  let mergedPullRequests = 0;
  let pullRequestReviews = 0;
  let issuesOpened = 0;
  let issuesClosed = 0;
  let externalContributions = 0;
  let mostRecentEventMs = 0;
  const nowMs = now.getTime();
  const orgSet = new Set<string>();
  const rawInteractions: RawCollaboratorInteraction[] = [];
  const dailyBuckets = new Map<string, number>();

  const withinHours = (ts: number, hours: number) =>
    !Number.isNaN(ts) && ts <= nowMs + 60_000 && (nowMs - ts) / (1000 * 60 * 60) <= hours;
  const withinDays = (ts: number, days: number) => withinHours(ts, days * 24);

  try {
    const eventsRaw = await requestJson(
      `${baseUrl}/users/${encodeURIComponent(username)}/events/public?per_page=100`
    );
    const parsedEvents = z.array(GitHubEventSchema).safeParse(eventsRaw);
    if (parsedEvents.success) {
      completeness.restEvents = true;
      for (const ev of parsedEvents.data) {
        const ts = Date.parse(ev.created_at);
        if (!Number.isNaN(ts)) {
          if (ts > mostRecentEventMs) mostRecentEventMs = ts;
          if (withinDays(ts, ACTIVITY_WINDOWS.baselineDays)) {
            const dayKey = ev.created_at.slice(0, 10);
            dailyBuckets.set(dayKey, (dailyBuckets.get(dayKey) ?? 0) + 1);
          }
        }

        const repoFullName = ev.repo?.name ?? '';
        const [repoOwner = ''] = repoFullName.split('/');
        const isExternal = Boolean(repoOwner) && repoOwner.toLowerCase() !== username.toLowerCase();
        const payload = ev.payload ?? {};

        if (ev.type === 'PushEvent') {
          const commits = Array.isArray(payload.commits) ? payload.commits.length : 1;
          if (withinHours(ts, ACTIVITY_WINDOWS.commitsHours)) {
            recentCommits += commits;
          }
          if (isExternal) {
            externalContributions += 1;
            orgSet.add(repoOwner.toLowerCase());
          }
        } else if (ev.type === 'PullRequestEvent') {
          const action = String(payload.action ?? '');
          const pr = payload.pull_request as Record<string, unknown> | undefined;
          const merged = Boolean(pr?.merged);
          const prNum = typeof pr?.number === 'number' ? `PR #${pr.number}` : undefined;

          if (isExternal && (action === 'opened' || merged)) {
            externalContributions += 1;
            orgSet.add(repoOwner.toLowerCase());
          }
          if (withinHours(ts, ACTIVITY_WINDOWS.commitsHours)) {
            recentPullRequests += 1;
          }
          if (merged && withinHours(ts, ACTIVITY_WINDOWS.mergesHours)) {
            mergedPullRequests += 1;
          }

          // Derive visitors ONLY from actual human users (never repo owners / orgs like kubernetes!)
          if (withinDays(ts, ACTIVITY_WINDOWS.collaboratorsDays)) {
            const mergedBy = pr?.merged_by as
              { login?: string; id?: number; type?: string } | undefined;
            if (merged && mergedBy?.login && !isBotAccount(mergedBy.login, mergedBy.type)) {
              rawInteractions.push({
                username: mergedBy.login,
                id: mergedBy.id,
                accountType: mergedBy.type,
                interactionType: 'merge',
                occurredAt: ev.created_at,
                referenceLabel: prNum,
              });
            }
            const prAuthor = pr?.user as { login?: string; id?: number; type?: string } | undefined;
            if (
              !isExternal &&
              prAuthor?.login &&
              prAuthor.login.toLowerCase() !== username.toLowerCase() &&
              !isBotAccount(prAuthor.login, prAuthor.type)
            ) {
              rawInteractions.push({
                username: prAuthor.login,
                id: prAuthor.id,
                accountType: prAuthor.type,
                interactionType: merged ? 'merge' : 'collab',
                occurredAt: ev.created_at,
                referenceLabel: prNum,
              });
            }
          }
        } else if (ev.type === 'PullRequestReviewEvent') {
          if (isExternal) {
            externalContributions += 1;
            orgSet.add(repoOwner.toLowerCase());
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
              prAuthor.login.toLowerCase() !== username.toLowerCase() &&
              !isBotAccount(prAuthor.login, prAuthor.type)
            ) {
              rawInteractions.push({
                username: prAuthor.login,
                id: prAuthor.id,
                accountType: prAuthor.type,
                interactionType: 'review',
                occurredAt: ev.created_at,
                referenceLabel: prNum,
              });
            }
            if (
              reviewer?.login &&
              reviewer.login.toLowerCase() !== username.toLowerCase() &&
              !isBotAccount(reviewer.login, reviewer.type)
            ) {
              rawInteractions.push({
                username: reviewer.login,
                id: reviewer.id,
                accountType: reviewer.type,
                interactionType: 'review',
                occurredAt: ev.created_at,
                referenceLabel: prNum,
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
        // Intentionally ignore WatchEvent (stars), ForkEvent, etc. for achievements and collaborators
      }
    }
  } catch (err) {
    log(`Events fetch degraded: ${redactToken(String(err), options.token)}`);
  }

  // 4. Optional GraphQL contributionsCollection (enhances calendar precision when token allows)
  let graphqlDailyCounts: number[] = [];
  if (options.token) {
    try {
      const gqlBody = {
        query: `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{contributionCount}}}}}}`,
        variables: { login: username },
      };
      const gqlRaw = (await requestJson(`${baseUrl}/graphql`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gqlBody),
      })) as {
        data?: {
          user?: {
            contributionsCollection?: {
              contributionCalendar?: {
                weeks?: { contributionDays?: { contributionCount?: number }[] }[];
              };
            };
          };
        };
      };
      const weeks = gqlRaw.data?.user?.contributionsCollection?.contributionCalendar?.weeks ?? [];
      graphqlDailyCounts = weeks.flatMap((w) =>
        (w.contributionDays ?? []).map((d) => d.contributionCount ?? 0)
      );
      if (graphqlDailyCounts.length > 0) {
        completeness.graphqlCalendar = true;
      }
    } catch (err) {
      log(
        `GraphQL calendar unavailable (falling back to REST): ${redactToken(String(err), options.token)}`
      );
    }
  }

  // 5. Inspect top 3 owned non-fork repos for real contributors & releases (capped for rate limits)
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
          if (c.login.toLowerCase() === username.toLowerCase()) continue;
          if (isBotAccount(c.login, c.type)) continue;
          contributorCount += 1;
          // Only invite repo contributors as active visitors if repo had activity within 7 days!
          const pushedMs = repo.pushed_at ? Date.parse(repo.pushed_at) : NaN;
          if (withinDays(pushedMs, ACTIVITY_WINDOWS.collaboratorsDays)) {
            rawInteractions.push({
              username: c.login,
              id: c.id,
              accountType: c.type,
              interactionType: 'commit',
              occurredAt: repo.pushed_at ?? undefined,
            });
          }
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

  // 6. Select top deterministic visitors
  const collaborators = selectCollaborators(rawInteractions, {
    ownerUsername: username,
    excluded: options.excludedCollaborators,
    maxCount: options.maxVisitors ?? 3,
    now,
  });

  // 7. Compute personal baseline & compassionate relative activity state
  const todayKey = now.toISOString().slice(0, 10);
  const dailyCounts =
    graphqlDailyCounts.length > 0 ? graphqlDailyCounts : [...dailyBuckets.values()];
  const dailyAverageBaseline = calculatePersonalBaseline(
    dailyCounts,
    options.previousState?.metrics.dailyBaselineHistory.length
      ? calculatePersonalBaseline(options.previousState.metrics.dailyBaselineHistory)
      : 2
  );

  const todayActivityScore =
    graphqlDailyCounts.length > 0
      ? (graphqlDailyCounts[graphqlDailyCounts.length - 1] ?? 0)
      : (dailyBuckets.get(todayKey) ?? 0);

  const daysSinceLastActivity =
    mostRecentEventMs > 0
      ? Math.max(0, (now.getTime() - mostRecentEventMs) / (1000 * 60 * 60 * 24))
      : 14;

  const previousLastMs = options.previousState?.lastActivityAt
    ? Date.parse(options.previousState.lastActivityAt)
    : undefined;
  const previousDaysSinceActivity =
    previousLastMs && !Number.isNaN(previousLastMs)
      ? Math.max(0, (now.getTime() - previousLastMs) / (1000 * 60 * 60 * 24))
      : undefined;

  const hasRecentCollaboration = collaborators.some((c) => {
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
    previousDaysSinceActivity,
    collaborators,
    hasRecentCollaboration,
  });

  const isAnniversary = isSameMonthDay(user.created_at, now);
  const currentDay = now.toISOString().slice(0, 10);
  const prevDay = options.previousState?.lastUpdated?.slice(0, 10);
  const freqCounts: Record<string, number> = {
    ...(options.previousState?.frequentCollaborators ?? {}),
  };
  if (!prevDay || prevDay !== currentDay) {
    for (const c of collaborators) {
      const k = c.username.toLowerCase();
      freqCounts[k] = (freqCounts[k] ?? 0) + 1;
    }
  }

  const achievements = evaluateAchievements(
    {
      totalStars,
      mergedPullRequests,
      externalContributions,
      totalReleases,
      contributorCount,
      organizationsContributed: orgSet.size,
      isAnniversary,
      frequentCollaboratorCounts: freqCounts,
    },
    options.previousState,
    now.toISOString()
  );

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
    pullRequestReviews,
    issuesOpened,
    issuesClosed,
    recentReleases,
    totalReleases,
    externalContributions,
    contributorCount,
    organizationsContributed: orgSet.size,
    daysSinceLastActivity: Number(daysSinceLastActivity.toFixed(1)),
    dailyAverageBaseline,
    todayActivityScore,
    topLanguages,
    activityState,
    isAnniversary,
    collaborators,
    achievements,
    dataCompleteness: completeness,
  };
}
