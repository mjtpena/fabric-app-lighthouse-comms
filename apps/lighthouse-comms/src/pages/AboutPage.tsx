import { Card, PageHeader, Section, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import {
  CADENCE_MIN,
  COPY_SIMILARITY_THRESHOLD,
  FATIGUE_H,
  FIRST_CUSTOMER_UPDATE_MIN,
  GRACE_MIN,
  POSTMORTEM_MAX_BUSINESS_DAYS,
} from '../domain/config';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <PageHeader title="About Lighthouse Comms" subtitle="Major-incident communications as a visible cadence" />

      <Card>
        <p className="text-sm leading-relaxed text-fg">
          Lighthouse Comms turns major-incident communications into a nautical watch: every active
          incident is a coastal lighthouse whose beam flashes at the required update cadence per
          audience. Missed updates darken the tower and set stakeholder ships adrift; keeper lamps
          dim past {FATIGUE_H} hours to force role rotation before fatigue.
        </p>
      </Card>

      <Section title="Cadence & governance rules">
        <TableWrap>
          <Table>
            <thead>
              <Tr>
                <Th>Severity</Th>
                <Th numeric>Customers (min)</Th>
                <Th numeric>Executives (min)</Th>
                <Th numeric>Internal (min)</Th>
              </Tr>
            </thead>
            <tbody>
              {(['sev1', 'sev2', 'sev3'] as const).map((sev) => (
                <Tr key={sev}>
                  <Td className="font-mono font-medium">{sev.toUpperCase()}</Td>
                  <Td numeric>{CADENCE_MIN[sev].customers}</Td>
                  <Td numeric>{CADENCE_MIN[sev].executives}</Td>
                  <Td numeric>{CADENCE_MIN[sev].internal}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>

        <Card className="mt-4">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-fg">
            <li>First customer-facing update for SEV-1 and SEV-2 is due {FIRST_CUSTOMER_UPDATE_MIN} minutes after declaration.</li>
            <li>A {GRACE_MIN}-minute grace window applies after each due time before an update counts as late.</li>
            <li>Commander cannot hold Comms or Scribe on SEV-1 or SEV-2; roles held over {FATIGUE_H} hours flag fatigue risk.</li>
            <li>Customer updates are linted for impact, action, next-update time, weasel phrases, and ≥ {Math.round(COPY_SIMILARITY_THRESHOLD * 100)}% copy similarity.</li>
            <li>Close-out requires a final customer update, a named postmortem owner, and a due date within {POSTMORTEM_MAX_BUSINESS_DAYS} business days.</li>
          </ul>
        </Card>
      </Section>

      <Card>
        <p className="text-xs text-muted">
          Supports ITIL 4 / SRE incident communication practices; this tool supports the process and
          is not legal, regulatory, or compliance advice.
        </p>
      </Card>
    </div>
  );
}
