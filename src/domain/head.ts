/** Schmerzorte für die Kopfkarte. Links/rechts immer aus ihrer eigenen Sicht. */
export type HeadView = 'front' | 'back';

export interface Region {
  id: string;
  label: string;
  view: HeadView;
  side: 'left' | 'right' | 'center';
}

export const REGIONS: Region[] = [
  { id: 'top', label: 'Oberkopf', view: 'front', side: 'center' },
  { id: 'forehead_l', label: 'Stirn links', view: 'front', side: 'left' },
  { id: 'forehead_c', label: 'Stirn Mitte', view: 'front', side: 'center' },
  { id: 'forehead_r', label: 'Stirn rechts', view: 'front', side: 'right' },
  { id: 'temple_l', label: 'Schläfe links', view: 'front', side: 'left' },
  { id: 'temple_r', label: 'Schläfe rechts', view: 'front', side: 'right' },
  { id: 'eye_l', label: 'Auge links / dahinter', view: 'front', side: 'left' },
  { id: 'eye_r', label: 'Auge rechts / dahinter', view: 'front', side: 'right' },
  { id: 'jaw_l', label: 'Kiefer links', view: 'front', side: 'left' },
  { id: 'jaw_r', label: 'Kiefer rechts', view: 'front', side: 'right' },
  { id: 'occiput_l', label: 'Hinterkopf links', view: 'back', side: 'left' },
  { id: 'occiput_r', label: 'Hinterkopf rechts', view: 'back', side: 'right' },
  { id: 'neck_l', label: 'Nacken links', view: 'back', side: 'left' },
  { id: 'neck_r', label: 'Nacken rechts', view: 'back', side: 'right' },
  { id: 'shoulder_l', label: 'Schulter links', view: 'back', side: 'left' },
  { id: 'shoulder_r', label: 'Schulter rechts', view: 'back', side: 'right' },
];

const BY_ID = new Map(REGIONS.map((r) => [r.id, r]));
export const regionLabel = (id: string) => BY_ID.get(id)?.label ?? id;

export type Sidedness = 'links' | 'rechts' | 'beidseitig' | 'mittig';

/** Seite aus der Auswahl ableiten – muss nicht extra angegeben werden. */
export function sidedness(ids: string[]): Sidedness | null {
  const sides = new Set(ids.map((id) => BY_ID.get(id)?.side).filter(Boolean));
  if (!sides.size) return null;
  if (sides.has('left') && sides.has('right')) return 'beidseitig';
  if (sides.has('left')) return 'links';
  if (sides.has('right')) return 'rechts';
  return 'mittig';
}

/** Kurztext, z. B. „Schläfe rechts, Nacken rechts · rechtsseitig“ */
export function locationSummary(ids: string[] | undefined): string {
  if (!ids?.length) return '';
  const order = new Map(REGIONS.map((r, i) => [r.id, i]));
  const names = [...ids].sort((a, b) => (order.get(a) ?? 99) - (order.get(b) ?? 99)).map(regionLabel);
  const s = sidedness(ids);
  const side = s === 'links' ? 'linksseitig' : s === 'rechts' ? 'rechtsseitig' : s === 'beidseitig' ? 'beidseitig' : '';
  return names.join(', ') + (side ? ` · ${side}` : '');
}
