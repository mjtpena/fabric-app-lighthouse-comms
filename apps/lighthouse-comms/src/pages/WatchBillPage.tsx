import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { useAsync, usePolling } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Card,
  DataState,
  EmptyState,
  Field,
  InlineError,
  PageHeader,
  Select,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { FATIGUE_H, ROLE_LABEL, ROLES } from '../domain/config';
import { claimFatigueHours, isClaimFatigued } from '../domain/rules';
import { claimRole, loadSnapshot, releaseRole } from '../domain/store';
import type { IncidentRole, Schema } from '../model';

export function WatchBillPage() {
  const { store, me } = useApp<Schema>();
  const [params] = useSearchParams();

  const load = useCallback(() => loadSnapshot(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const openIncidents = useMemo(
    () =>
      (state.data?.incidents ?? [])
        .filter((i) => i.status !== 'resolved')
        .sort((a, b) => a.severity.localeCompare(b.severity)),
    [state.data],
  );

  const [incidentId, setIncidentId] = useState(params.get('incident') ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busyRole, setBusyRole] = useState<string | null>(null);

  const activeIncidentId = incidentId || openIncidents[0]?.id || '';
  const nowMs = Date.now();

  const activeClaims = useMemo(() => {
    if (!state.data || !activeIncidentId) return [];
    return state.data.claims.filter((c) => c.incidentId === activeIncidentId && !c.releasedAt);
  }, [state.data, activeIncidentId]);

  async function handleClaim(role: IncidentRole) {
    if (!me || !activeIncidentId) return;
    setError(null);
    setBusyRole(role);
    try {
      await claimRole(store, me, { incidentId: activeIncidentId, role });
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to claim role.');
    } finally {
      setBusyRole(null);
    }
  }

  async function handleRelease(claimId: string) {
    if (!me) return;
    setError(null);
    setBusyRole(claimId);
    try {
      await releaseRole(store, me, claimId);
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to release role.');
    } finally {
      setBusyRole(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <PageHeader title="Watch bill" subtitle="Claim, release, and rotate incident roles before fatigue" />

      <DataState
        state={state}
        isEmpty={() => openIncidents.length === 0}
        empty={<EmptyState title="No open incidents">No active watch bills right now.</EmptyState>}
      >
        {() => (
          <Card>
            <Field label="Incident" htmlFor="wb-incident">
              <Select
                id="wb-incident"
                aria-label="Incident"
                value={activeIncidentId}
                onChange={(e) => {
                  setIncidentId(e.target.value);
                  setError(null);
                }}
              >
                {openIncidents.map((inc) => (
                  <option key={inc.id} value={inc.id}>
                    {inc.severity.toUpperCase()} · {inc.title}
                  </option>
                ))}
              </Select>
            </Field>

            {error && (
              <div className="mt-3" data-testid="watch-bill-error">
                <InlineError error={error} />
              </div>
            )}

            <div className="mt-4">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Role</Th>
                      <Th>Current keeper</Th>
                      <Th numeric>Hours held</Th>
                      <Th>Status</Th>
                      <Th>Action</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {ROLES.map((role) => {
                      const claim = activeClaims.find((c) => c.role === role);
                      const hours = claim ? claimFatigueHours(claim, nowMs) : 0;
                      const fatigued = claim ? isClaimFatigued(claim, nowMs) : false;
                      const canRelease =
                        claim && me && (claim.personSub === me.sub || me.isAdmin);
                      return (
                        <Tr key={role}>
                          <Td className="font-medium text-fg">{ROLE_LABEL[role]}</Td>
                          <Td>{claim ? claim.personName : <span className="text-muted">Unfilled</span>}</Td>
                          <Td numeric>{claim ? `${hours.toFixed(1)}h` : '—'}</Td>
                          <Td>
                            {!claim ? (
                              <Badge tone="warn">Unfilled</Badge>
                            ) : fatigued ? (
                              <Badge tone="bad">Fatigue risk (&gt;{FATIGUE_H}h)</Badge>
                            ) : (
                              <Badge tone="ok">On watch</Badge>
                            )}
                          </Td>
                          <Td>
                            {!claim ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={busyRole === role}
                                onClick={() => handleClaim(role)}
                              >
                                Claim {ROLE_LABEL[role]}
                              </Button>
                            ) : canRelease ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={busyRole === claim.id}
                                onClick={() => handleRelease(claim.id)}
                              >
                                Release
                              </Button>
                            ) : (
                              <span className="text-xs text-muted">Held</span>
                            )}
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableWrap>
            </div>
          </Card>
        )}
      </DataState>
    </div>
  );
}
