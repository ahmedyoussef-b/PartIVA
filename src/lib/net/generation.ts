// LOT 5 / E.3-t — module logique "Generation" (frontiere nette, sans duplication).
// Les fonctions existantes restent dans nets-generation.ts ; ce module expose
// le point d'entree logique et les types pour le refactoring incremental.
export {
  describeComponent,
  buildNetsPrompt,
  generateNetsForComponents,
  NetsGenerationError,
} from '@/lib/pcb/nets-generation';
export type {
  NetSource,
  ScoredNet,
  NetsGenerationOptions,
  NetsGenerationResult,
} from '@/lib/pcb/nets-generation';
