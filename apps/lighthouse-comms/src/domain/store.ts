import { PermissionError, RuleError, type DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import type {
  Audience,
  Incident,
  IncidentRole,
  IncidentSeverity,
  IncidentStatus,
  RoleClaim,
  Schema,
  Update,
} from '../model';
import { limits } from '../model';
import { lintUpdate, validateCloseOut, validateRoleClaim } from './rules';

export interface LighthouseSnapshot {
  incidents: Incident[];
  updates: Update[];
  claims: RoleClaim[];
  people: Person[];
}

export async function loadSnapshot(store: DataStore<Schema>): Promise<LighthouseSnapshot> {
  const [incidents, updates, claims, people] = await Promise.all([
    store.repo('Incident').list(),
    store.repo('Update').list(),
    store.repo('RoleClaim').list(),
    store.repo('Person').list(),
  ]);
  incidents.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  updates.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  claims.sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime());
  return { incidents, updates, claims, people };
}

export async function declareIncident(
  store: DataStore<Schema>,
  actor: Person,
  input: {
    title: string;
    severity: IncidentSeverity;
    services: string;
    headSub: string;
  },
): Promise<Incident> {
  const title = input.title.trim();
  const services = input.services.trim();
  if (title.length < limits.title.min || title.length > limits.title.max) {
    throw new RuleError(`Title must be ${limits.title.min}–${limits.title.max} characters.`);
  }
  if (!services || services.length > limits.services.max) {
    throw new RuleError(`Services must be 1–${limits.services.max} characters.`);
  }
  return store.repo('Incident').create({
    headSub: input.headSub,
    declaredBy: actor.sub,
    title,
    severity: input.severity,
    services,
    startedAt: new Date().toISOString(),
    status: 'investigating',
    resolvedAt: null,
    postmortemOwner: null,
    postmortemDue: null,
  });
}

export async function postUpdate(
  store: DataStore<Schema>,
  actor: Person,
  input: {
    incidentId: string;
    audience: Audience;
    status: IncidentStatus;
    summary: string;
    nextBy: string | null;
  },
): Promise<Update> {
  const [incident, existingUpdates] = await Promise.all([
    store.repo('Incident').get(input.incidentId),
    store.repo('Update').list(),
  ]);
  if (!incident) throw new RuleError('Incident not found.');
  if (incident.status === 'resolved') {
    throw new RuleError('Cannot post updates to a resolved incident.');
  }

  const prevForAudience = existingUpdates.filter(
    (u) => u.incidentId === input.incidentId && u.audience === input.audience,
  );
  const lint = lintUpdate({
    audience: input.audience,
    status: input.status,
    summary: input.summary,
    nextBy: input.nextBy,
    previousAudienceUpdates: prevForAudience,
  });
  if (!lint.ok) {
    throw new RuleError(lint.errors[0] ?? 'Update failed substance lint.');
  }

  const created = await store.repo('Update').create({
    incidentId: input.incidentId,
    bySub: actor.sub,
    byName: actor.displayName,
    at: new Date().toISOString(),
    audience: input.audience,
    status: input.status,
    summary: input.summary.trim(),
    nextBy: input.nextBy,
  });

  if (input.status !== 'resolved' && input.status !== incident.status && actor.isAdmin) {
    await store.repo('Incident').update(incident.id, { status: input.status });
  }

  return created;
}

export async function claimRole(
  store: DataStore<Schema>,
  actor: Person,
  input: { incidentId: string; role: IncidentRole },
): Promise<RoleClaim> {
  const [incident, claims, people] = await Promise.all([
    store.repo('Incident').get(input.incidentId),
    store.repo('RoleClaim').list(),
    store.repo('Person').list(),
  ]);
  if (!incident) throw new RuleError('Incident not found.');

  const check = validateRoleClaim({
    incident,
    personSub: actor.sub,
    role: input.role,
    activeClaims: claims,
    rosterSubs: people.map((p) => p.sub),
  });
  if (!check.ok) {
    throw new RuleError(check.reason);
  }

  return store.repo('RoleClaim').create({
    incidentId: input.incidentId,
    personSub: actor.sub,
    personName: actor.displayName,
    role: input.role,
    takenAt: new Date().toISOString(),
    releasedAt: null,
  });
}

export async function releaseRole(
  store: DataStore<Schema>,
  actor: Person,
  claimId: string,
): Promise<RoleClaim> {
  const claim = await store.repo('RoleClaim').get(claimId);
  if (!claim) throw new RuleError('Role claim not found.');
  if (claim.releasedAt) throw new RuleError('Role claim is already released.');
  if (claim.personSub !== actor.sub && !actor.isAdmin) {
    throw new PermissionError('You can only release your own role claim.');
  }
  return store.repo('RoleClaim').update(claimId, {
    releasedAt: new Date().toISOString(),
  });
}

export async function closeOutIncident(
  store: DataStore<Schema>,
  actor: Person,
  input: {
    incidentId: string;
    finalSummary: string;
    postmortemOwner: string;
    postmortemDue: string;
  },
): Promise<Incident> {
  const [incident, existingUpdates] = await Promise.all([
    store.repo('Incident').get(input.incidentId),
    store.repo('Update').list(),
  ]);
  if (!incident) throw new RuleError('Incident not found.');
  if (incident.status === 'resolved') {
    throw new RuleError('Incident is already resolved.');
  }

  const now = new Date();
  const hasSummary = input.finalSummary.trim().length >= 5;
  const alreadyHasFinalCustomer = existingUpdates.some(
    (u) => u.incidentId === incident.id && u.audience === 'customers' && u.status === 'resolved',
  );

  const check = validateCloseOut({
    hasFinalCustomerUpdate: hasSummary || alreadyHasFinalCustomer,
    postmortemOwner: input.postmortemOwner,
    postmortemDue: input.postmortemDue,
    now,
  });
  if (!check.ok) {
    throw new RuleError(check.reason);
  }

  if (hasSummary) {
    const prevCustomers = existingUpdates.filter(
      (u) => u.incidentId === incident.id && u.audience === 'customers',
    );
    const lint = lintUpdate({
      audience: 'customers',
      status: 'resolved',
      summary: input.finalSummary,
      nextBy: null,
      previousAudienceUpdates: prevCustomers,
    });
    if (!lint.ok) {
      throw new RuleError(lint.errors[0] ?? 'Final customer update failed substance lint.');
    }
    await store.repo('Update').create({
      incidentId: incident.id,
      bySub: actor.sub,
      byName: actor.displayName,
      at: now.toISOString(),
      audience: 'customers',
      status: 'resolved',
      summary: input.finalSummary.trim(),
      nextBy: null,
    });
  }

  return store.repo('Incident').update(incident.id, {
    status: 'resolved',
    resolvedAt: now.toISOString(),
    postmortemOwner: input.postmortemOwner.trim(),
    postmortemDue: new Date(input.postmortemDue).toISOString(),
  });
}
