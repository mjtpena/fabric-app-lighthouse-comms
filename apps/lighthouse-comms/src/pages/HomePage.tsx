import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAsync, usePolling } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  EmptyState,
  Legend,
  LensBar,
  SegmentedControl,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  useHotkeys,
  ViewAsSwitch,
  ViewToggle,
  type TodayItem,
} from '@x10/shared/ui';

import { AUDIENCE_LABEL, AUDIENCES, FATIGUE_H, SEVERITY_LABEL } from '../domain/config';
import { summarizeIncident } from '../domain/rules';
import { loadSnapshot } from '../domain/store';
import type { Audience, Schema } from '../model';
import { LighthouseChart, type ChartLens } from '../stage/LighthouseChart';

const LENSES: Array<{ id: ChartLens; label: string; key: string }> = [
  { id: 'compliance', label: 'Cadence compliance', key: '1' },
  { id: 'severity', label: 'Severity', key: '2' },
  { id: 'audience', label: 'Audience', key: '3' },
  { id: 'fatigue', label: 'Role fatigue', key: '4' },
  { id: 'age', label: 'Age', key: '5' },
];

const VIEW_AS_OPTIONS = [
  { id: 'commander', label: 'Commander' },
  { id: 'comms', label: 'Comms' },
  { id: 'observer', label: 'Observer' },
] as const;

type ViewRole = (typeof VIEW_AS_OPTIONS)[number]['id'];

function formatDueClock(minutesRemaining: number, resolved: boolean): string {
  if (resolved) return 'Resolved';
  const abs = Math.abs(minutesRemaining);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const span = h > 0 ? `${h}h ${m}m` : `${m}m`;
  return minutesRemaining < 0 ? `${span} overdue` : `in ${span}`;
}

export function HomePage() {
  const { store } = useApp<Schema>();
  const navigate = useNavigate();

  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<ChartLens>('compliance');
  const [audience, setAudience] = useState<Audience>('customers');
  const [viewRole, setViewRole] = useState<ViewRole>('commander');
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const load = useCallback(() => loadSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const nowMs = Date.now();

  const summaries = useMemo(() => {
    if (!state.data) return [];
    return state.data.incidents.map((inc) =>
      summarizeIncident(inc, state.data!.updates, state.data!.claims, nowMs, audience),
    );
  }, [state.data, nowMs, audience]);

  const activeCount = summaries.filter((s) => s.incident.status !== 'resolved').length;
  const overdueCount = summaries.filter((s) => s.byAudience[audience].isOverdue).length;

  const todayItems: TodayItem[] = useMemo(() => {
    const items: TodayItem[] = [];
    for (const s of summaries) {
      const aud = s.byAudience[audience];
      if (aud.isOverdue) {
        items.push({
          id: s.incident.id,
          title: s.incident.title,
          meta: `${AUDIENCE_LABEL[audience]} ${formatDueClock(aud.minutesRemaining, false)}`,
          severity: 'bad',
        });
      } else if (aud.isFirstUpdateClock && s.incident.status !== 'resolved') {
        items.push({
          id: s.incident.id,
          title: `First update: ${s.incident.title}`,
          meta: `Due ${formatDueClock(aud.minutesRemaining, false)}`,
          severity: 'warn',
        });
      } else if (s.fatiguedClaims.length > 0) {
        const f = s.fatiguedClaims[0]!;
        items.push({
          id: s.incident.id,
          title: `Fatigue risk: ${f.claim.personName}`,
          meta: `${f.claim.role} held ${f.hoursHeld.toFixed(1)}h (>${FATIGUE_H}h)`,
          severity: 'warn',
        });
      } else if (s.unfilledCoreRoles.length > 0) {
        items.push({
          id: s.incident.id,
          title: `Unfilled ${s.unfilledCoreRoles[0]} on ${s.incident.title}`,
          meta: `${SEVERITY_LABEL[s.incident.severity]} · ${s.activeClaims.length} on watch`,
          severity: 'warn',
        });
      } else if (s.missingPostmortem) {
        items.push({
          id: s.incident.id,
          title: `Missing postmortem: ${s.incident.title}`,
          meta: 'Assign owner & due date',
          severity: 'warn',
        });
      }
    }
    return items.slice(0, 5);
  }, [summaries, audience]);

  useHotkeys({
    '1': () => setLens('compliance'),
    '2': () => setLens('severity'),
    '3': () => setLens('audience'),
    '4': () => setLens('fatigue'),
    '5': () => setLens('age'),
    v: () =>
      setViewRole((prev) => {
        const idx = VIEW_AS_OPTIONS.findIndex((o) => o.id === prev);
        return VIEW_AS_OPTIONS[(idx + 1) % VIEW_AS_OPTIONS.length]!.id;
      }),
  });

  const focused = summaries.find((s) => s.incident.id === focusedId) ?? null;

  const legendItems = [
    { label: 'Steady beam (on cadence)', color: 'var(--accent-9)' },
    { label: 'Amber beam (5m grace)', color: '#d97706' },
    { label: 'Dark tower (overdue)', color: '#dc2626' },
    { label: 'Keeper lamps (role claims)', color: '#f6c86b' },
  ];

  return (
    <DataState
      state={state}
      isEmpty={(d) => d.incidents.length === 0}
      empty={<EmptyState title="All waters calm">No major incidents declared. Open Chart room to declare one.</EmptyState>}
    >
      {() => (
        <StagePage
          label="Lighthouse chart"
          view={view}
          title="The Lighthouse Chart"
          meta={`${activeCount} active · ${overdueCount} overdue (${AUDIENCE_LABEL[audience]})`}
          breadcrumb={[
            { label: 'Chart', onClick: () => setFocusedId(null) },
            ...(focused ? [{ label: focused.incident.title }] : []),
          ]}
          topRight={
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                label="Audience"
                value={audience}
                onChange={(v) => setAudience(v as Audience)}
                options={AUDIENCES.map((a) => ({ value: a, label: AUDIENCE_LABEL[a] }))}
              />
              <ViewToggle
                value={view}
                onChange={setView}
                stageLabel="Chart"
                listLabel="Table"
                glass={view === 'stage'}
              />
            </div>
          }
          lenses={
            <LensBar
              lenses={LENSES.map((l) => ({ value: l.id, label: l.label, key: l.key }))}
              value={lens}
              onChange={(id) => setLens(id as ChartLens)}
            />
          }
          legend={<Legend title="Chart key" items={legendItems} collapsible />}
          bottomRight={
            <ViewAsSwitch
              options={VIEW_AS_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
              value={viewRole}
              onChange={(v) => setViewRole(v as ViewRole)}
            />
          }
          side={
            <div className="flex flex-col gap-3">
              <TodayPanel
                bare
                items={todayItems}
                activeId={focusedId ?? undefined}
                onSelect={(item) => setFocusedId(item.id)}
              />
              {focused && (
                <div className="rounded-lg border border-border bg-surface/90 p-3 text-xs backdrop-blur">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-fg">{focused.lightCharacteristic}</span>
                    <Badge tone={focused.byAudience[audience].isOverdue ? 'bad' : 'ok'}>
                      {focused.byAudience[audience].compliancePct}% on time
                    </Badge>
                  </div>
                  <p className="mt-1 font-medium text-fg">{focused.incident.title}</p>
                  <p className="mt-0.5 text-muted">
                    Next {AUDIENCE_LABEL[audience]}:{' '}
                    <span className="font-mono">
                      {formatDueClock(
                        focused.byAudience[audience].minutesRemaining,
                        focused.incident.status === 'resolved',
                      )}
                    </span>
                  </p>
                  {viewRole !== 'observer' && focused.incident.status !== 'resolved' && (
                    <div className="mt-2 flex gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => navigate(`/signal-lamp?incident=${focused.incident.id}`)}
                      >
                        Send update
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/watch-bill?incident=${focused.incident.id}`)}
                      >
                        Watch bill
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          }
          sideCount={todayItems.length}
          stage={
            <div className="h-full w-full lg:w-[calc(100%-var(--side-w,0px))]">
              <LighthouseChart
                summaries={summaries}
                lens={lens}
                audience={audience}
                focusedId={focusedId}
                onFocus={(id) => setFocusedId(id)}
              />
            </div>
          }
          list={
            <div className="p-4 sm:p-6">
              <TableWrap>
                <Table data-testid="incident-table">
                  <thead>
                    <Tr>
                      <Th>Incident</Th>
                      <Th>Light</Th>
                      <Th>Severity</Th>
                      <Th>Status</Th>
                      <Th>Next {AUDIENCE_LABEL[audience]}</Th>
                      <Th numeric>Compliance</Th>
                      <Th numeric>Late</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {summaries.map((s) => {
                      const aud = s.byAudience[audience];
                      const resolved = s.incident.status === 'resolved';
                      return (
                        <Tr
                          key={s.incident.id}
                          className="cursor-pointer"
                          onClick={() => {
                            setFocusedId(s.incident.id);
                            setView('stage');
                          }}
                        >
                          <Td>
                            <div className="font-medium text-fg">{s.incident.title}</div>
                            <div className="text-xs text-muted">{s.incident.services}</div>
                          </Td>
                          <Td className="font-mono text-xs">{s.lightCharacteristic}</Td>
                          <Td>
                            <Badge tone={s.incident.severity === 'sev1' ? 'bad' : 'warn'}>
                              {SEVERITY_LABEL[s.incident.severity]}
                            </Badge>
                          </Td>
                          <Td>{s.incident.status}</Td>
                          <Td className="font-mono text-xs">
                            {formatDueClock(aud.minutesRemaining, resolved)}
                          </Td>
                          <Td numeric>{aud.compliancePct}%</Td>
                          <Td numeric>{aud.lateCount}</Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableWrap>
            </div>
          }
        />
      )}
    </DataState>
  );
}
