import { useCallback, useMemo, useState } from 'react';

import { useAsync } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Card,
  DataState,
  EmptyState,
  Field,
  PageHeader,
  Select,
  Timeline,
} from '@x10/shared/ui';

import { AUDIENCE_LABEL } from '../domain/config';
import { loadSnapshot } from '../domain/store';
import type { Schema } from '../model';

export function LogbookPage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadSnapshot(store), [store]);
  const state = useAsync(load, [load]);

  const incidents = state.data?.incidents ?? [];
  const [selectedId, setSelectedId] = useState('');
  const activeId = selectedId || incidents[0]?.id || '';
  const activeIncident = incidents.find((i) => i.id === activeId) ?? null;

  const entries = useMemo(() => {
    if (!state.data || !activeId) return [];
    const updates = state.data.updates
      .filter((u) => u.incidentId === activeId)
      .map((u) => ({
        id: `upd-${u.id}`,
        at: u.at,
        title: `${AUDIENCE_LABEL[u.audience]} update (${u.status})`,
        detail: `${u.byName}: ${u.summary}`,
      }));
    const claims = state.data.claims
      .filter((c) => c.incidentId === activeId)
      .map((c) => ({
        id: `rc-${c.id}`,
        at: c.takenAt,
        title: `Role claimed: ${c.role}`,
        detail: `${c.personName}${c.releasedAt ? ` (released ${new Date(c.releasedAt).toLocaleTimeString()})` : ' (active)'}`,
      }));
    return [...updates, ...claims].sort(
      (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
    );
  }, [state.data, activeId]);

  function exportMarkdown() {
    if (!activeIncident) return;
    const lines = [
      `# Incident Logbook: ${activeIncident.title}`,
      `- Severity: ${activeIncident.severity.toUpperCase()}`,
      `- Status: ${activeIncident.status}`,
      `- Services: ${activeIncident.services}`,
      `- Started: ${activeIncident.startedAt}`,
      '',
      '## Timeline',
      ...entries.map((e) => `- **${e.at}** — ${e.title}: ${e.detail}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `logbook-${activeIncident.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <PageHeader
        title="Logbook"
        subtitle="Chronological incident timeline and postmortem export"
        actions={
          <Button variant="secondary" onClick={exportMarkdown} disabled={!activeIncident}>
            Export Markdown
          </Button>
        }
      />

      <DataState
        state={state}
        isEmpty={(d) => d.incidents.length === 0}
        empty={<EmptyState title="No logbook entries">Declare an incident to start a logbook.</EmptyState>}
      >
        {() => (
          <Card>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-64 flex-1">
                <Field label="Incident" htmlFor="lb-incident">
                  <Select
                    id="lb-incident"
                    aria-label="Incident"
                    value={activeId}
                    onChange={(e) => setSelectedId(e.target.value)}
                  >
                    {incidents.map((inc) => (
                      <option key={inc.id} value={inc.id}>
                        {inc.severity.toUpperCase()} · {inc.title} ({inc.status})
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              {activeIncident && (
                <Badge tone={activeIncident.status === 'resolved' ? 'ok' : 'warn'}>
                  {activeIncident.status}
                </Badge>
              )}
            </div>

            <div className="mt-6">
              <Timeline
                items={entries.map((e) => ({
                  id: e.id,
                  title: e.title,
                  at: new Date(e.at).toLocaleString(),
                  detail: e.detail,
                }))}
              />
            </div>
          </Card>
        )}
      </DataState>
    </div>
  );
}
