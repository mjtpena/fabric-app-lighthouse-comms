import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type IncidentSeverity = 'sev1' | 'sev2' | 'sev3';
export type IncidentStatus = 'investigating' | 'identified' | 'monitoring' | 'resolved';
export type Audience = 'internal' | 'executives' | 'customers';
export type IncidentRole = 'commander' | 'comms' | 'scribe' | 'tech-lead';

export const limits = {
  title: { min: 5, max: 100 },
  services: { max: 200 },
  postmortemOwner: { max: 100 },
  summary: { min: 5, max: 500 },
  personName: { max: 100 },
} as const;

export interface Incident {
  id: string;
  headSub: string;
  declaredBy: string;
  title: string;
  severity: IncidentSeverity;
  services: string;
  startedAt: string;
  status: IncidentStatus;
  resolvedAt: string | null;
  postmortemOwner: string | null;
  postmortemDue: string | null;
}

export interface Update {
  id: string;
  incidentId: string;
  bySub: string;
  byName: string;
  at: string;
  audience: Audience;
  status: IncidentStatus;
  summary: string;
  nextBy: string | null;
}

export interface RoleClaim {
  id: string;
  incidentId: string;
  personSub: string;
  personName: string;
  role: IncidentRole;
  takenAt: string;
  releasedAt: string | null;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Incident: Incident;
  Update: Update;
  RoleClaim: RoleClaim;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Incident: {
    name: 'Incident',
    fields: {
      id: 'uuid',
      headSub: 'text',
      declaredBy: 'text',
      title: 'text',
      severity: 'set',
      services: 'text',
      startedAt: 'date',
      status: 'set',
      resolvedAt: 'date',
      postmortemOwner: 'text',
      postmortemDue: 'date',
    },
  },
  Update: {
    name: 'Update',
    fields: {
      id: 'uuid',
      incidentId: 'uuid',
      bySub: 'text',
      byName: 'text',
      at: 'date',
      audience: 'set',
      status: 'set',
      summary: 'text',
      nextBy: 'date',
    },
  },
  RoleClaim: {
    name: 'RoleClaim',
    fields: {
      id: 'uuid',
      incidentId: 'uuid',
      personSub: 'text',
      personName: 'text',
      role: 'set',
      takenAt: 'date',
      releasedAt: 'date',
    },
  },
};
