/**
 * Ruhige, bodenständige Sätze – keine Heilsversprechen, keine Schuld.
 * Eigene Sätze kommen in den Einstellungen dazu.
 */
export const DEFAULT_AFFIRMATIONS: string[] = [
  'Ich darf heute langsam sein.',
  'Mein Körper arbeitet für mich, nicht gegen mich.',
  'Pausen sind kein Luxus, sondern Teil meines Tages.',
  'Ich muss heute nichts beweisen.',
  'Ein schwerer Tag ist kein verlorener Tag.',
  'Ich höre auf meine Signale, bevor sie laut werden.',
  'Ich darf Nein sagen, um Ja zu mir zu sagen.',
  'Ruhe ist auch eine Form von Fortschritt.',
  'Ich bin mehr als meine Migräne.',
  'Ich atme ein, ich atme aus. Das reicht für diesen Moment.',
  'Was ich heute schaffe, ist genug.',
  'Ich kümmere mich um mich, so gut ich gerade kann.',
  'Ich darf um Hilfe bitten.',
  'Mein Wert hängt nicht von meiner Leistung ab.',
  'Ich lerne meinen Körper jeden Tag ein bisschen besser kennen.',
  'Auch kleine Schritte bringen mich weiter.',
  'Ich gönne mir einen Moment Stille.',
  'Heute begegne ich mir freundlich.',
  'Ich darf Pläne ändern, wenn mein Körper es braucht.',
  'Schmerz ist ein Teil meines Tages, nicht mein ganzer Tag.',
  'Ich bin geduldig mit mir.',
  'Ein Glas Wasser, ein tiefer Atemzug, ein kurzer Blick aus dem Fenster.',
  'Ich vertraue darauf, dass es auch wieder leichter wird.',
  'Ich nehme mir Raum, ohne mich zu entschuldigen.',
  'Ich bin heute für mich da.',
  'Weniger ist heute mehr.',
  'Ich darf stolz auf mich sein – auch für das Durchhalten.',
  'Meine Grenzen schützen mich.',
  'Ich lasse los, was heute nicht meins ist.',
  'Morgen ist ein neuer Tag – und heute ist auch okay.',
];

/** Satz des Tages: stabil für einen Tag, `offset` blättert weiter. */
export function affirmationFor(list: string[], day: string, offset = 0): string | null {
  if (!list.length) return null;
  const n = day.split('-').reduce((a, x) => a * 31 + Number(x), 7);
  return list[(((n + offset) % list.length) + list.length) % list.length];
}
