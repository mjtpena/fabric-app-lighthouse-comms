import { useCallback, useMemo, useState } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Card,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { SEVERITY_LABEL } from '../domain/config';
import { summarizeIncident } from '../domain/rules';
import { declareIncident, loadSnapshot } from '../domain/store';
import type { IncidentSeverity, Schema } from '../model';

export function ChartRoomPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState<IncidentSeverity>('sev2');
  const [services, setServices] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const nowMs = Date.now();
  const summaries = useMemo(() => {
    if (!state.data) return [];
    return state.data.incidents.map((inc) =>
      summarizeIncident(inc, state.data!.updates, state.data!.claims, nowMs, 'customers'),
    );
  }, [state.data, nowMs]);

  const active = summaries.filter((s) => s.incident.status !== 'resolved');
  const avgCompliance =
    summaries.length === 0
      ? 100
      : Math.round(summaries.reduce((acc, s) => acc + s.overallCompliancePct, 0) / summaries.length);

  async function handleDeclare(e: React.FormEvent) {
    e.preventDefault();
    if (!me) return;
    setError(null);
    setBusy(true);
    try {
      const headSub = state.data?.people.find((p) => p.isAdmin)?.sub ?? me.sub;
      await declareIncident(store, me, { title, severity, services, headSub });
      setTitle('');
      setServices('');
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to declare incident.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <PageHeader title="Chart room" subtitle="All incidents, cadence compliance, and new declarations" />

      <StatStrip>
        <Stat label="Active incidents" value={String(active.length)} />
        <Stat label="Total incidents" value={String(summaries.length)} />
        <Stat label="Overall compliance" value={`${avgCompliance}%`} />
        <Stat
          label="Late updates"
          value={String(summaries.reduce((acc, s) => acc + s.totalLate, 0))}
        />
      </StatStrip>

      <Card>
        <form onSubmit={handleDeclare} className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <div className="sm:col-span-2">
            <Field label="Incident title" htmlFor="cr-title">
              <Input
                id="cr-title"
                aria-label="Incident title"
                placeholder="e.g. EU storefront TLS handshake failures"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Severity" htmlFor="cr-sev">
            <Select
              id="cr-sev"
              aria-label="Severity"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as IncidentSeverity)}
            >
              <option value="sev1">SEV-1 (30m)</option>
              <option value="sev2">SEV-2 (60m)</option>
              <option value="sev3">SEV-3 (240m)</option>
            </Select>
          </Field>
          <Field label="Affected services" htmlFor="cr-services">
            <Input
              id="cr-services"
              aria-label="Affected services"
              placeholder="Edge Proxy, Auth API"
              value={services}
              onChange={(e) => setServices(e.target.value)}
            />
          </Field>
          <div className="sm:col-span-4 flex items-center justify-between gap-3">
            <div>{error && <InlineError error={error} />}</div>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Declaring…' : 'Declare incident'}
            </Button>
          </div>
        </form>
      </Card>

      <DataState state={state}>
        {() => (
          <TableWrap>
            <Table>
              <thead>
                <Tr>
                  <Th>Incident</Th>
                  <Th>Severity</Th>
                  <Th>Status</Th>
                  <Th numeric>Customers %</Th>
                  <Th numeric>Exec %</Th>
                  <Th numeric>Internal %</Th>
                  <Th numeric>Late</Th>
                </Tr>
              </thead>
              <tbody>
                {summaries.map((s) => (
                  <Tr key={s.incident.id}>
                    <Td>
                      <div className="font-medium text-fg">{s.incident.title}</div>
                      <div className="text-xs text-muted">{s.incident.services}</div>
                    </Td>
                    <Td>
                      <Badge tone={s.incident.severity === 'sev1' ? 'bad' : 'warn'}>
                        {SEVERITY_LABEL[s.incident.severity]}
                      </Badge>
                    </Td>
                    <Td>{s.incident.status}</Td>
                    <Td numeric>{s.byAudience.customers.compliancePct}%</Td>
                    <Td numeric>{s.byAudience.executives.compliancePct}%</Td>
                    <Td numeric>{s.byAudience.internal.compliancePct}%</Td>
                    <Td numeric>{s.totalLate}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </DataState>
    </div>
  );
}
