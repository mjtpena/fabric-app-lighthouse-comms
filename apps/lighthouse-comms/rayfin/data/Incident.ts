import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export type IncidentSeverity = 'sev1' | 'sev2' | 'sev3';
export type IncidentStatus = 'investigating' | 'identified' | 'monitoring' | 'resolved';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.declaredBy),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.headSub),
  exclude: ['headSub', 'declaredBy', 'startedAt'],
})
export class Incident {
  @uuid()
  id!: string;

  @text({ max: 120 })
  headSub!: string;

  @text({ max: 120 })
  declaredBy!: string;

  @text({ min: 5, max: 100 })
  title!: string;

  @set('sev1', 'sev2', 'sev3')
  severity!: IncidentSeverity;

  @text({ max: 200 })
  services!: string;

  @date()
  startedAt!: Date;

  @set('investigating', 'identified', 'monitoring', 'resolved')
  status!: IncidentStatus;

  @date({ optional: true })
  resolvedAt?: Date;

  @text({ max: 100, optional: true })
  postmortemOwner?: string;

  @date({ optional: true })
  postmortemDue?: Date;
}
