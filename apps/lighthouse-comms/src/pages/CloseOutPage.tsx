import { useCallback, useMemo, useState } from 'react';

import { useAsync } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Button,
  Callout,
  Card,
  DataState,
  EmptyState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Select,
  TextArea,
} from '@x10/shared/ui';

import { POSTMORTEM_MAX_BUSINESS_DAYS } from '../domain/config';
import { addBusinessDays } from '../domain/rules';
import { closeOutIncident, loadSnapshot } from '../domain/store';
import type { Schema } from '../model';

export function CloseOutPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const openIncidents = useMemo(
    () => (state.data?.incidents ?? []).filter((i) => i.status !== 'resolved'),
    [state.data],
  );

  const defaultDue = useMemo(
    () => addBusinessDays(new Date(), 3).toISOString().slice(0, 10),
    [],
  );

  const [incidentId, setIncidentId] = useState('');
  const [finalSummary, setFinalSummary] = useState('');
  const [postmortemOwner, setPostmortemOwner] = useState('');
  const [postmortemDue, setPostmortemDue] = useState(defaultDue);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeId = incidentId || openIncidents[0]?.id || '';

  async function handleCloseOut(e: React.FormEvent) {
    e.preventDefault();
    if (!me || !activeId) return;
    setError(null);
    setDoneMsg(null);
    setBusy(true);
    try {
      const updated = await closeOutIncident(store, me, {
        incidentId: activeId,
        finalSummary,
        postmortemOwner,
        postmortemDue: postmortemDue ? `${postmortemDue}T17:00:00.000Z` : '',
      });
      setFinalSummary('');
      setPostmortemOwner('');
      setDoneMsg(`Resolved "${updated.title}" with postmortem owner ${updated.postmortemOwner}.`);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to close out incident.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <PageHeader
        title="Close-out"
        subtitle={`Final customer update and postmortem assignment (due within ${POSTMORTEM_MAX_BUSINESS_DAYS} business days)`}
      />

      <DataState
        state={state}
        isEmpty={() => openIncidents.length === 0}
        empty={<EmptyState title="No open incidents to close">All declared incidents have been resolved.</EmptyState>}
      >
        {() => (
          <form onSubmit={handleCloseOut}>
            <Card>
              <div className="space-y-4">
                <Field label="Incident" htmlFor="co-incident">
                  <Select
                    id="co-incident"
                    aria-label="Incident"
                    value={activeId}
                    onChange={(e) => setIncidentId(e.target.value)}
                  >
                    {openIncidents.map((inc) => (
                      <option key={inc.id} value={inc.id}>
                        {inc.severity.toUpperCase()} · {inc.title}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label="Final customer update" htmlFor="co-summary">
                  <TextArea
                    id="co-summary"
                    aria-label="Final customer update"
                    rows={3}
                    placeholder="Confirm impact is resolved and describe the fix applied…"
                    value={finalSummary}
                    onChange={(e) => setFinalSummary(e.target.value)}
                  />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Postmortem owner" htmlFor="co-owner">
                    <Input
                      id="co-owner"
                      aria-label="Postmortem owner"
                      placeholder="e.g. Hannah Lindholm"
                      value={postmortemOwner}
                      onChange={(e) => setPostmortemOwner(e.target.value)}
                    />
                  </Field>

                  <Field label="Postmortem due date" htmlFor="co-due">
                    <Input
                      id="co-due"
                      aria-label="Postmortem due date"
                      type="date"
                      value={postmortemDue}
                      onChange={(e) => setPostmortemDue(e.target.value)}
                    />
                  </Field>
                </div>

                {error && (
                  <div data-testid="close-out-error">
                    <InlineError error={error} />
                  </div>
                )}
                {doneMsg && (
                  <Callout tone="ok" title="Incident resolved">
                    {doneMsg}
                  </Callout>
                )}

                <div className="flex justify-end">
                  <Button type="submit" variant="primary" disabled={busy}>
                    {busy ? 'Resolving…' : 'Resolve incident'}
                  </Button>
                </div>
              </div>
            </Card>
          </form>
        )}
      </DataState>
    </div>
  );
}
