import { BottomNav } from './components/BottomNav';
import { Toasts } from './components/Toasts';
import { UpdateBanner } from './components/UpdateBanner';
import { APP } from './config/app';
import { Home } from './screens/Home';
import { MigraineHome } from './screens/MigraineHome';
import { SettingsScreen } from './screens/Settings';
import { Upcoming } from './screens/Upcoming';
import { settings } from './state/app';
import { route } from './state/route';

export function App() {
  if (settings.value.migraineMode) {
    // Reduzierte Ansicht: keine Navigation, nur die sechs Aktionen.
    return (
      <div class="shell shell--migraine">
        <UpdateBanner />
        <main>
          <MigraineHome />
        </main>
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
        {route.value === 'journal' && <Upcoming which="journal" />}
        {route.value === 'zyklus' && <Upcoming which="zyklus" />}
        {route.value === 'insights' && <Upcoming which="insights" />}
        {route.value === 'einstellungen' && <SettingsScreen />}
      </main>
      <BottomNav />
      <Toasts />
    </div>
  );
}
