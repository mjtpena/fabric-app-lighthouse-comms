import { useMemo } from 'react';

import { useReducedMotion, useThemeColors } from '@x10/shared/ui';

import { AUDIENCE_LABEL, AUDIENCES, FATIGUE_H } from '../domain/config';
import type { IncidentSummary } from '../domain/rules';
import type { Audience } from '../model';

export type ChartLens = 'compliance' | 'severity' | 'audience' | 'fatigue' | 'age';

interface Props {
  summaries: IncidentSummary[];
  lens: ChartLens;
  audience: Audience;
  focusedId: string | null;
  onFocus: (id: string) => void;
}

const HEADLAND_POSITIONS = [
  { x: 210, y: 205 },
  { x: 430, y: 270 },
  { x: 640, y: 225 },
  { x: 320, y: 405 },
  { x: 560, y: 395 },
  { x: 760, y: 340 },
];

const SOUNDINGS = [
  { x: 110, y: 120, d: '14' },
  { x: 280, y: 115, d: '22' },
  { x: 495, y: 128, d: '31' },
  { x: 715, y: 118, d: '18' },
  { x: 140, y: 340, d: '27' },
  { x: 445, y: 365, d: '19' },
  { x: 785, y: 245, d: '24' },
  { x: 195, y: 485, d: '36' },
  { x: 520, y: 492, d: '29' },
  { x: 745, y: 470, d: '41' },
];

function formatMinutes(min: number): string {
  if (min === 0) return 'now';
  const abs = Math.abs(min);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const label = h > 0 ? `${h}h ${m}m` : `${m}m`;
  return min < 0 ? `${label} overdue` : `in ${label}`;
}

export function LighthouseChart({ summaries, lens, audience, focusedId, onFocus }: Props) {
  const reduced = useReducedMotion();
  const colors = useThemeColors();
  const isDark = colors.dark;

  const palette = useMemo(
    () =>
      isDark
        ? {
            seaTop: '#081222',
            seaBottom: '#0d1d35',
            contour: 'rgba(148, 179, 219, 0.14)',
            grid: 'rgba(148, 179, 219, 0.08)',
            land: '#13263f',
            landStroke: 'rgba(173, 203, 240, 0.28)',
            sounding: 'rgba(162, 189, 224, 0.42)',
            ink: '#e6eef8',
            muted: '#9ab1ce',
            beamWarm: '#f6c86b',
            beamSteady: '#7cc4fa',
            towerFill: '#dbe7f5',
            towerCold: '#52657d',
            shipHull: '#b8cce3',
            shipDrift: '#f59e0b',
            ringOk: '#60a5fa',
            ringWarn: '#f59e0b',
            ringBad: '#ef4444',
          }
        : {
            seaTop: '#e7f0f8',
            seaBottom: '#d8e6f3',
            contour: 'rgba(30, 58, 95, 0.14)',
            grid: 'rgba(30, 58, 95, 0.07)',
            land: '#f6f3ea',
            landStroke: 'rgba(51, 78, 104, 0.35)',
            sounding: 'rgba(42, 67, 101, 0.48)',
            ink: '#10243e',
            muted: '#4a607a',
            beamWarm: '#d97706',
            beamSteady: '#1d4ed8',
            towerFill: '#1e3a5f',
            towerCold: '#7c8ea3',
            shipHull: '#2b4c72',
            shipDrift: '#b45309',
            ringOk: '#1d4ed8',
            ringWarn: '#d97706',
            ringBad: '#b91c1c',
          },
    [isDark],
  );

  return (
    <div
      className="relative h-full w-full overflow-hidden select-none"
      data-testid="lighthouse-chart"
      aria-label="Lighthouse nautical chart of active major incidents"
    >
      <svg
        viewBox="0 0 920 560"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        role="img"
        aria-label="Nautical chart with incident lighthouses, keeper lamps, and stakeholder ships"
      >
        <defs>
          <linearGradient id="lc-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette.seaTop} />
            <stop offset="100%" stopColor={palette.seaBottom} />
          </linearGradient>
          <radialGradient id="lc-beam-steady" cx="0%" cy="50%" r="100%">
            <stop offset="0%" stopColor={palette.beamWarm} stopOpacity={isDark ? 0.52 : 0.36} />
            <stop offset="65%" stopColor={palette.beamSteady} stopOpacity={isDark ? 0.16 : 0.12} />
            <stop offset="100%" stopColor={palette.beamSteady} stopOpacity={0} />
          </radialGradient>
          <radialGradient id="lc-beam-grace" cx="0%" cy="50%" r="100%">
            <stop offset="0%" stopColor={palette.ringWarn} stopOpacity={isDark ? 0.45 : 0.3} />
            <stop offset="100%" stopColor={palette.ringWarn} stopOpacity={0} />
          </radialGradient>
        </defs>

        {/* Sea background */}
        <rect x="0" y="0" width="920" height="560" fill="url(#lc-sea)" />

        {/* Nautical lat/lon graticule */}
        {[120, 240, 360, 480, 600, 720, 840].map((x) => (
          <line key={`gx-${x}`} x1={x} y1={0} x2={x} y2={560} stroke={palette.grid} strokeWidth={1} />
        ))}
        {[110, 220, 330, 440].map((y) => (
          <line key={`gy-${y}`} x1={0} y1={y} x2={920} y2={y} stroke={palette.grid} strokeWidth={1} />
        ))}

        {/* Bathymetric contour lines */}
        <path
          d="M 40 260 C 180 180, 340 310, 500 240 C 660 170, 780 280, 900 210"
          fill="none"
          stroke={palette.contour}
          strokeWidth={1.2}
          strokeDasharray="6 6"
        />
        <path
          d="M 20 430 C 200 370, 380 460, 580 390 C 720 340, 820 420, 910 380"
          fill="none"
          stroke={palette.contour}
          strokeWidth={1.2}
          strokeDasharray="4 8"
        />

        {/* Stylized headland shoals beneath lighthouse positions */}
        <path
          d="M 145 215 Q 205 170 270 210 Q 245 245 180 242 Z"
          fill={palette.land}
          stroke={palette.landStroke}
          strokeWidth={1.2}
        />
        <path
          d="M 370 280 Q 430 238 492 276 Q 468 310 402 306 Z"
          fill={palette.land}
          stroke={palette.landStroke}
          strokeWidth={1.2}
        />
        <path
          d="M 582 232 Q 640 192 702 230 Q 680 262 612 260 Z"
          fill={palette.land}
          stroke={palette.landStroke}
          strokeWidth={1.2}
        />
        <path
          d="M 258 416 Q 320 376 382 414 Q 355 446 290 444 Z"
          fill={palette.land}
          stroke={palette.landStroke}
          strokeWidth={1.2}
        />

        {/* Soundings */}
        {SOUNDINGS.map((s) => (
          <text
            key={`${s.x}-${s.y}`}
            x={s.x}
            y={s.y}
            fill={palette.sounding}
            fontSize={10}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            {s.d}
          </text>
        ))}

        {/* Compass rose (top-left quiet corner) */}
        <g transform="translate(86, 86)" opacity={0.78}>
          <circle r={34} fill="none" stroke={palette.contour} strokeWidth={1.2} />
          <circle r={24} fill="none" stroke={palette.contour} strokeWidth={0.8} strokeDasharray="2 3" />
          <path d="M 0 -30 L 5 -6 L 0 -10 L -5 -6 Z" fill={palette.beamWarm} />
          <path d="M 0 30 L 4 6 L 0 10 L -4 6 Z" fill={palette.muted} opacity={0.5} />
          <path d="M 30 0 L 6 4 L 10 0 L 6 -4 Z" fill={palette.muted} opacity={0.5} />
          <path d="M -30 0 L -6 4 L -10 0 L -6 -4 Z" fill={palette.muted} opacity={0.5} />
          <text
            x={0}
            y={-37}
            textAnchor="middle"
            fill={palette.muted}
            fontSize={9}
            fontWeight={600}
            fontFamily="ui-monospace, monospace"
          >
            N
          </text>
        </g>

        {/* Incident Lighthouses */}
        {summaries.map((summary, idx) => {
          const pos = HEADLAND_POSITIONS[idx % HEADLAND_POSITIONS.length]!;
          const audStatus = summary.byAudience[audience];
          const isResolved = summary.incident.status === 'resolved';
          const isOverdue = audStatus.isOverdue;
          const isGrace = audStatus.inGrace;
          const isFocused = focusedId === summary.incident.id;

          const towerHeight =
            lens === 'severity'
              ? summary.incident.severity === 'sev1'
                ? 44
                : summary.incident.severity === 'sev2'
                  ? 34
                  : 26
              : 34;

          const ringColor = isResolved
            ? palette.muted
            : isOverdue
              ? palette.ringBad
              : isGrace
                ? palette.ringWarn
                : palette.ringOk;

          const beamAngle = -28 + idx * 14;
          const sweepDur = `${Math.max(4, Math.min(12, Math.round(audStatus.cadenceMin / 8)))}s`;

          return (
            <g
              key={summary.incident.id}
              transform={`translate(${pos.x}, ${pos.y})`}
              className="cursor-pointer"
              onClick={() => onFocus(summary.incident.id)}
              data-testid={`lighthouse-${summary.incident.id}`}
              role="button"
              tabIndex={0}
              aria-label={`${summary.incident.title}, ${summary.lightCharacteristic}, ${audStatus.compliancePct}% compliance`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onFocus(summary.incident.id);
                }
              }}
            >
              {/* Focus halo */}
              {isFocused && (
                <circle
                  cx={0}
                  cy={-towerHeight * 0.45}
                  r={46}
                  fill="none"
                  stroke={palette.beamWarm}
                  strokeWidth={2}
                  strokeDasharray="5 4"
                />
              )}

              {/* Lens range / compliance ring */}
              <circle
                cx={0}
                cy={-towerHeight * 0.45}
                r={lens === 'severity' && summary.incident.severity === 'sev1' ? 38 : 30}
                fill="none"
                stroke={ringColor}
                strokeWidth={lens === 'compliance' ? 2.5 : 1.3}
                strokeOpacity={isResolved ? 0.35 : 0.72}
              />

              {/* Sweeping beam (only when not resolved and not overdue) */}
              {!isResolved && !isOverdue && (
                <g transform={`translate(0, ${-towerHeight + 6}) rotate(${beamAngle})`}>
                  <path
                    d="M 0 0 L 125 -26 L 125 26 Z"
                    fill={isGrace ? 'url(#lc-beam-grace)' : 'url(#lc-beam-steady)'}
                  >
                    {!reduced && (
                      <animateTransform
                        attributeName="transform"
                        type="rotate"
                        values="-14 0 0; 14 0 0; -14 0 0"
                        dur={sweepDur}
                        repeatCount="indefinite"
                      />
                    )}
                  </path>
                </g>
              )}

              {/* Lighthouse tower */}
              <path
                d={`M -9 0 L -5 ${-towerHeight + 8} L 5 ${-towerHeight + 8} L 9 0 Z`}
                fill={isOverdue || isResolved ? palette.towerCold : palette.towerFill}
                stroke={palette.landStroke}
                strokeWidth={1}
              />
              {/* Lantern room */}
              <rect
                x={-5.5}
                y={-towerHeight + 1}
                width={11}
                height={7}
                rx={1.5}
                fill={isOverdue || isResolved ? palette.towerCold : palette.beamWarm}
              />
              {/* Roof cap */}
              <path
                d={`M -6.5 ${-towerHeight + 1} L 0 ${-towerHeight - 6} L 6.5 ${-towerHeight + 1} Z`}
                fill={palette.ink}
                opacity={0.75}
              />
              {/* Tower window (cold when overdue) */}
              <rect
                x={-1.8}
                y={-towerHeight * 0.48}
                width={3.6}
                height={6}
                rx={1}
                fill={isOverdue || isResolved ? palette.seaTop : palette.beamWarm}
              />

              {/* Keeper's lamps at tower foot (RoleClaims) */}
              {summary.activeClaims.map((claim, cIdx) => {
                const fatigued = summary.fatiguedClaims.some((f) => f.claim.id === claim.id);
                const lx = -16 + cIdx * 11;
                return (
                  <g key={claim.id} transform={`translate(${lx}, 9)`}>
                    <circle
                      r={lens === 'fatigue' && fatigued ? 5 : 3.5}
                      fill={fatigued ? palette.ringWarn : palette.beamWarm}
                      opacity={fatigued ? 0.55 : 0.95}
                      stroke={fatigued ? palette.ringBad : 'none'}
                      strokeWidth={fatigued ? 1.2 : 0}
                    />
                  </g>
                );
              })}

              {/* Stakeholder ships standing off the coast */}
              {AUDIENCES.map((aud, aIdx) => {
                const st = summary.byAudience[aud];
                const isSelectedAud = aud === audience;
                const drifting = !isResolved && st.isOverdue;
                const sx = 54 + aIdx * 24;
                const sy = 14 + (aIdx % 2) * 14 + (drifting ? 6 : 0);
                return (
                  <g
                    key={aud}
                    transform={`translate(${sx}, ${sy}) rotate(${drifting ? -12 : 0})`}
                    opacity={lens === 'audience' && !isSelectedAud ? 0.32 : 0.9}
                  >
                    {drifting && (
                      <line
                        x1={-12}
                        y1={0}
                        x2={-3}
                        y2={0}
                        stroke={palette.shipDrift}
                        strokeWidth={1}
                        strokeDasharray="2 2"
                      />
                    )}
                    <path
                      d="M -6 0 L 6 0 L 4 3.5 L -4 3.5 Z"
                      fill={drifting ? palette.shipDrift : palette.shipHull}
                    />
                    <line
                      x1={0}
                      y1={0}
                      x2={0}
                      y2={-6}
                      stroke={drifting ? palette.shipDrift : palette.shipHull}
                      strokeWidth={1.1}
                    />
                  </g>
                );
              })}

              {/* Nautical chart notation label */}
              <g transform="translate(18, -28)">
                <text
                  x={0}
                  y={0}
                  fill={palette.ink}
                  fontSize={11.5}
                  fontWeight={600}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {summary.lightCharacteristic}
                </text>
                <text
                  x={0}
                  y={14}
                  fill={palette.ink}
                  fontSize={11}
                  fontWeight={500}
                >
                  {summary.incident.title.length > 26
                    ? `${summary.incident.title.slice(0, 25)}…`
                    : summary.incident.title}
                </text>
                <text
                  x={0}
                  y={27}
                  fill={isOverdue ? palette.ringBad : palette.muted}
                  fontSize={10}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {lens === 'compliance' &&
                    `${AUDIENCE_LABEL[audience]} ${audStatus.compliancePct}% · ${isResolved ? 'resolved' : formatMinutes(audStatus.minutesRemaining)}`}
                  {lens === 'severity' &&
                    `${summary.incident.severity.toUpperCase()} · ${summary.incident.status}`}
                  {lens === 'audience' &&
                    `${AUDIENCE_LABEL[audience]}: ${isResolved ? 'resolved' : formatMinutes(audStatus.minutesRemaining)}`}
                  {lens === 'fatigue' &&
                    (summary.fatiguedClaims.length > 0
                      ? `${summary.fatiguedClaims.length} fatigued (>${FATIGUE_H}h)`
                      : `${summary.activeClaims.length} keepers on watch`)}
                  {lens === 'age' &&
                    `Age ${Math.floor(summary.ageMinutes / 60)}h ${summary.ageMinutes % 60}m`}
                </text>
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
