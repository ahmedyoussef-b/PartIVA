/**
 * Sélecteur de la base vectorielle — aligné sur le mode BDD courant.
 * Une seule API (`vectorStore`) pour toute l'application.
 */
import { isWebDb } from '@/lib/db/mode';
import { localVectorStore } from './local';
import { webVectorStore } from './web';
import type { VectorStore } from './types';

export const vectorStore: VectorStore = isWebDb ? webVectorStore : localVectorStore;

export type { VectorEntry, VectorMatch, VectorStore } from './types';
