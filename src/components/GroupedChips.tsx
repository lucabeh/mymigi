import type { CatalogItem, Group } from '../domain/tracking';
import { grouped } from '../domain/tracking';

/** Chips nach Themen gruppiert und farblich markiert (Symptome und Selbsthilfe sehen gleich aus). */
export function GroupedChips({
  items,
  groups,
  table,
  isOn,
  onTap,
  large,
}: {
  items: CatalogItem[];
  groups: Group[];
  table: 'symptoms' | 'reliefMeasures';
  isOn?: (id: string) => boolean;
  onTap: (item: CatalogItem) => void;
  large?: boolean;
}) {
  return (
    <div class="gchips">
      {grouped(items, groups, table).map(({ group, items }) => (
        <div key={group.id} class={`gchips__group g-${group.id}`}>
          <p class="gchips__label">{group.label}</p>
          <div class={'chips' + (large ? ' chips--large' : '')}>
            {items.map((c) => {
              const on = isOn?.(c.id) ?? false;
              return (
                <button key={c.id} type="button" class={'chip gchip' + (on ? ' is-on' : '')} aria-pressed={isOn ? on : undefined} onClick={() => onTap(c)}>
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
