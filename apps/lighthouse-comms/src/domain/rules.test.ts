import { describe, expect, it } from 'vitest';

import type { Incident, RoleClaim, Update } from '../model';
import {
  addBusinessDays,
  claimFatigueHours,
  classifyTimeliness,
  computeAudienceCadence,
  computeNextDueAt,
  isClaimFatigued,
  lintUpdate,
  MINUTE_MS,
  summarizeIncident,
  tokenSimilarity,
  validateCloseOut,
  validateRoleClaim,
} from './rules';

const BASE = new Date('2026-12-26T12:00:00Z').getTime();

function mkIncident(overrides: Partial<Incident> = {}): Incident {
  return {
    id: 'inc-1',
    headSub: 'head-1',
    declaredBy: 'cmd-1',
    title: 'Checkout payment gateway timeouts',
    severity: 'sev1',
    services: 'Checkout API, Card Vault',
    startedAt: new Date(BASE - 180 * MINUTE_MS).toISOString(),
    status: 'investigating',
    resolvedAt: null,
    postmortemOwner: null,
    postmortemDue: null,
    ...overrides,
  };
}

function mkUpdate(overrides: Partial<Update> = {}): Update {
  return {
    id: 'upd-1',
    incidentId: 'inc-1',
    bySub: 'comms-1',
    byName: 'Samira Chen',
    at: new Date(BASE - 60 * MINUTE_MS).toISOString(),
    audience: 'customers',
    status: 'investigating',
    summary: 'Checkout API returning 504 errors. Engineering is failing over to secondary region. Next update in 30 minutes.',
    nextBy: null,
    ...overrides,
  };
}

describe('Rule 1: Cadence & timeliness (AC 1)', () => {
  it('sev1 customer update 29 min after previous is on time, 31 min is past due (in 5-min grace), 36 min is late', () => {
    const prevAt = BASE - 60 * MINUTE_MS;
    const dueMs = prevAt + 30 * MINUTE_MS;
    expect(classifyTimeliness(dueMs, prevAt + 29 * MINUTE_MS)).toBe('on-time');
    expect(classifyTimeliness(dueMs, prevAt + 31 * MINUTE_MS)).toBe('grace');
    expect(classifyTimeliness(dueMs, prevAt + 35 * MINUTE_MS)).toBe('grace');
    expect(classifyTimeliness(dueMs, prevAt + 36 * MINUTE_MS)).toBe('late');
    // Strict (0 grace) marks 31 min late and 29 min on-time
    expect(classifyTimeliness(dueMs, prevAt + 31 * MINUTE_MS, 0)).toBe('late');
    expect(classifyTimeliness(dueMs, prevAt + 29 * MINUTE_MS, 0)).toBe('on-time');
  });

  it('first customer update for sev1/sev2 is due 15 min after declaration', () => {
    const inc = mkIncident({ severity: 'sev1', startedAt: new Date(BASE).toISOString() });
    const res = computeNextDueAt(inc, 'customers', []);
    expect(res.isFirstUpdateClock).toBe(true);
    expect(res.dueAtMs).toBe(BASE + 15 * MINUTE_MS);
  });

  it('uses promised nextBy when earlier than cadence', () => {
    const inc = mkIncident({ severity: 'sev2', startedAt: new Date(BASE - 120 * MINUTE_MS).toISOString() });
    const lastAt = BASE - 30 * MINUTE_MS;
    const promised = lastAt + 20 * MINUTE_MS;
    const upd = mkUpdate({
      at: new Date(lastAt).toISOString(),
      nextBy: new Date(promised).toISOString(),
    });
    const res = computeNextDueAt(inc, 'customers', [upd]);
    expect(res.dueAtMs).toBe(promised);
  });
});

describe('Rule 2: Roles & fatigue (AC 3)', () => {
  it('refuses commander claiming scribe or comms on sev1/sev2', () => {
    const inc = mkIncident({ severity: 'sev1' });
    const claims: RoleClaim[] = [
      {
        id: 'rc-1',
        incidentId: 'inc-1',
        personSub: 'cmd-1',
        personName: 'Alex',
        role: 'commander',
        takenAt: new Date(BASE - 60 * MINUTE_MS).toISOString(),
        releasedAt: null,
      },
    ];
    const resScribe = validateRoleClaim({
      incident: inc,
      personSub: 'cmd-1',
      role: 'scribe',
      activeClaims: claims,
      rosterSubs: ['cmd-1', 'comms-1', 'scribe-1', 'tech-1'],
    });
    expect(resScribe.ok).toBe(false);
    if (!resScribe.ok) expect(resScribe.reason.toLowerCase()).toContain('commander');

    const resComms = validateRoleClaim({
      incident: inc,
      personSub: 'cmd-1',
      role: 'comms',
      activeClaims: claims,
      rosterSubs: ['cmd-1', 'comms-1', 'scribe-1', 'tech-1'],
    });
    expect(resComms.ok).toBe(false);
  });

  it('refuses holding two roles when two others are available, allows when roster is short', () => {
    const inc = mkIncident({ severity: 'sev3' });
    const claims: RoleClaim[] = [
      {
        id: 'rc-1',
        incidentId: 'inc-1',
        personSub: 'p1',
        personName: 'P1',
        role: 'comms',
        takenAt: new Date(BASE - 30 * MINUTE_MS).toISOString(),
        releasedAt: null,
      },
    ];
    const blocked = validateRoleClaim({
      incident: inc,
      personSub: 'p1',
      role: 'scribe',
      activeClaims: claims,
      rosterSubs: ['p1', 'p2', 'p3'],
    });
    expect(blocked.ok).toBe(false);

    const allowed = validateRoleClaim({
      incident: inc,
      personSub: 'p1',
      role: 'scribe',
      activeClaims: claims,
      rosterSubs: ['p1', 'p2'],
    });
    expect(allowed.ok).toBe(true);
  });

  it('flags fatigue after 4 hours', () => {
    const claim: RoleClaim = {
      id: 'rc-1',
      incidentId: 'inc-1',
      personSub: 'p1',
      personName: 'P1',
      role: 'commander',
      takenAt: new Date(BASE - 5 * 60 * MINUTE_MS).toISOString(),
      releasedAt: null,
    };
    expect(claimFatigueHours(claim, BASE)).toBeCloseTo(5, 1);
    expect(isClaimFatigued(claim, BASE)).toBe(true);
  });
});

describe('Rule 3: Substance lint (AC 2)', () => {
  it('fails customer update missing next-update time and names the missing part', () => {
    const res = lintUpdate({
      audience: 'customers',
      status: 'investigating',
      summary: 'Checkout API is returning 504 errors. Engineering is investigating database pool saturation.',
      nextBy: null,
      previousAudienceUpdates: [],
    });
    expect(res.ok).toBe(false);
    expect(res.missingParts).toContain('next-update-time');
    expect(res.errors.join(' ').toLowerCase()).toContain('next update time');
  });

  it('passes customer update with impact, action, and nextBy', () => {
    const res = lintUpdate({
      audience: 'customers',
      status: 'identified',
      summary: 'Checkout API returning 504 errors. Team is rolling back release v4.12.',
      nextBy: new Date(BASE + 30 * MINUTE_MS).toISOString(),
      previousAudienceUpdates: [],
    });
    expect(res.ok).toBe(true);
    expect(res.missingParts).toEqual([]);
  });

  it('warns on weasel phrases and copy of last update (>= 0.9 similarity)', () => {
    const prev = mkUpdate({
      summary: 'Some users see checkout errors. Team is investigating the issue. Next update in 30 minutes.',
    });
    const res = lintUpdate({
      audience: 'customers',
      status: 'investigating',
      summary: 'Some users see checkout errors. Team is investigating the issue. Next update in 30 minutes.',
      nextBy: null,
      previousAudienceUpdates: [prev],
    });
    expect(res.weaselMatches).toContain('some users');
    expect(tokenSimilarity(prev.summary, prev.summary)).toBe(1);
    expect(res.warnings.some((w) => w.toLowerCase().includes('copy of last update'))).toBe(true);
  });
});

describe('Rule 4: Close-out (AC 4)', () => {
  it('refuses resolving without a postmortem owner', () => {
    const now = new Date(BASE);
    const due = addBusinessDays(now, 3).toISOString();
    const res = validateCloseOut({
      hasFinalCustomerUpdate: true,
      postmortemOwner: '',
      postmortemDue: due,
      now,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason.toLowerCase()).toContain('postmortem owner');
  });

  it('refuses postmortemDue beyond 5 business days', () => {
    const now = new Date(BASE);
    const due = addBusinessDays(now, 7).toISOString();
    const res = validateCloseOut({
      hasFinalCustomerUpdate: true,
      postmortemOwner: 'Alex Rivera',
      postmortemDue: due,
      now,
    });
    expect(res.ok).toBe(false);
  });

  it('accepts valid close-out within 5 business days', () => {
    const now = new Date(BASE);
    const due = addBusinessDays(now, 4).toISOString();
    const res = validateCloseOut({
      hasFinalCustomerUpdate: true,
      postmortemOwner: 'Alex Rivera',
      postmortemDue: due,
      now,
    });
    expect(res.ok).toBe(true);
  });
});

describe('Rule 5: Compliance score (AC 5)', () => {
  it('computes on-time percentage and late count per audience', () => {
    const inc = mkIncident({ startedAt: new Date(BASE - 90 * MINUTE_MS).toISOString() });
    const updates: Update[] = [
      mkUpdate({ id: 'u1', at: new Date(BASE - 80 * MINUTE_MS).toISOString() }), // 10m after start (on-time vs 15m)
      mkUpdate({ id: 'u2', at: new Date(BASE - 40 * MINUTE_MS).toISOString() }), // 40m after u1 (late vs 30+5)
    ];
    const status = computeAudienceCadence(inc, 'customers', updates, BASE);
    // u1 on-time, u2 late, and currently 40m after u2 -> overdue (late)
    expect(status.onTimeCount).toBe(1);
    expect(status.lateCount).toBe(2);
    expect(status.compliancePct).toBe(33);
    expect(status.isOverdue).toBe(true);

    const summary = summarizeIncident(inc, updates, [], BASE, 'customers');
    expect(summary.byAudience.customers.compliancePct).toBe(33);
  });
});
