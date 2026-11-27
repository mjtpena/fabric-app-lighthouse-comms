import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { useAsync, usePolling } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  Card,
  DataState,
  EmptyState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  TextArea,
} from '@x10/shared/ui';

import { AUDIENCE_LABEL, AUDIENCES, CADENCE_MIN } from '../domain/config';
import { lintUpdate, MINUTE_MS } from '../domain/rules';
import { loadSnapshot, postUpdate } from '../domain/store';
import type { Audience, IncidentStatus, Schema } from '../model';

export function SignalLampPage() {
  const { store, me } = useApp<Schema>();
  const [params] = useSearchParams();

  const load = useCallback(() => loadSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const openIncidents = useMemo(
    () => (state.data?.incidents ?? []).filter((i) => i.status !== 'resolved'),
    [state.data],
  );

  const initialIncId = params.get('incident') ?? openIncidents[0]?.id ?? '';
  const [incidentId, setIncidentId] = useState(initialIncId);
  const [audience, setAudience] = useState<Audience>('customers');
  const [status, setStatus] = useState<IncidentStatus>('investigating');
  const [summary, setSummary] = useState('');
  const [nextInMin, setNextInMin] = useState<string>('30');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeIncidentId = incidentId || openIncidents[0]?.id || '';
  const activeIncident = openIncidents.find((i) => i.id === activeIncidentId) ?? null;

  const prevUpdates = useMemo(() => {
    if (!state.data || !activeIncidentId) return [];
    return state.data.updates.filter(
      (u) => u.incidentId === activeIncidentId && u.audience === audience,
    );
  }, [state.data, activeIncidentId, audience]);

  const nextByIso = useMemo(() => {
    const mins = Number(nextInMin);
    if (!nextInMin.trim() || Number.isNaN(mins) || mins <= 0) return null;
    return new Date(Date.now() + mins * MINUTE_MS).toISOString();
  }, [nextInMin]);

  const lint = useMemo(
    () =>
      lintUpdate({
        audience,
        status,
        summary,
        nextBy: nextByIso,
        previousAudienceUpdates: prevUpdates,
      }),
    [audience, status, summary, nextByIso, prevUpdates],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeIncident || !me) return;
    setSubmitError(null);
    setSavedMsg(null);
    setBusy(true);
    try {
      await postUpdate(store, me, {
        incidentId: activeIncident.id,
        audience,
        status,
        summary,
        nextBy: nextByIso,
      });
      setSummary('');
      setSavedMsg(`Posted ${AUDIENCE_LABEL[audience]} update for ${activeIncident.title}.`);
      await state.reload();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to post update.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <PageHeader title="Signal lamp" subtitle="Compose an incident update with live substance lint" />

      <DataState
        state={state}
        isEmpty={() => openIncidents.length === 0}
        empty={<EmptyState title="No open incidents">Declare an incident in Chart room to send updates.</EmptyState>}
      >
        {() => (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Card>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Incident" htmlFor="sl-incident">
                    <Select
                      id="sl-incident"
                      aria-label="Incident"
                      value={activeIncidentId}
                      onChange={(e) => setIncidentId(e.target.value)}
                    >
                      {openIncidents.map((inc) => (
                        <option key={inc.id} value={inc.id}>
                          {inc.severity.toUpperCase()} · {inc.title}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <Field label="Audience" htmlFor="sl-audience">
                    <Select
                      id="sl-audience"
                      aria-label="Audience"
                      value={audience}
                      onChange={(e) => {
                        const nextAud = e.target.value as Audience;
                        setAudience(nextAud);
                        if (activeIncident) {
                          setNextInMin(String(CADENCE_MIN[activeIncident.severity][nextAud]));
                        }
                      }}
                    >
                      {AUDIENCES.map((a) => (
                        <option key={a} value={a}>
                          {AUDIENCE_LABEL[a]}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <Field label="Status" htmlFor="sl-status">
                    <Select
                      id="sl-status"
                      aria-label="Status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as IncidentStatus)}
                    >
                      <option value="investigating">Investigating</option>
                      <option value="identified">Identified</option>
                      <option value="monitoring">Monitoring</option>
                    </Select>
                  </Field>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <Field label="Update message" htmlFor="sl-summary">
                      <TextArea
                        id="sl-summary"
                        aria-label="Update message"
                        rows={4}
                        placeholder="State impact, current action, and next update time…"
                        value={summary}
                        onChange={(e) => setSummary(e.target.value)}
                      />
                    </Field>
                  </div>
                  <Field
                    label="Next update promised (minutes)"
                    htmlFor="sl-next"
                    hint="Leave blank to test missing-time lint"
                  >
                    <Input
                      id="sl-next"
                      aria-label="Next update promised (minutes)"
                      type="number"
                      min={0}
                      max={480}
                      value={nextInMin}
                      onChange={(e) => setNextInMin(e.target.value)}
                    />
                  </Field>
                </div>

                <div className="mt-4 space-y-2" data-testid="lint-panel">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium text-muted">Substance lint:</span>
                    <Badge tone={lint.ok ? 'ok' : 'bad'}>
                      {lint.ok ? 'Ready to transmit' : `${lint.errors.length} issue(s)`}
                    </Badge>
                    {lint.warnings.length > 0 && (
                      <Badge tone="warn">{lint.warnings.length} warning(s)</Badge>
                    )}
                  </div>
                  {lint.errors.map((err) => (
                    <InlineError key={err} error={err} />
                  ))}
                  {lint.warnings.map((w) => (
                    <Callout key={w} tone="warn" title="Lint warning">
                      {w}
                    </Callout>
                  ))}
                </div>

                {submitError && (
                  <div className="mt-3">
                    <InlineError error={submitError} />
                  </div>
                )}
                {savedMsg && (
                  <div className="mt-3">
                    <Callout tone="ok" title="Transmitted">
                      {savedMsg}
                    </Callout>
                  </div>
                )}

                <div className="mt-4 flex justify-end">
                  <Button type="submit" variant="primary" disabled={busy}>
                    {busy ? 'Sending…' : 'Transmit update'}
                  </Button>
                </div>
              </Card>
            </form>

            <Section title={`Recent ${AUDIENCE_LABEL[audience]} updates`}>
              <div className="space-y-2">
                {prevUpdates.slice(0, 5).map((u) => (
                  <Card key={u.id}>
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span className="font-medium text-fg">{u.byName}</span>
                      <span className="font-mono">{new Date(u.at).toLocaleTimeString()}</span>
                    </div>
                    <p className="mt-1 text-sm text-fg">{u.summary}</p>
                  </Card>
                ))}
              </div>
            </Section>
          </>
        )}
      </DataState>
    </div>
  );
}
