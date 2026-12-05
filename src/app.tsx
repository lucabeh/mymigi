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
