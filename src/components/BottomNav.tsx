import { BookOpen, CalendarHeart, ChartLine, House, SlidersHorizontal, type LucideIcon } from 'lucide-preact';
import { go, route, type Route } from '../state/route';

const ITEMS: { r: Route; label: string; Icon: LucideIcon }[] = [
  { r: 'home', label: 'Home', Icon: House },
  { r: 'journal', label: 'Journal', Icon: BookOpen },
  { r: 'zyklus', label: 'Zyklus', Icon: CalendarHeart },
  { r: 'insights', label: 'Insights', Icon: ChartLine },
  { r: 'einstellungen', label: 'Einstellungen', Icon: SlidersHorizontal },
];

export function BottomNav() {
  return (
    <nav class="nav" aria-label="Hauptnavigation">
      {ITEMS.map(({ r, label, Icon }) => {
        const active = route.value === r;
        return (
          <button
            key={r}
            class={'nav__item' + (active ? ' is-active' : '')}
            aria-current={active ? 'page' : undefined}
            onClick={() => go(r)}
          >
            <Icon size={22} strokeWidth={1.6} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
