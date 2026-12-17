import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { RagCollection, RagDocumentType } from './types';
import type { CollectedSource, NormalizedSource, NormalizedChunk } from './pont-types';

function toPosix(p: string): string {
  return p.replace(/\\/g, '/');
}

function titleFromMarkdown(md: string, fallback: string): string {
  const m = md.match(/^#\s+(.+)$/m);
  return (m?.[1] || fallback).trim().slice(0, 120);
}

function guessDocType(source: CollectedSource, text: string): RagDocumentType | 'unknown' {
  const p = source.relativePath.toLowerCase();
  const t = text.toLowerCase();
  if (source.sourceType === 'datasheet_fixture' || p.includes('datasheet')) return 'datasheet';
  if (p.includes('standard') || t.includes('ipc-')) return 'standard';
  if (p.includes('rule') || t.includes('règle') || t.includes('rule_id')) return 'rule';
  if (p.includes('application_note') || p.includes('appnote')) return 'application_note';
  if (p.includes('cdc') || t.includes('cahier des charges')) return 'cdc_reference';
  if (p.includes('correction')) return 'correction';
  return 'unknown';
}

function guessCollection(source: CollectedSource, docType: RagDocumentType | 'unknown'): RagCollection | 'unknown' {
  const p = source.relativePath.toLowerCase();
  if (p.startsWith('rag_data/rag_cdc/') || p.includes('/rag_cdc/')) return 'rag_cdc';
  if (p.startsWith('rag_data/rag_spec/') || p.includes('/rag_spec/')) return 'rag_spec';
  if (source.sourceType === 'datasheet_fixture') return 'rag_spec';
  if (docType === 'cdc_reference' || docType === 'project_case') return 'rag_cdc';
  if (docType === 'datasheet' || docType === 'application_note' || docType === 'rule' || docType === 'standard') return 'rag_spec';
  return 'unknown';
}

function chunkText(sourceId: string, text: string): NormalizedChunk[] {
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  const lines = clean.split('\n');
  const chunks: NormalizedChunk[] = [];
  let section = 'intro';
  let buf: string[] = [];
  const flush = () => {
    const content = buf.join('\n').trim();
    if (content.length < 15) { buf = []; return; }
    chunks.push({
      id: `${sourceId}::${chunks.length + 1}`,
      section,
      content: content.slice(0, 1800),
      tags: [],
    });
    buf = [];
  };
  for (const line of lines) {
    const h = /^(#{1,3})\s+(.*)/.exec(line);
    if (h) {
      flush();
      section = (h[2] || '').trim().slice(0, 80) || section;
      continue;
    }
    buf.push(line);
    if (buf.join('\n').length > 1400) flush();
  }
  flush();
  return chunks.length > 0 ? chunks : [{ id: `${sourceId}::1`, section: 'document', content: clean.slice(0, 1800), tags: [] }];
}

export async function normalizeSource(source: CollectedSource): Promise<NormalizedSource> {
  const warnings: string[] = [];
  let text = '';
  let metadata: Record<string, unknown> = {};
  try {
    const raw = await fs.readFile(source.path, 'utf8');
    if (source.sourceType === 'json') {
      try {
        const parsed = JSON.parse(raw);
        metadata = typeof parsed === 'object' && parsed ? parsed as Record<string, unknown> : { value: parsed };
        text = JSON.stringify(parsed, null, 2);
      } catch (e) {
        warnings.push('json_parse_failed');
        text = raw;
      }
    } else {
      text = raw;
    }
  } catch (e) {
    warnings.push('read_failed');
  }

  const fallbackTitle = path.basename(source.relativePath);
  const title = source.sourceType === 'markdown' || source.sourceType === 'datasheet_fixture' || source.sourceType === 'text'
    ? titleFromMarkdown(text, fallbackTitle)
    : (typeof metadata.title === 'string' ? metadata.title : fallbackTitle);
  const documentType = guessDocType(source, text);
  const collectionHint = guessCollection(source, documentType);
  if (documentType === 'unknown') warnings.push('document_type_unknown');
  if (collectionHint === 'unknown') warnings.push('collection_unknown');

  const chunks = chunkText(source.id, text);
  if (chunks.length === 0) warnings.push('no_chunks');

  return {
    source,
    title,
    documentType,
    collectionHint,
    text,
    chunks,
    metadata,
    warnings,
  };
}
