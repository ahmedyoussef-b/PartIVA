/** Contrat unique de la base vectorielle, quel que soit le mode. */
export interface VectorEntry {
  id: string;
  content: string;
  embedding: number[];
  metadata?: Record<string, unknown>;
}

export interface VectorMatch {
  id: string;
  content: string;
  score: number;
  metadata: Record<string, unknown>;
}

export interface VectorStore {
  readonly kind: 'local' | 'web';
  upsert(entries: VectorEntry[]): Promise<void>;
  search(embedding: number[], topK?: number): Promise<VectorMatch[]>;
  count(): Promise<number>;
}
