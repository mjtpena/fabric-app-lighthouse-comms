import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

import type { IncidentStatus } from './Incident.js';

export type Audience = 'internal' | 'executives' | 'customers';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.bySub),
})
export class Update {
  @uuid()
  id!: string;

  @uuid()
  incidentId!: string;

  @text({ max: 120 })
  bySub!: string;

  @text({ max: 100 })
  byName!: string;

  @date()
  at!: Date;

  @set('internal', 'executives', 'customers')
  audience!: Audience;

  @set('investigating', 'identified', 'monitoring', 'resolved')
  status!: IncidentStatus;

  @text({ min: 5, max: 500 })
  summary!: string;

  @date({ optional: true })
  nextBy?: Date;
}
