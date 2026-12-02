// Registre des tables synchronisables web → local (source de vérité = SQLite).
// Ordre = dépendances : parents avant enfants, pour une insertion locale sûre.

export type SyncTableDef = {
  /** Nom local (table SQLite côté desktop) */
  name: string;
  /** Modèle Prisma correspondant (source web) */
  model: string;
  /** Sync incrémentale (colonne updatedAt côté web) */
  incremental: boolean;
  /** Limite de lignes par page de pull */
  pageSize: number;
};

export const SYNC_TABLES: readonly SyncTableDef[] = [
  // Conversations clients (transit)
  { name: 'request', model: 'Request', incremental: true, pageSize: 500 },

  // Projets PCB complets — bacs de transit synchronisés vers la BDD locale
  { name: 'pcb_projects', model: 'PcbProject', incremental: true, pageSize: 200 },
  { name: 'pcb_requirements', model: 'PcbRequirement', incremental: true, pageSize: 1000 },
  { name: 'pcb_requirement_forms', model: 'RequirementForm', incremental: true, pageSize: 500 },
  {
    name: 'pcb_requirement_answers',
    model: 'RequirementAnswer',
    incremental: true,
    pageSize: 1000,
  },
  { name: 'pcb_components', model: 'PcbComponent', incremental: true, pageSize: 1000 },
  { name: 'pcb_pins', model: 'PcbPin', incremental: false, pageSize: 2000 },
  { name: 'pcb_nets', model: 'PcbNet', incremental: true, pageSize: 1000 },
  { name: 'pcb_proposals', model: 'PcbProposal', incremental: false, pageSize: 1000 },
  { name: 'pcb_validations', model: 'PcbValidation', incremental: false, pageSize: 1000 },
  { name: 'pcb_checkpoints', model: 'PcbCheckpoint', incremental: false, pageSize: 500 },
  { name: 'pcb_versions', model: 'PcbVersion', incremental: false, pageSize: 500 },
  { name: 'pcb_routing_attempts', model: 'PcbRoutingAttempt', incremental: false, pageSize: 500 },
  {
    name: 'pcb_wizard_validations',
    model: 'PcbWizardValidation',
    incremental: false,
    pageSize: 500,
  },

  // Catalogue composants (miroir historique + modèle normalisé)
  { name: 'components', model: 'ComponentCatalog', incremental: true, pageSize: 500 },
  { name: 'pcb_component_catalog', model: 'ComponentCatalog', incremental: true, pageSize: 500 },
  { name: 'pcb_component_prices', model: 'ComponentPrice', incremental: true, pageSize: 1000 },
];

export function getSyncTable(name: string): SyncTableDef | undefined {
  return SYNC_TABLES.find((table) => table.name === name);
}
