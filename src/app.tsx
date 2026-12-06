import { BottomNav } from './components/BottomNav';
import { Toasts } from './components/Toasts';
import { UpdateBanner } from './components/UpdateBanner';
import { APP } from './config/app';
import { Home } from './screens/Home';
import { MigraineHome } from './screens/MigraineHome';
import { SettingsScreen } from './screens/Settings';
import { Upcoming } from './screens/Upcoming';
import { Journal } from './screens/Journal';
import { SheetHost } from './flows/Sheets';
import { applyMode, settings } from './state/app';
import { sleeps } from './state/sleep';
import { openSession } from './domain/sleep';
import { NightHome } from './screens/NightHome';
import { useEffect } from 'preact/hooks';
import { locked } from './state/lock';
import { LockScreen } from './screens/LockScreen';
import { route } from './state/route';

export function App() {
  const night = settings.value.migraineMode ? null : openSession(sleeps.value, new Date());
  const mode = settings.value.migraineMode ? 'migraine' : night ? 'night' : 'day';
  useEffect(() => applyMode(mode), [mode]);

  if (locked.value && settings.value.lock) {
    // Gesperrt: nichts von den Daten rendern
    return (
      <div class="shell shell--lock">
        <LockScreen />
      </div>
    );
  }

  if (night) {
    // Nachts: nur aufstehen oder Migräne – keine Navigation.
    return (
      <div class="shell shell--night">
        <UpdateBanner />
        <main>
          <NightHome session={night} />
        </main>
        <SheetHost />
        <Toasts />
      </div>
    );
  }
  if (settings.value.migraineMode) {
    // Reduzierte Ansicht: keine Navigation, nur die sechs Aktionen.
    return (
      <div class="shell shell--migraine">
        <UpdateBanner />
        <main>
          <MigraineHome />
        </main>
        <SheetHost />
        <Toasts />
      </div>
    );
  }
  return (
    <div class="shell">
      <aside class="brand" aria-hidden="true">
        {APP.name}
      </aside>
      <UpdateBanner />
      <main>
        {route.value === 'home' && <Home />}
        {route.value === 'journal' && <Journal />}
        {route.value === 'zyklus' && <Upcoming which="zyklus" />}
        {route.value === 'insights' && <Upcoming which="insights" />}
        {route.value === 'einstellungen' && <SettingsScreen />}
      </main>
      <BottomNav />
      <SheetHost />
      <Toasts />
    </div>
  );
}
