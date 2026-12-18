import type { RagCollection, RagDocumentType } from './types';

export type PontSourceType = 'markdown' | 'json' | 'text' | 'datasheet_fixture' | 'meta' | 'unknown';

export interface CollectedSource {
  id: string;
  path: string; // absolute or workspace-relative
  relativePath: string;
  sourceType: PontSourceType;
  contentHash: string;
  sizeBytes: number;
  collectedAt: string;
  provenance: {
    kind: 'local_file';
    locator: string;
    note?: string;
  };
}

export interface NormalizedChunk {
  id: string;
  section: string;
  content: string;
  tags: string[];
}

export interface NormalizedSource {
  source: CollectedSource;
  title: string;
  documentType: RagDocumentType | 'unknown';
  collectionHint: RagCollection | 'unknown';
  text: string;
  chunks: NormalizedChunk[];
  metadata: Record<string, unknown>;
  warnings: string[];
}

export interface ExtractedRuleCandidate {
  rule_key: string;
  name: string;
  category: string;
  description?: string;
  source: string;
  source_locator: string;
  verification_status: 'needs_review' | 'fixture';
}

export interface ExtractedReferenceCandidate {
  name: string;
  function?: string;
  context?: string;
  sourceUrl?: string;
  version?: string;
  status: 'active' | 'needs_review';
}

export interface EnrichedSource {
  normalized: NormalizedSource;
  rules: ExtractedRuleCandidate[];
  references: ExtractedReferenceCandidate[];
  components: Array<{ name: string; componentType?: string; source: string }>;
  enrichment: {
    status: 'ok' | 'partial';
    needs_review: string[];
  };
}

export interface RoutePlan {
  enriched: EnrichedSource;
  targets: {
    rag?: { collection: RagCollection; reason: string };
    prisma: {
      ruleCategories: string[];
      rules: ExtractedRuleCandidate[];
      cdcReferences: ExtractedReferenceCandidate[];
      componentCatalog: Array<{ name: string; componentType?: string; source: string }>;
      // RuleApplication/RuleValidation are runtime/application records; no invention.
      ruleApplications: never[];
      ruleValidations: never[];
    };
  };
}

export interface IndexReport {
  sourceId: string;
  ragIndexed: boolean;
  ragCollection?: RagCollection;
  dbIndexed: boolean;
  db: { ruleCategories: number; rules: number; cdcReferences: number; components: number; ruleApplications: 0; ruleValidations: 0 };
  artifacts: string[];
  warnings: string[];
}

export interface PontPipelineResult {
  ok: true;
  runId: string;
  collectedAt: string;
  options: { roots: string[]; dryRun: boolean; noNetwork: true };
  collected: CollectedSource[];
  normalized: Array<Pick<NormalizedSource, 'source' | 'title' | 'documentType' | 'collectionHint' | 'warnings'> & { chunkCount: number }>;
  enrichedSummary: { rules: number; references: number; components: number; needsReview: number };
  routedSummary: { rag: number; prismaRules: number; prismaRefs: number; prismaComponents: number };
  indexReports: IndexReport[];
  warnings: string[];
}
