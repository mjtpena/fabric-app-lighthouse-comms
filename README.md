# Lighthouse Comms

Incident communications as a cadence: every active major incident is a lighthouse whose beam flashes at the required update interval per audience, roles are claimed once and rotated before fatigue, updates are linted for substance, and close-out requires a final customer message and a postmortem owner.

![Screenshot](apps/lighthouse-comms/docs/screenshot.png)


## This repository

```text
apps/lighthouse-comms/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & standard

During a major incident on a holiday skeleton shift, the fix often progresses while status updates go silent for hours, the commander doubles as scribe, and the status page repeats "investigating" in identical words. Lighthouse Comms supports ITIL 4 and SRE incident communication discipline with explicit per-audience cadences, a 5-minute grace window, 4-hour role fatigue limits, substance linting, and 5-business-day postmortem close-out.

## What it looks like

The home screen is a nautical chart (SVG) with soundings, bathymetric contours, and a compass rose. Each incident is a coastal lighthouse with its chart notation (e.g. `Fl(1) W 30m`), sweeping beam, keeper lamps at the tower foot, and stakeholder ships offshore that drift when their light goes dark. Five lenses (cadence compliance, severity, audience, role fatigue, age), View-as switching (Commander, Comms, Observer), Today panel, and an accessible Table view share the same domain calculations. Tools: **Signal lamp**, **Watch bill**, **Chart room**, **Logbook**, and **Close-out**.

## Prerequisites

- Microsoft Fabric Apps workload enabled on a Fabric capacity
- Workspace with Edit permission
- Node.js 20+

## Run locally

```bash
# At repo root
npm install

# Demo mode (seeded, with persona switcher)
cd apps/lighthouse-comms
npm run dev

# Fabric mode
npm run dev:fabric
```

## Deploy

```bash
cd apps/lighthouse-comms
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
npm run seed:fabric -- --admin-email you@org.com
```

## How it works

| Entity | Purpose | Row-level security |
| --- | --- | --- |
| `Incident` | Major incident record & postmortem close-out | `create`: `claims.sub == declaredBy`; `update`: `claims.sub == headSub` |
| `Update` | Immutable audience update | `create`: `claims.sub == bySub`; no update/delete |
| `RoleClaim` | Watch-bill role claim & release | `create`/`update`: `claims.sub == personSub` |

Pure rules in `src/domain/rules.ts` enforce cadence, 5-minute grace, separation of duties (commander cannot hold comms/scribe on SEV-1/SEV-2), 4-hour fatigue, substance lint, and 5-business-day close-out.

## Known limits

- Separation-of-duties and close-out validation are enforced in `src/domain/store.ts` and `src/domain/rules.ts` (beyond what Rayfin's row-policy DSL expresses).
- Supports the incident communication process; not legal or compliance advice.

## Later

- Webhook/Teams relay when a lighthouse light enters the 5-minute grace window.
- Automated postmortem ticket creation on close-out.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 8.9 – Lighthouse Comms

**Blurb:** Built with AI at Work on Microsoft Fabric Apps, Lighthouse Comms turns holiday major-incident updates into a visible nautical chart. Every incident is a coastal lighthouse flashing on its audience cadence—darken a tower and offshore stakeholder ships begin to drift. Keeper lamps dim past four hours to prompt role rotation, the Signal lamp lints customer updates for impact, action, and next-update time, and Close-out enforces a final message plus a postmortem owner within five business days.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
