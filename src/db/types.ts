/** Gemeinsame Felder aller Einträge. Fachliche Felder folgen ab Phase 2. */
export interface BaseRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  /** Soft-Delete: gesetzt = gelöscht (10 s rückgängig machbar). */
  deletedAt?: string | null;
  [field: string]: unknown;
}

export interface SettingRow {
  key: string;
  value: unknown;
}

export interface Snapshot {
  id: string;
  createdAt: string;
  reason: string;
  schemaVersion: number;
  tables: Record<string, unknown[]>;
}
