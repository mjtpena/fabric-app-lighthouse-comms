import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export type IncidentRole = 'commander' | 'comms' | 'scribe' | 'tech-lead';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.personSub),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.personSub),
  exclude: ['incidentId', 'personSub', 'personName', 'role', 'takenAt'],
})
export class RoleClaim {
  @uuid()
  id!: string;

  @uuid()
  incidentId!: string;

  @text({ max: 120 })
  personSub!: string;

  @text({ max: 100 })
  personName!: string;

  @set('commander', 'comms', 'scribe', 'tech-lead')
  role!: IncidentRole;

  @date()
  takenAt!: Date;

  @date({ optional: true })
  releasedAt?: Date;
}
