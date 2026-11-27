import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import { addBusinessDays, MINUTE_MS } from './domain/rules';
import type { Schema } from './model';

/**
 * Deterministic seed from ctx.now (runSeed is invoked by mountApp):
 * - 4 incidents:
 *   1. sev1 live for 3 hours, customer update 50 min overdue, one person holding 2 roles for 5 hours
 *   2. sev2 on cadence
 *   3. sev2 with two near-identical updates
 *   4. resolved yesterday with a postmortem owner
 * - 14 updates total across the 4 incidents.
 */
export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const nowMs = ctx.now.getTime();
  const ago = (minutes: number) => new Date(nowMs - minutes * MINUTE_MS).toISOString();
  const ahead = (minutes: number) => new Date(nowMs + minutes * MINUTE_MS).toISOString();

  const [head, cmd, comms, scribe] = ctx.people;
  const headSub = head?.sub ?? 'demo-head';
  const cmdSub = cmd?.sub ?? 'demo-commander';
  const commsSub = comms?.sub ?? 'demo-comms';
  const scribeSub = scribe?.sub ?? 'demo-scribe';

  const incidents = store.repo('Incident');
  const claims = store.repo('RoleClaim');
  const updates = store.repo('Update');

  // 1. SEV-1 live for 3 hours (180m), customer update 50 min overdue (last update 80m ago; cadence 30m -> due 50m ago)
  const inc1 = await incidents.create({
    headSub,
    declaredBy: cmdSub,
    title: 'Checkout payment gateway timeouts',
    severity: 'sev1',
    services: 'Checkout API, Card Vault, Order Queue',
    startedAt: ago(180),
    status: 'investigating',
    resolvedAt: null,
    postmortemOwner: null,
    postmortemDue: null,
  });

  // 2. SEV-2 on cadence (started 95m ago, last customer update 20m ago -> due in 40m)
  const inc2 = await incidents.create({
    headSub,
    declaredBy: commsSub,
    title: 'Warehouse label printer queue lag',
    severity: 'sev2',
    services: 'Fulfilment Spooler, Carrier API',
    startedAt: ago(95),
    status: 'identified',
    resolvedAt: null,
    postmortemOwner: null,
    postmortemDue: null,
  });

  // 3. SEV-2 with two near-identical updates
  const inc3 = await incidents.create({
    headSub,
    declaredBy: scribeSub,
    title: 'Gift card balance lookup 502 spikes',
    severity: 'sev2',
    services: 'Ledger Read Replica, Storefront Edge',
    startedAt: ago(140),
    status: 'monitoring',
    resolvedAt: null,
    postmortemOwner: null,
    postmortemDue: null,
  });

  // 4. Resolved yesterday with a postmortem owner
  const resolvedAt = new Date(nowMs - 24 * 60 * MINUTE_MS);
  const inc4 = await incidents.create({
    headSub,
    declaredBy: headSub,
    title: 'Holiday promo code cache invalidation stall',
    severity: 'sev2',
    services: 'Pricing Engine, Redis Cluster',
    startedAt: ago(26 * 60),
    status: 'resolved',
    resolvedAt: resolvedAt.toISOString(),
    postmortemOwner: 'Hannah Lindholm',
    postmortemDue: addBusinessDays(resolvedAt, 4).toISOString(),
  });

  // Role claims: inc1 has one person holding two roles for 5 hours (fatigue risk!)
  await Promise.all([
    claims.create({
      incidentId: inc1.id,
      personSub: cmdSub,
      personName: 'Devon Brooks',
      role: 'commander',
      takenAt: ago(300),
      releasedAt: null,
    }),
    claims.create({
      incidentId: inc1.id,
      personSub: cmdSub,
      personName: 'Devon Brooks',
      role: 'tech-lead',
      takenAt: ago(300),
      releasedAt: null,
    }),
    claims.create({
      incidentId: inc2.id,
      personSub: commsSub,
      personName: 'Samira Chen',
      role: 'comms',
      takenAt: ago(90),
      releasedAt: null,
    }),
    claims.create({
      incidentId: inc2.id,
      personSub: headSub,
      personName: 'Hannah Lindholm',
      role: 'commander',
      takenAt: ago(92),
      releasedAt: null,
    }),
    claims.create({
      incidentId: inc3.id,
      personSub: scribeSub,
      personName: 'Toby Gallagher',
      role: 'scribe',
      takenAt: ago(130),
      releasedAt: null,
    }),
    claims.create({
      incidentId: inc3.id,
      personSub: commsSub,
      personName: 'Samira Chen',
      role: 'comms',
      takenAt: ago(128),
      releasedAt: null,
    }),
  ]);

  // 14 updates total across the 4 incidents
  await Promise.all([
    // inc1 (5 updates): customer last update 80m ago -> 50m overdue on 30m cadence
    updates.create({
      incidentId: inc1.id,
      bySub: commsSub,
      byName: 'Samira Chen',
      at: ago(168),
      audience: 'customers',
      status: 'investigating',
      summary: 'Checkout API is returning 504 timeouts on card payments. Engineering is investigating upstream gateway latency. Next update in 30 minutes.',
      nextBy: ago(138),
    }),
    updates.create({
      incidentId: inc1.id,
      bySub: commsSub,
      byName: 'Samira Chen',
      at: ago(136),
      audience: 'customers',
      status: 'investigating',
      summary: 'Card payment timeouts continue across EU and US regions. Team is isolating connection pool exhaustion in Card Vault. Next update in 30 minutes.',
      nextBy: ago(106),
    }),
    updates.create({
      incidentId: inc1.id,
      bySub: cmdSub,
      byName: 'Devon Brooks',
      at: ago(80),
      audience: 'customers',
      status: 'investigating',
      summary: 'Checkout API errors remain elevated at 18%. Engineering is draining primary gateway nodes and shifting traffic. Next update in 30 minutes.',
      nextBy: ago(50),
    }),
    updates.create({
      incidentId: inc1.id,
      bySub: cmdSub,
      byName: 'Devon Brooks',
      at: ago(110),
      audience: 'executives',
      status: 'investigating',
      summary: 'SEV-1 checkout outage impacting 18% of Boxing Day card orders. Failover to secondary processor underway; next exec brief in 60 minutes.',
      nextBy: ago(50),
    }),
    updates.create({
      incidentId: inc1.id,
      bySub: cmdSub,
      byName: 'Devon Brooks',
      at: ago(45),
      audience: 'internal',
      status: 'investigating',
      summary: 'Card Vault pool saturation traced to TLS session churn. Restarting ingress workers in batches; next internal sync in 30 minutes.',
      nextBy: ago(15),
    }),

    // inc2 (3 updates): on cadence
    updates.create({
      incidentId: inc2.id,
      bySub: commsSub,
      byName: 'Samira Chen',
      at: ago(82),
      audience: 'customers',
      status: 'investigating',
      summary: 'Warehouse label printing is delayed by 12 minutes for dispatch desks. Engineering is investigating spooler backlog. Next update in 60 minutes.',
      nextBy: ago(22),
    }),
    updates.create({
      incidentId: inc2.id,
      bySub: commsSub,
      byName: 'Samira Chen',
      at: ago(20),
      audience: 'customers',
      status: 'identified',
      summary: 'Spooler queue lag identified as a stalled carrier webhook worker. Team is recycling workers and clearing backlog. Next update in 60 minutes.',
      nextBy: ahead(40),
    }),
    updates.create({
      incidentId: inc2.id,
      bySub: headSub,
      byName: 'Hannah Lindholm',
      at: ago(30),
      audience: 'executives',
      status: 'identified',
      summary: 'Dispatch label delay contained to north depot; backlog draining with no missed carrier cut-offs. Next executive brief in 120 minutes.',
      nextBy: ahead(90),
    }),

    // inc3 (3 updates): two near-identical customer updates
    updates.create({
      incidentId: inc3.id,
      bySub: scribeSub,
      byName: 'Toby Gallagher',
      at: ago(126),
      audience: 'customers',
      status: 'investigating',
      summary: 'Gift card balance lookups are returning intermittent 502 errors. Engineering is investigating read replica lag. Next update in 60 minutes.',
      nextBy: ago(66),
    }),
    updates.create({
      incidentId: inc3.id,
      bySub: scribeSub,
      byName: 'Toby Gallagher',
      at: ago(68),
      audience: 'customers',
      status: 'monitoring',
      summary: 'Gift card balance lookups are returning intermittent 502 errors. Engineering is monitoring read replica lag. Next update in 60 minutes.',
      nextBy: ago(8),
    }),
    updates.create({
      incidentId: inc3.id,
      bySub: commsSub,
      byName: 'Samira Chen',
      at: ago(12),
      audience: 'customers',
      status: 'monitoring',
      summary: 'Gift card balance lookups are returning intermittent 502 errors. Engineering is monitoring read replica lag. Next update in 60 minutes.',
      nextBy: ahead(48),
    }),

    // inc4 (3 updates): resolved yesterday
    updates.create({
      incidentId: inc4.id,
      bySub: headSub,
      byName: 'Hannah Lindholm',
      at: ago(26 * 60 - 12),
      audience: 'customers',
      status: 'investigating',
      summary: 'Holiday promo codes are not applying at checkout. Engineering is investigating Redis cache invalidation. Next update in 60 minutes.',
      nextBy: ago(25 * 60 - 12),
    }),
    updates.create({
      incidentId: inc4.id,
      bySub: commsSub,
      byName: 'Samira Chen',
      at: ago(25 * 60),
      audience: 'internal',
      status: 'identified',
      summary: 'Stale cache key prefix identified in Pricing Engine v3.8. Preparing targeted flush and hotfix.',
      nextBy: ago(24 * 60),
    }),
    updates.create({
      incidentId: inc4.id,
      bySub: headSub,
      byName: 'Hannah Lindholm',
      at: ago(24 * 60),
      audience: 'customers',
      status: 'resolved',
      summary: 'Holiday promo code checkout issue is resolved and verified across all storefronts. Cache invalidation hotfix deployed.',
      nextBy: null,
    }),
  ]);
}
