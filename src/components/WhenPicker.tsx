import { PARTS_OF_DAY, PART_LABEL, type PartOfDay } from '../domain/episodes';
import { Chips } from './Chips';

export interface When {
  date: string;
  partOfDay: PartOfDay | null;
}

const PART_OPTIONS = PARTS_OF_DAY.map((p) => ({ value: p, label: PART_LABEL[p] }));

/** Datum + grober Tagesabschnitt (keine Pflicht-Uhrzeit). */
export function WhenPicker({ value, onChange, label = 'Wann' }: { value: When; onChange: (w: When) => void; label?: string }) {
  return (
    <fieldset class="when">
      <legend>{label}</legend>
      <input
        type="date"
        class="input"
        value={value.date}
        aria-label={`${label}: Datum`}
        onInput={(e) => {
          const v = (e.currentTarget as HTMLInputElement).value;
          if (v) onChange({ ...value, date: v });
        }}
      />
      <Chips
        label={`${label}: Tagesabschnitt`}
        options={PART_OPTIONS}
        value={value.partOfDay}
        allowNone
        onChange={(p) => onChange({ ...value, partOfDay: p })}
      />
    </fieldset>
  );
}
