import { prisma } from '@/lib/prisma';
import { SYNC_TABLES } from '@/lib/sync/tables';

import { purgeCutoff, purgeDelayHours } from '@/lib/sync/purge-policy';

export { purgeDelayHours, purgeCutoff };

const allowed = new Set(SYNC_TABLES.map((table) => table.name));

/** Marque comme synchronisées les lignes réellement écrites en BDD locale. */
export async function markSynced(table: string, ids: string[], at: Date): Promise<number> {
  if (!allowed.has(table)) throw new Error(`Table de sync inconnue : ${table}`);
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return 0;

  const where = { id: { in: unique } };
  const data = { syncedAt: at };
  switch (table) {
    case 'request':
      return (await prisma.request.updateMany({ where, data })).count;
    case 'pcb_projects':
      return (await prisma.pcbProject.updateMany({ where, data })).count;
    case 'pcb_requirements':
      return (await prisma.pcbRequirement.updateMany({ where, data })).count;
    case 'pcb_requirement_forms':
      return (await prisma.requirementForm.updateMany({ where, data })).count;
    case 'pcb_requirement_answers':
      return (await prisma.requirementAnswer.updateMany({ where, data })).count;
    case 'pcb_components':
      return (await prisma.pcbComponent.updateMany({ where, data })).count;
    case 'pcb_pins':
      return (await prisma.pcbPin.updateMany({ where, data })).count;
    case 'pcb_nets':
      return (await prisma.pcbNet.updateMany({ where, data })).count;
    case 'pcb_proposals':
      return (await prisma.pcbProposal.updateMany({ where, data })).count;
    case 'pcb_validations':
      return (await prisma.pcbValidation.updateMany({ where, data })).count;
    case 'pcb_checkpoints':
      return (await prisma.pcbCheckpoint.updateMany({ where, data })).count;
    case 'pcb_versions':
      return (await prisma.pcbVersion.updateMany({ where, data })).count;
    case 'pcb_routing_attempts':
      return (await prisma.pcbRoutingAttempt.updateMany({ where, data })).count;
    case 'pcb_wizard_validations':
      return (await prisma.pcbWizardValidation.updateMany({ where, data })).count;
    case 'components':
    case 'pcb_component_catalog':
      return (await prisma.componentCatalog.updateMany({ where, data })).count;
    case 'pcb_component_prices':
      return (await prisma.componentPrice.updateMany({ where, data })).count;
    default:
      throw new Error(`Table de sync non gérée : ${table}`);
  }
}

/** Ordre enfants avant parents : évite les contraintes de clé étrangère. */
const PURGE_ORDER = [
  'pcb_requirement_answers',
  'pcb_requirement_forms',
  'pcb_pins',
  'pcb_nets',
  'pcb_proposals',
  'pcb_validations',
  'pcb_checkpoints',
  'pcb_versions',
  'pcb_routing_attempts',
  'pcb_wizard_validations',
  'pcb_requirements',
  'pcb_components',
  'pcb_component_prices',
  'pcb_component_catalog',
  'request',
  'pcb_projects',
] as const;

/** Supprime uniquement les lignes synchronisées depuis plus du délai configuré. */
export async function purgeDue(now = new Date()): Promise<Record<string, number>> {
  const cutoff = purgeCutoff(now);
  const result: Record<string, number> = {};
  const where = { syncedAt: { lte: cutoff } };

  for (const table of PURGE_ORDER) {
    switch (table) {
      case 'pcb_requirement_answers':
        result[table] = (await prisma.requirementAnswer.deleteMany({ where })).count;
        break;
      case 'pcb_requirement_forms':
        result[table] = (await prisma.requirementForm.deleteMany({ where })).count;
        break;
      case 'pcb_pins':
        result[table] = (await prisma.pcbPin.deleteMany({ where })).count;
        break;
      case 'pcb_nets':
        result[table] = (await prisma.pcbNet.deleteMany({ where })).count;
        break;
      case 'pcb_proposals':
        result[table] = (await prisma.pcbProposal.deleteMany({ where })).count;
        break;
      case 'pcb_validations':
        result[table] = (await prisma.pcbValidation.deleteMany({ where })).count;
        break;
      case 'pcb_checkpoints':
        result[table] = (await prisma.pcbCheckpoint.deleteMany({ where })).count;
        break;
      case 'pcb_versions':
        result[table] = (await prisma.pcbVersion.deleteMany({ where })).count;
        break;
      case 'pcb_routing_attempts':
        result[table] = (await prisma.pcbRoutingAttempt.deleteMany({ where })).count;
        break;
      case 'pcb_wizard_validations':
        result[table] = (await prisma.pcbWizardValidation.deleteMany({ where })).count;
        break;
      case 'pcb_requirements':
        result[table] = (await prisma.pcbRequirement.deleteMany({ where })).count;
        break;
      case 'pcb_components':
        result[table] = (await prisma.pcbComponent.deleteMany({ where })).count;
        break;
      case 'pcb_component_prices':
        result[table] = (await prisma.componentPrice.deleteMany({ where })).count;
        break;
      case 'pcb_component_catalog':
        result[table] = (await prisma.componentCatalog.deleteMany({ where })).count;
        break;
      case 'request':
        result[table] = (await prisma.request.deleteMany({ where })).count;
        break;
      case 'pcb_projects':
        result[table] = (await prisma.pcbProject.deleteMany({ where })).count;
        break;
    }
  }
  return result;
}
