// Registre des tables synchronisables (web → local).
// Sync unidirectionnelle — pull uniquement. Namespace /api/desktop/sync/*.
// Refonte PCB-only : seules les tables Request et ComponentCatalog restent
// synchronisables ; le miroir local des tables pièces sera purgé en P5.

export type SyncTableDef = {
  /** Nom local (snake_case — table SQLite côté desktop) */
  name: string;
  /** Modèle Prisma correspondant (source web) */
  model: string;
  /** Sync incrémentale possible (colonne updatedAt côté web) */
  incremental: boolean;
  /** Limite de lignes par page de pull (pagination via skip côté client) */
  pageSize: number;
};

export const SYNC_TABLES: readonly SyncTableDef[] = [
  { name: 'request', model: 'Request', incremental: true, pageSize: 500 },
  { name: 'components', model: 'ComponentCatalog', incremental: true, pageSize: 500 },
];

export function getSyncTable(name: string): SyncTableDef | undefined {
  return SYNC_TABLES.find((table) => table.name === name);
}
