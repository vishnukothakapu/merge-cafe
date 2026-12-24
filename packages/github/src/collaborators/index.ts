import type { Collaborator } from '@merge-cafe/core';

const KNOWN_BOT_EXACT = new Set([
  'github-actions',
  'dependabot',
  'dependabot-preview',
  'renovate',
  'renovate-bot',
  'codecov',
  'codecov-commenter',
  'netlify',
  'vercel',
  'snyk-bot',
  'mergify',
  'allcontributors',
  'imgbot',
  'pre-commit-ci',
  'greenkeeper',
  'stale',
  'ghost',
  'copilot',
  'copilot-swe-agent',
  'claude',
  'cursor',
]);

export function isBotAccount(username: string, accountType?: string): boolean {
  const lower = username.toLowerCase().trim();
  if (!lower) return true;
  if (accountType) {
    const t = accountType.toLowerCase();
    if (t === 'bot' || t === 'organization') return true;
  }
  if (lower.endsWith('[bot]') || lower.endsWith('-bot') || lower.endsWith('_bot')) return true;
  if (KNOWN_BOT_EXACT.has(lower)) return true;
  return false;
}

export interface RawCollaboratorInteraction {
  username: string;
  id?: number;
  accountType?: string;
  interactionType: Collaborator['interactionType'];
  occurredAt?: string;
  referenceLabel?: string;
  interactionId?: string;
}

const INTERACTION_WEIGHT: Record<Collaborator['interactionType'], number> = {
  merge: 5,
  review: 4,
  commit: 3,
  collab: 2.5,
  issue: 1.5,
};

export function selectCollaborators(
  interactions: readonly RawCollaboratorInteraction[],
  options: {
    ownerUsername: string;
    excluded?: readonly string[];
    maxCount?: number;
    now?: Date;
  }
): Collaborator[] {
  const ownerLower = options.ownerUsername.toLowerCase();
  const excludedSet = new Set([
    ownerLower,
    ...(options.excluded ?? []).map((e) => e.toLowerCase().trim()),
  ]);
  const nowMs = (options.now ?? new Date()).getTime();
  const maxCount = Math.max(0, Math.min(12, options.maxCount ?? 3));

  const aggregated = new Map<
    string,
    {
      username: string;
      id?: number;
      interactionType: Collaborator['interactionType'];
      lastMs: number;
      lastIso?: string;
      count: number;
      score: number;
      referenceLabel?: string;
      interactionIds: Set<string>;
    }
  >();

  for (const item of interactions) {
    const cleanName = item.username.trim();
    const lower = cleanName.toLowerCase();
    if (!/^[a-zA-Z0-9-]+$/.test(cleanName)) continue;
    if (excludedSet.has(lower)) continue;
    if (isBotAccount(cleanName, item.accountType)) continue;

    const occurredMs = item.occurredAt ? Date.parse(item.occurredAt) : nowMs;
    const validMs = Number.isNaN(occurredMs) ? nowMs : occurredMs;
    const ageDays = Math.max(0, (nowMs - validMs) / (1000 * 60 * 60 * 24));
    const recencyFactor = 1 / (1 + ageDays / 14);
    const weight = INTERACTION_WEIGHT[item.interactionType] * recencyFactor;

    const existing = aggregated.get(lower);
    if (!existing) {
      const ids = new Set<string>();
      if (item.interactionId) ids.add(item.interactionId.slice(0, 80));
      aggregated.set(lower, {
        username: cleanName,
        id: item.id,
        interactionType: item.interactionType,
        lastMs: validMs,
        lastIso: item.occurredAt,
        count: 1,
        score: weight,
        referenceLabel: item.referenceLabel,
        interactionIds: ids,
      });
    } else {
      if (item.interactionId) existing.interactionIds.add(item.interactionId.slice(0, 80));
      existing.count += 1;
      existing.score += weight * 0.65;
      if (item.id && !existing.id) existing.id = item.id;
      if (validMs >= existing.lastMs) {
        existing.lastMs = validMs;
        existing.lastIso = item.occurredAt;
        existing.interactionType = item.interactionType;
        if (item.referenceLabel) existing.referenceLabel = item.referenceLabel;
      }
    }
  }

  return [...aggregated.values()]
    .sort(
      (a, b) => b.score - a.score || b.lastMs - a.lastMs || a.username.localeCompare(b.username)
    )
    .slice(0, maxCount)
    .map((entry) => ({
      username: entry.username,
      id: entry.id,
      interactionType: entry.interactionType,
      lastInteractionAt: entry.lastIso,
      interactionCount: entry.count,
      significance: Number(entry.score.toFixed(2)),
      referenceLabel: entry.referenceLabel?.slice(0, 16),
      interactionIds:
        entry.interactionIds.size > 0 ? [...entry.interactionIds].slice(-25) : undefined,
    }));
}
