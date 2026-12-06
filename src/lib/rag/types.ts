export type RagCollection = 'rag_cdc' | 'rag_spec';

export type RagDocumentType =
  | 'cdc_reference'
  | 'project_case'
  | 'product_pattern'
  | 'datasheet'
  | 'application_note'
  | 'rule'
  | 'standard'
  | 'correction';

export interface RagPipelineState {
  fetched?: boolean;
  cleaned?: boolean;
  chunked?: boolean;
  saved?: boolean;
  reviewed?: boolean;
  indexed?: boolean;
  smoke_tested?: boolean;
}

export interface RagSmokeTestResult {
  query: string;
  ok: boolean;
  top_score?: number;
  top_title?: string;
  top_chunk_id?: string;
}

export interface RagDocumentMeta {
  id: string;
  collection: RagCollection;
  /** Module fonctionnel PartIVA (aide au tri). La séparation RAG reste pilotée par collection. */
  module?: 'cdc' | 'spec' | 'design' | 'fab';
  document_type: RagDocumentType;
  title: string;
  function?: string;
  component?: string;
  context?: string;
  source?: string;
  source_url?: string;
  canonical_url?: string;
  content_hash?: string;
  version?: string;
  tags?: string[];
  updated_at: string;
  fetched_at?: string;
  status: 'draft' | 'reviewed' | 'active' | 'rejected';
  raw_path?: string;
  normalized_path: string;
  parser_version?: string;
  chunker_version?: string;
  quality_score?: number;
  quality_level?: 'low' | 'medium' | 'high';
  quality_issues?: string[];
  pipeline?: RagPipelineState;
  smoke_tests?: RagSmokeTestResult[];
  smoke_tested_at?: string;
}

export interface RagChunk {
  id: string;
  document_id: string;
  collection: RagCollection;
  module?: 'cdc' | 'spec' | 'design' | 'fab';
  section: string;
  content: string;
  tags?: string[];
  source_path: string;
}

export interface RagSearchHit {
  chunk: RagChunk;
  score: number;
  reason: string;
  document: RagDocumentMeta;
}

export interface RagSearchResult {
  ok: true;
  collection: RagCollection;
  query: string;
  hits: RagSearchHit[];
  contextText: string;
}
