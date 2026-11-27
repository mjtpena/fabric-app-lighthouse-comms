import { Navigate, Route, Routes } from 'react-router-dom';

import { AppShell } from '@x10/shared/runtime';

import { AboutPage } from './pages/AboutPage';
import { ChartRoomPage } from './pages/ChartRoomPage';
import { CloseOutPage } from './pages/CloseOutPage';
import { HomePage } from './pages/HomePage';
import { LogbookPage } from './pages/LogbookPage';
import { SignalLampPage } from './pages/SignalLampPage';
import { WatchBillPage } from './pages/WatchBillPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<AppShell immersive><HomePage /></AppShell>} />
      <Route path="/signal-lamp" element={<AppShell><SignalLampPage /></AppShell>} />
      <Route path="/watch-bill" element={<AppShell><WatchBillPage /></AppShell>} />
      <Route path="/chart-room" element={<AppShell><ChartRoomPage /></AppShell>} />
      <Route path="/logbook" element={<AppShell><LogbookPage /></AppShell>} />
      <Route path="/close-out" element={<AppShell><CloseOutPage /></AppShell>} />
      <Route path="/about" element={<AppShell><AboutPage /></AppShell>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
