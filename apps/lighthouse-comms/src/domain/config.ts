import type { Audience, IncidentRole, IncidentSeverity } from '../model';

/**
 * Cadence intervals in minutes per severity and audience.
 * Rule 1: sev1: customers 30, executives 60, internal 30;
 *         sev2: customers 60, executives 120, internal 60;
 *         sev3: customers 240, executives 480, internal 240.
 */
export const CADENCE_MIN: Record<IncidentSeverity, Record<Audience, number>> = {
  sev1: { customers: 30, executives: 60, internal: 30 },
  sev2: { customers: 60, executives: 120, internal: 60 },
  sev3: { customers: 240, executives: 480, internal: 240 },
};

/** Grace period in minutes added to the due time before an update is counted late. */
export const GRACE_MIN = 5;

/** First customer-facing update for sev1/sev2 is due 15 minutes after declaration. */
export const FIRST_CUSTOMER_UPDATE_MIN = 15;

/** Hours after which a held role must be handed over (Rule 2). */
export const FATIGUE_H = 4;

/** Token similarity threshold for "copy of last update" warning (Rule 3). */
export const COPY_SIMILARITY_THRESHOLD = 0.9;

/** Maximum business days after resolution for postmortem due date (Rule 4). */
export const POSTMORTEM_MAX_BUSINESS_DAYS = 5;

export const AUDIENCES: readonly Audience[] = ['customers', 'executives', 'internal'] as const;

export const AUDIENCE_LABEL: Record<Audience, string> = {
  customers: 'Customers',
  executives: 'Executives',
  internal: 'Internal',
};

export const ROLES: readonly IncidentRole[] = ['commander', 'comms', 'scribe', 'tech-lead'] as const;

export const ROLE_LABEL: Record<IncidentRole, string> = {
  commander: 'Commander',
  comms: 'Comms lead',
  scribe: 'Scribe',
  'tech-lead': 'Tech lead',
};

export const SEVERITY_LABEL: Record<IncidentSeverity, string> = {
  sev1: 'SEV-1',
  sev2: 'SEV-2',
  sev3: 'SEV-3',
};

/** Weasel phrases flagged by the substance lint (Rule 3). */
export const WEASEL_PHRASES = [
  'some users',
  'minor issue',
  'a few users',
  'intermittent issues',
  'brief disruption',
  'small number of',
] as const;
