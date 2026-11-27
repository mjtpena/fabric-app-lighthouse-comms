import {
  Anchor,
  BookOpen,
  CheckCircle2,
  Compass,
  Info,
  Radio,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const navIcons: Record<string, ReactNode> = {
  '/': <Compass className="h-4 w-4" />,
  '/signal-lamp': <Radio className="h-4 w-4" />,
  '/watch-bill': <Users className="h-4 w-4" />,
  '/chart-room': <Anchor className="h-4 w-4" />,
  '/logbook': <BookOpen className="h-4 w-4" />,
  '/close-out': <CheckCircle2 className="h-4 w-4" />,
  '/about': <Info className="h-4 w-4" />,
};

const nav = config.nav.map((item) => ({
  ...item,
  icon: navIcons[item.to],
}));

mountApp({ ...config, nav }, <App />);
