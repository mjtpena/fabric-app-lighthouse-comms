import type {
  Audience,
  Incident,
  IncidentRole,
  IncidentSeverity,
  IncidentStatus,
  RoleClaim,
  Update,
} from '../model';
import {
  AUDIENCES,
  CADENCE_MIN,
  COPY_SIMILARITY_THRESHOLD,
  FATIGUE_H,
  FIRST_CUSTOMER_UPDATE_MIN,
  GRACE_MIN,
  POSTMORTEM_MAX_BUSINESS_DAYS,
  WEASEL_PHRASES,
} from './config';

export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;

export interface AudienceCadenceStatus {
  audience: Audience;
  cadenceMin: number;
  lastUpdateAt: string | null;
  dueAt: string;
  graceUntil: string;
  /** Positive = minutes remaining; negative = minutes overdue past dueAt. */
  minutesRemaining: number;
  /** True when now > dueAt + GRACE_MIN (for open incidents). */
  isOverdue: boolean;
  /** True when now > dueAt && now <= dueAt + GRACE_MIN. */
  inGrace: boolean;
  /** True when no customer update has been posted yet on sev1/sev2. */
  isFirstUpdateClock: boolean;
  updatesCount: number;
  dueCount: number;
  onTimeCount: number;
  lateCount: number;
  compliancePct: number;
}

export interface IncidentSummary {
  incident: Incident;
  ageMinutes: number;
  byAudience: Record<Audience, AudienceCadenceStatus>;
  overallCompliancePct: number;
  totalLate: number;
  activeClaims: RoleClaim[];
  fatiguedClaims: Array<{ claim: RoleClaim; hoursHeld: number }>;
  unfilledCoreRoles: IncidentRole[];
  missingPostmortem: boolean;
  lightCharacteristic: string;
}

/** Format nautical chart light characteristic for an incident & audience. */
export function formatLightCharacteristic(
  severity: IncidentSeverity,
  audience: Audience,
  isOverdue: boolean,
): string {
  const group = severity === 'sev1' ? 'Fl(1)' : severity === 'sev2' ? 'Fl(2)' : 'Fl(3)';
  const colour = isOverdue ? 'Dk' : 'W';
  const period = CADENCE_MIN[severity][audience];
  return `${group} ${colour} ${period}m`;
}

/**
 * Rule 1: Next update due time for an incident & audience.
 * - If no updates exist yet:
 *   - For sev1/sev2 customers: startedAt + 15 min
 *   - Otherwise: startedAt + cadence
 * - If updates exist:
 *   - min(lastUpdate.at + cadence, lastUpdate.nextBy) when nextBy is set and earlier.
 */
export function computeNextDueAt(
  incident: Pick<Incident, 'severity' | 'startedAt'>,
  audience: Audience,
  audienceUpdates: readonly Update[],
): { dueAtMs: number; isFirstUpdateClock: boolean } {
  const cadenceMs = CADENCE_MIN[incident.severity][audience] * MINUTE_MS;
  const startedMs = new Date(incident.startedAt).getTime();

  if (audienceUpdates.length === 0) {
    if (audience === 'customers' && (incident.severity === 'sev1' || incident.severity === 'sev2')) {
      return { dueAtMs: startedMs + FIRST_CUSTOMER_UPDATE_MIN * MINUTE_MS, isFirstUpdateClock: true };
    }
    return { dueAtMs: startedMs + cadenceMs, isFirstUpdateClock: false };
  }

  const sorted = [...audienceUpdates].sort(
    (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
  );
  const last = sorted[sorted.length - 1]!;
  const lastMs = new Date(last.at).getTime();
  let dueAtMs = lastMs + cadenceMs;

  if (last.nextBy) {
    const promisedMs = new Date(last.nextBy).getTime();
    if (!Number.isNaN(promisedMs) && promisedMs < dueAtMs) {
      dueAtMs = promisedMs;
    }
  }
  return { dueAtMs, isFirstUpdateClock: false };
}

export type TimelinessResult = 'on-time' | 'grace' | 'late';

/**
 * Rule 1: Classify whether an update posted at `actualMs` against `dueMs` is
 * on-time (<= dueMs), within grace (<= dueMs + graceMin), or late (> dueMs + graceMin).
 */
export function classifyTimeliness(
  dueMs: number,
  actualMs: number,
  graceMin = GRACE_MIN,
): TimelinessResult {
  const diffMs = actualMs - dueMs;
  if (diffMs <= 0) return 'on-time';
  if (diffMs <= graceMin * MINUTE_MS) return 'grace';
  return 'late';
}

/**
 * Rule 1 & Rule 5: Compute cadence status and compliance score for one audience on an incident.
 */
export function computeAudienceCadence(
  incident: Incident,
  audience: Audience,
  allUpdates: readonly Update[],
  nowMs: number,
): AudienceCadenceStatus {
  const cadenceMin = CADENCE_MIN[incident.severity][audience];
  const cadenceMs = cadenceMin * MINUTE_MS;
  const graceMs = GRACE_MIN * MINUTE_MS;
  const startedMs = new Date(incident.startedAt).getTime();

  const updates = allUpdates
    .filter((u) => u.incidentId === incident.id && u.audience === audience)
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  let onTimeCount = 0;
  let lateCount = 0;
  let dueCount = 0;

  // Evaluate each posted update against its preceding due time
  let expectedDueMs =
    audience === 'customers' && (incident.severity === 'sev1' || incident.severity === 'sev2')
      ? startedMs + FIRST_CUSTOMER_UPDATE_MIN * MINUTE_MS
      : startedMs + cadenceMs;

  for (const u of updates) {
    dueCount += 1;
    const atMs = new Date(u.at).getTime();
    const res = classifyTimeliness(expectedDueMs, atMs, GRACE_MIN);
    if (res === 'late') {
      lateCount += 1;
    } else {
      onTimeCount += 1;
    }
    let nextDue = atMs + cadenceMs;
    if (u.nextBy) {
      const promisedMs = new Date(u.nextBy).getTime();
      if (!Number.isNaN(promisedMs) && promisedMs < nextDue) {
        nextDue = promisedMs;
      }
    }
    expectedDueMs = nextDue;
  }

  const { dueAtMs, isFirstUpdateClock } = computeNextDueAt(incident, audience, updates);
  const graceUntilMs = dueAtMs + graceMs;

  const isResolved = incident.status === 'resolved';
  const refNowMs = isResolved && incident.resolvedAt ? new Date(incident.resolvedAt).getTime() : nowMs;
  const minutesRemaining = Math.round((dueAtMs - refNowMs) / MINUTE_MS);
  const inGrace = !isResolved && refNowMs > dueAtMs && refNowMs <= graceUntilMs;
  const isOverdue = !isResolved && refNowMs > graceUntilMs;

  // If an open incident is currently overdue, that missed slot counts as a due & late update
  if (isOverdue) {
    dueCount += 1;
    lateCount += 1;
  }

  const compliancePct = dueCount === 0 ? 100 : Math.round((onTimeCount / dueCount) * 100);
  const lastUpdateAt = updates.length > 0 ? updates[updates.length - 1]!.at : null;

  return {
    audience,
    cadenceMin,
    lastUpdateAt,
    dueAt: new Date(dueAtMs).toISOString(),
    graceUntil: new Date(graceUntilMs).toISOString(),
    minutesRemaining,
    isOverdue,
    inGrace,
    isFirstUpdateClock,
    updatesCount: updates.length,
    dueCount,
    onTimeCount,
    lateCount,
    compliancePct,
  };
}

/**
 * Rule 2: Role claim validation.
 * - Commander cannot hold comms or scribe on sev1/sev2.
 * - One person cannot hold two roles at once if at least two other roster members are available.
 */
export function validateRoleClaim(params: {
  incident: Pick<Incident, 'id' | 'severity' | 'status'>;
  personSub: string;
  role: IncidentRole;
  activeClaims: readonly RoleClaim[];
  rosterSubs: readonly string[];
}): { ok: true } | { ok: false; reason: string } {
  const { incident, personSub, role, activeClaims, rosterSubs } = params;
  if (incident.status === 'resolved') {
    return { ok: false, reason: 'Cannot claim a role on a resolved incident.' };
  }

  const incClaims = activeClaims.filter((c) => c.incidentId === incident.id && !c.releasedAt);
  const alreadyHoldingRole = incClaims.find((c) => c.role === role);
  if (alreadyHoldingRole) {
    if (alreadyHoldingRole.personSub === personSub) {
      return { ok: false, reason: `You already hold the ${role} role.` };
    }
    return {
      ok: false,
      reason: `${alreadyHoldingRole.personName} currently holds ${role}. Release or hand over first.`,
    };
  }

  const personRoles = incClaims.filter((c) => c.personSub === personSub).map((c) => c.role);

  if (incident.severity === 'sev1' || incident.severity === 'sev2') {
    if (personRoles.includes('commander') && (role === 'comms' || role === 'scribe')) {
      return {
        ok: false,
        reason: `Commander cannot also hold ${role} on a ${incident.severity.toUpperCase()} incident.`,
      };
    }
    if ((personRoles.includes('comms') || personRoles.includes('scribe')) && role === 'commander') {
      return {
        ok: false,
        reason: `Cannot claim commander while holding ${personRoles.join('/')} on a ${incident.severity.toUpperCase()} incident.`,
      };
    }
  }

  if (personRoles.length >= 1) {
    const busySubs = new Set(incClaims.map((c) => c.personSub));
    const availableOthers = rosterSubs.filter((s) => s !== personSub && !busySubs.has(s));
    if (availableOthers.length >= 2) {
      return {
        ok: false,
        reason: `Cannot hold two roles at once while ${availableOthers.length} other responders are available.`,
      };
    }
  }

  return { ok: true };
}

/** Rule 2: Compute hours a claim has been held and whether it exceeds FATIGUE_H. */
export function claimFatigueHours(claim: Pick<RoleClaim, 'takenAt' | 'releasedAt'>, nowMs: number): number {
  const start = new Date(claim.takenAt).getTime();
  const end = claim.releasedAt ? new Date(claim.releasedAt).getTime() : nowMs;
  return Math.max(0, (end - start) / HOUR_MS);
}

export function isClaimFatigued(claim: Pick<RoleClaim, 'takenAt' | 'releasedAt'>, nowMs: number): boolean {
  return !claim.releasedAt && claimFatigueHours(claim, nowMs) > FATIGUE_H;
}

/** Tokenize text into normalized words for similarity comparison. */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

/** Jaccard token similarity in [0, 1]. */
export function tokenSimilarity(a: string, b: string): number {
  const setA = new Set(tokenize(a));
  const setB = new Set(tokenize(b));
  if (setA.size === 0 && setB.size === 0) return 1;
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const w of setA) {
    if (setB.has(w)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export interface LintResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  missingParts: Array<'impact' | 'action' | 'next-update-time'>;
  weaselMatches: string[];
  similarityToPrev: number;
}

const IMPACT_RE =
  /\b(impact|affect|outage|degrad|error|fail|latency|slow|unavailable|timeout|checkout|login|api|payment|orders|service|restor|recover|resolv|clear|normal)\w*/i;
const ACTION_RE =
  /\b(investigat|mitigat|roll(?:ing)?\s*back|fail(?:ing)?\s*over|deploy|restart|patch|monitor|verif|isolat|rerout|drain|scal|fix|appli|complet|confirm)\w*/i;
const NEXT_TIME_RE =
  /\b(next\s+update|by\s+\d{1,2}:\d{2}|at\s+\d{1,2}:\d{2}|\d{1,2}:\d{2}\s*(?:utc|gmt)?|in\s+\d+\s*(?:min|minute|hour|hr)s?|within\s+\d+\s*(?:min|minute|hour|hr)s?)\b/i;

/**
 * Rule 3: Substance lint for incident updates.
 * - Customer updates must name impact, action, and next update time (unless status === 'resolved' or nextBy is set).
 * - Weasel phrases warn.
 * - Token similarity >= 0.9 to the previous update for that audience warns "copy of last update" after the second repeat.
 */
export function lintUpdate(params: {
  audience: Audience;
  status: IncidentStatus;
  summary: string;
  nextBy: string | null;
  previousAudienceUpdates: readonly Update[];
}): LintResult {
  const { audience, status, summary, nextBy, previousAudienceUpdates } = params;
  const errors: string[] = [];
  const warnings: string[] = [];
  const missingParts: Array<'impact' | 'action' | 'next-update-time'> = [];
  const trimmed = summary.trim();

  if (trimmed.length < 5) {
    errors.push('Summary must be at least 5 characters.');
  }

  if (audience === 'customers') {
    if (!IMPACT_RE.test(trimmed)) {
      missingParts.push('impact');
      errors.push('Missing impact: state which service or user flow is affected.');
    }
    if (!ACTION_RE.test(trimmed)) {
      missingParts.push('action');
      errors.push('Missing action: state what the team is doing right now.');
    }
    const hasNextTime = Boolean(nextBy) || NEXT_TIME_RE.test(trimmed) || status === 'resolved';
    if (!hasNextTime) {
      missingParts.push('next-update-time');
      errors.push('Missing next update time: set a promised next-by time or state it in the message.');
    }
  }

  const lower = trimmed.toLowerCase();
  const weaselMatches = WEASEL_PHRASES.filter((phrase) => lower.includes(phrase));
  for (const phrase of weaselMatches) {
    warnings.push(`Weasel phrase "${phrase}" — replace with specific scope or count.`);
  }

  const sortedPrev = [...previousAudienceUpdates].sort(
    (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
  );
  let similarityToPrev = 0;
  if (sortedPrev.length > 0) {
    const last = sortedPrev[sortedPrev.length - 1]!;
    similarityToPrev = tokenSimilarity(trimmed, last.summary);
    if (similarityToPrev >= COPY_SIMILARITY_THRESHOLD) {
      // Check if previous two were also near-identical (second repeat) or warn directly
      const prevRepeat =
        sortedPrev.length >= 2 &&
        tokenSimilarity(last.summary, sortedPrev[sortedPrev.length - 2]!.summary) >=
          COPY_SIMILARITY_THRESHOLD;
      if (prevRepeat) {
        warnings.push('Copy of last update: third near-identical message for this audience.');
      } else {
        warnings.push('Copy of last update: ≥ 90% token overlap with previous message.');
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    missingParts,
    weaselMatches,
    similarityToPrev,
  };
}

/** Add `days` business days (Mon–Fri) to a date. */
export function addBusinessDays(from: Date, days: number): Date {
  const d = new Date(from.getTime());
  let added = 0;
  while (added < days) {
    d.setUTCDate(d.getUTCDate() + 1);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) {
      added += 1;
    }
  }
  return d;
}

/** Count business days between `from` and `to` (positive if `to` > `from`). */
export function businessDaysBetween(from: Date, to: Date): number {
  const start = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  const end = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()));
  if (end.getTime() < start.getTime()) return -1;
  let count = 0;
  const cur = new Date(start.getTime());
  while (cur.getTime() < end.getTime()) {
    cur.setUTCDate(cur.getUTCDate() + 1);
    const dow = cur.getUTCDay();
    if (dow !== 0 && dow !== 6) count += 1;
  }
  return count;
}

/**
 * Rule 4: Validate incident close-out.
 * Needs a final customer update, a named postmortem owner, and postmortemDue within 5 business days.
 */
export function validateCloseOut(params: {
  hasFinalCustomerUpdate: boolean;
  postmortemOwner: string | null | undefined;
  postmortemDue: string | null | undefined;
  now: Date;
}): { ok: true } | { ok: false; reason: string } {
  const { hasFinalCustomerUpdate, postmortemOwner, postmortemDue, now } = params;
  if (!hasFinalCustomerUpdate) {
    return {
      ok: false,
      reason: 'Close-out requires a final customer-facing update with resolved status.',
    };
  }
  if (!postmortemOwner || postmortemOwner.trim().length < 2) {
    return {
      ok: false,
      reason: 'Close-out requires a named postmortem owner.',
    };
  }
  if (!postmortemDue) {
    return {
      ok: false,
      reason: 'Close-out requires a postmortem due date within 5 business days.',
    };
  }
  const dueDate = new Date(postmortemDue);
  if (Number.isNaN(dueDate.getTime())) {
    return { ok: false, reason: 'Postmortem due date is invalid.' };
  }
  const bDays = businessDaysBetween(now, dueDate);
  if (bDays < 0) {
    return { ok: false, reason: 'Postmortem due date cannot be in the past.' };
  }
  if (bDays > POSTMORTEM_MAX_BUSINESS_DAYS) {
    return {
      ok: false,
      reason: `Postmortem due date must be within ${POSTMORTEM_MAX_BUSINESS_DAYS} business days (currently ${bDays}).`,
    };
  }
  return { ok: true };
}

/** Build full summary for an incident for both the Lighthouse Chart and the Incident Table. */
export function summarizeIncident(
  incident: Incident,
  allUpdates: readonly Update[],
  allClaims: readonly RoleClaim[],
  nowMs: number,
  selectedAudience: Audience = 'customers',
): IncidentSummary {
  const byAudience = {
    customers: computeAudienceCadence(incident, 'customers', allUpdates, nowMs),
    executives: computeAudienceCadence(incident, 'executives', allUpdates, nowMs),
    internal: computeAudienceCadence(incident, 'internal', allUpdates, nowMs),
  };

  let totalDue = 0;
  let totalOnTime = 0;
  let totalLate = 0;
  for (const aud of AUDIENCES) {
    totalDue += byAudience[aud].dueCount;
    totalOnTime += byAudience[aud].onTimeCount;
    totalLate += byAudience[aud].lateCount;
  }
  const overallCompliancePct = totalDue === 0 ? 100 : Math.round((totalOnTime / totalDue) * 100);

  const activeClaims = allClaims.filter((c) => c.incidentId === incident.id && !c.releasedAt);
  const fatiguedClaims = activeClaims
    .map((claim) => ({ claim, hoursHeld: claimFatigueHours(claim, nowMs) }))
    .filter((x) => x.hoursHeld > FATIGUE_H);

  const coreRoles: IncidentRole[] =
    incident.severity === 'sev1'
      ? ['commander', 'comms', 'scribe', 'tech-lead']
      : ['commander', 'comms'];
  const heldSet = new Set(activeClaims.map((c) => c.role));
  const unfilledCoreRoles =
    incident.status === 'resolved' ? [] : coreRoles.filter((r) => !heldSet.has(r));

  const missingPostmortem =
    incident.status === 'resolved' && (!incident.postmortemOwner || !incident.postmortemDue);

  const ageEndMs =
    incident.status === 'resolved' && incident.resolvedAt
      ? new Date(incident.resolvedAt).getTime()
      : nowMs;
  const ageMinutes = Math.max(0, Math.round((ageEndMs - new Date(incident.startedAt).getTime()) / MINUTE_MS));

  const audStatus = byAudience[selectedAudience];
  const lightCharacteristic = formatLightCharacteristic(
    incident.severity,
    selectedAudience,
    audStatus.isOverdue,
  );

  return {
    incident,
    ageMinutes,
    byAudience,
    overallCompliancePct,
    totalLate,
    activeClaims,
    fatiguedClaims,
    unfilledCoreRoles,
    missingPostmortem,
    lightCharacteristic,
  };
}
