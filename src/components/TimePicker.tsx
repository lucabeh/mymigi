/** Datum + Uhrzeit (für Einnahmen). */
export interface DateTime {
  date: string;
  time: string; // 'HH:MM' oder '' (unbekannt)
}

export function TimePicker({ value, onChange, label = 'Einnahme' }: { value: DateTime; onChange: (v: DateTime) => void; label?: string }) {
  return (
    <fieldset class="when">
      <legend>{label}</legend>
      <div class="when__row">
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
        <input
          type="time"
          class="input"
          value={value.time}
          aria-label={`${label}: Uhrzeit`}
          onInput={(e) => onChange({ ...value, time: (e.currentTarget as HTMLInputElement).value })}
        />
      </div>
      <p class="muted small">Nach Mitternacht bleibt der Vortag eingestellt – der Tag wechselt erst um 4 Uhr.</p>
    </fieldset>
  );
}
