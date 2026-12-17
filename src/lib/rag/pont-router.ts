import type { EnrichedSource, RoutePlan } from './pont-types';

export function routeSource(enriched: EnrichedSource): RoutePlan {
  const n = enriched.normalized;
  const ragCollection = n.collectionHint === 'rag_cdc' || n.collectionHint === 'rag_spec'
    ? n.collectionHint
    : undefined;

  // Route rules: only when extracted (deterministic) - no invention
  const rules = enriched.rules;

  // Route CDC references only for CDC-like docs
  const cdcReferences = enriched.references;

  // Route components only when extracted
  const componentCatalog = enriched.components;

  return {
    enriched,
    targets: {
      rag: ragCollection ? { collection: ragCollection, reason: 'collection_hint' } : undefined,
      prisma: {
        ruleCategories: Array.from(new Set(rules.map((r) => r.category).filter(Boolean))),
        rules,
        cdcReferences,
        componentCatalog,
        ruleApplications: [],
        ruleValidations: [],
      },
    },
  };
}
