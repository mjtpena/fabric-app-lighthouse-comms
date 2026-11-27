/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  {
    sub: 'demo-head',
    name: 'Hannah Lindholm',
    email: 'hannah@example.com',
    isAdmin: true,
    role: 'Head of Service',
  },
  {
    sub: 'demo-commander',
    name: 'Devon Brooks',
    email: 'devon@example.com',
    isAdmin: false,
    role: 'Incident Commander',
  },
  {
    sub: 'demo-comms',
    name: 'Samira Chen',
    email: 'samira@example.com',
    isAdmin: false,
    role: 'Comms Lead',
  },
  {
    sub: 'demo-scribe',
    name: 'Toby Gallagher',
    email: 'toby@example.com',
    isAdmin: false,
    role: 'Scribe',
  },
  {
    sub: 'demo-stakeholder',
    name: 'Nadia Okafor',
    email: 'nadia@example.com',
    isAdmin: false,
    role: 'Stakeholder',
  },
];

export const config: AppConfig<Schema> = {
  appId: 'lighthouse-comms',
  title: 'Lighthouse Comms',
  tagline: 'Major-Incident Updates',
  accent: 'summit',
  logoPaths: [
    'M12 2L9 6h6l-3-4z',
    'M9.5 6h5v3h-5V6z',
    'M8.5 9h7l1.5 11H7L8.5 9z',
    'M5 20h14v2H5v-2z',
    'M15 7.5l6-2v4l-6-2z',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Chart', end: true },
    { to: '/signal-lamp', label: 'Signal lamp' },
    { to: '/watch-bill', label: 'Watch bill' },
    { to: '/chart-room', label: 'Chart room' },
    { to: '/logbook', label: 'Logbook' },
    { to: '/close-out', label: 'Close-out' },
    { to: '/about', label: 'About' },
  ],
};
