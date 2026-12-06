import { promises as fs } from 'node:fs';
import path from 'node:path';
import { findDuplicateRagDocument, findDuplicateByHash } from './store';
import { chunkMarkdownSmart } from './smart-chunk';
import type { RagCollection, RagDocumentMeta, RagDocumentType } from './types';
import { druRulesToMarkdown, parseKicadDru } from './kicad-dru';
import { looksLikeRst, rstToMarkdown } from './rst';
import { canonicalizeSourceUrl, chunkProfileFor, contentHash, evaluateQuality, isCollectionTypeCompatible, normalizeTags, CHUNKER_VERSION, PARSER_VERSION } from './quality';
import { prepareRagDocumentContent } from './prep';

const ROOT = process.cwd();

function slug(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'document';
}

function nowIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function cleanMdxMarkdown(input: string): string {
  let t = (input || '').replace(/\r\n/g, '\n');
  // YAML frontmatter
  t = t.replace(/^---\n[\s\S]*?\n---\n?/, '');
  // MDX/astro imports/exports
  t = t.replace(/^\s*(import|export)\s.+$/gm, '');
  // JSX components: remove self-closing and simple block tags but keep plain text content where possible
  t = t.replace(/<([A-Z][A-Za-z0-9]*)\b[^>]*\/>/g, '');
  t = t.replace(/<\/?([A-Z][A-Za-z0-9]*)(\b[^>]*)?>/g, '');
  // HTML comments
  t = t.replace(/<!--([\s\S]*?)-->/g, '');
  // collapse excessive blank lines
  t = t.replace(/\n{3,}/g, '\n\n').trim();
  return t;
}

function assertCollectionType(collection: RagCollection, type: RagDocumentType): void {
  const cdc: RagDocumentType[] = ['cdc_reference', 'project_case', 'product_pattern'];
  const spec: RagDocumentType[] = ['datasheet', 'application_note', 'rule', 'standard', 'correction'];
  const ok = (collection === 'rag_cdc' ? cdc : spec).includes(type);
  if (!ok) throw new Error(`document_type ${type} non autorisé pour ${collection}`);
}

export interface IngestInput {
  collection: RagCollection;
  module?: 'cdc' | 'spec' | 'design' | 'fab';
  document_type: RagDocumentType;
  title: string;
  content: string;
  function?: string;
  component?: string;
  context?: string;
  source?: string;
  source_url?: string;
  version?: string;
  tags?: string[];
  status?: 'draft' | 'reviewed' | 'active';
  dedupe?: 'skip' | 'allow';
}

export async function ingestRagDocument(input: IngestInput): Promise<{ meta: RagDocumentMeta; chunksCount: number; duplicate?: boolean; reason?: string; quality?: any }> {
  assertCollectionType(input.collection, input.document_type);
  const title = input.title.trim();
  const content = input.content.trim();
  if (!title) throw new Error('title requis');
  if (content.length < 40) throw new Error('content trop court (min 40 chars)');

  const canonicalUrl = canonicalizeSourceUrl(input.source_url?.trim() || undefined);
  const preHash = contentHash(content);
  const dedupe = input.dedupe ?? 'skip';
  if (dedupe === 'skip') {
    const existing = await findDuplicateRagDocument({
      collection: input.collection,
      source_url: canonicalUrl,
      title,
      document_type: input.document_type,
    });
    if (existing) return { meta: existing, chunksCount: 0, duplicate: true, reason: 'duplicate_meta' };
    const byHash = await findDuplicateByHash(input.collection, preHash);
    if (byHash) return { meta: byHash, chunksCount: 0, duplicate: true, reason: 'duplicate_hash' };
  }

  const id = `${input.collection}_${slug(input.component || input.function || title)}_${Date.now().toString(36)}`;
  const dir = path.join(ROOT, 'rag_data', input.collection, input.document_type);
  await fs.mkdir(dir, { recursive: true });

  const modulePrefix = input.module ? `${input.module}_` : '';
  const base = `${modulePrefix}${slug(title)}.${id.slice(-6)}`;
  const normalizedRel = path.posix.join('rag_data', input.collection, input.document_type, `${base}.md`);
  const metaRel = path.posix.join('rag_data', input.collection, input.document_type, `${base}.meta.json`);
  const chunksRel = path.posix.join('rag_data', input.collection, input.document_type, `${base}.chunks.json`);

  const meta: RagDocumentMeta = {
    id,
    collection: input.collection,
    module: input.module,
    document_type: input.document_type,
    title,
    function: input.function?.trim() || undefined,
    component: input.component?.trim() || undefined,
    context: input.context?.trim() || undefined,
    source: input.source?.trim() || canonicalUrl || 'manual',
    source_url: input.source_url?.trim() || undefined,
    canonical_url: canonicalUrl,
    content_hash: preHash,
    version: input.version?.trim() || '1.0',
    tags: normalizeTags(input.tags),
    updated_at: nowIsoDate(),
    fetched_at: new Date().toISOString(),
    status: input.status ?? 'draft',
    normalized_path: normalizedRel,
    parser_version: PARSER_VERSION,
    chunker_version: CHUNKER_VERSION,
    pipeline: { fetched: !!input.source_url, cleaned: true, chunked: false, saved: false, reviewed: (input.status === 'reviewed' || input.status === 'active') || false, indexed: false, smoke_tested: false },
  };

  const isDruSource = /\.(kicad_dru|dru)($|\?)/i.test(input.source_url || '');
  const ruleCount = (content.match(/\(rule\s+/g) || []).length;
  const looksLikeDru = (isDruSource || (ruleCount >= 3 && content.trim().startsWith('('))) && /\(constraint\s+/.test(content) && !/<html/i.test(content);
  const looksLikeRstContent = looksLikeRst(input.source_url, content);
  let normalizedBody = looksLikeRstContent ? rstToMarkdown(content) : content;
  let extraTags: string[] = [];
  if (looksLikeDru) {
    const parsed = parseKicadDru(content);
    if (parsed.rules.length > 0) {
      normalizedBody = druRulesToMarkdown(parsed, input.source_url || input.source || title);
      extraTags = ['kicad-dru', 'drc-rules'];
      if (parsed.errors.length > 0) {
        extraTags.push('dru-parse-warning');
      }
    }
  } else {
    const looksLikeMdx = /^---\s*\n[\s\S]*?\n---/.test(content) || /^import\s+/m.test(content) || /<[A-Z][A-Za-z0-9]*[\s/>]/.test(content);
    if (looksLikeMdx) normalizedBody = cleanMdxMarkdown(normalizedBody);
  }
  const mergedTags = normalizeTags([...(meta.tags || []), ...extraTags]);
  meta.tags = mergedTags;
  const md = `# ${title}\n\n${normalizedBody}\n`;
  meta.content_hash = contentHash(md);
  const quality = evaluateQuality(md, canonicalUrl || meta.source_url);
  meta.quality_score = quality.score;
  meta.quality_level = quality.level;
  meta.quality_issues = quality.issues;
  const profile = chunkProfileFor(meta.document_type, meta.module);
  const chunks = chunkMarkdownSmart(meta, md, profile);
  meta.pipeline = { ...(meta.pipeline || {}), chunked: true, cleaned: true };

  await fs.writeFile(path.join(ROOT, normalizedRel), md, 'utf8');
  await fs.writeFile(path.join(ROOT, metaRel), JSON.stringify({ ...meta, pipeline: { ...(meta.pipeline || {}), saved: true } }, null, 2), 'utf8');
  await fs.writeFile(path.join(ROOT, chunksRel), JSON.stringify(chunks, null, 2), 'utf8');

  return { meta: { ...meta, pipeline: { ...(meta.pipeline || {}), saved: true } }, chunksCount: chunks.length, quality };
}

function normalizeFetchUrl(url: string): string {
  const u = new URL(url);
  // GitHub blob -> raw
  if (u.hostname === 'github.com') {
    const parts = u.pathname.split('/').filter(Boolean);
    const blobIdx = parts.indexOf('blob');
    if (parts.length >= 5 && blobIdx === 2) {
      const [owner, repo, , ref, ...rest] = parts;
      return `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${rest.join('/')}`;
    }
  }
  return u.toString();
}

export async function fetchUrlAsText(url: string): Promise<{ title: string; content: string; source_url: string; prep?: any }> {
  const normalized = normalizeFetchUrl(url);
  const u = new URL(normalized);
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('URL http/https requise');
  const res = await fetch(u.toString(), {
    headers: { 'User-Agent': 'PartIVA-RAG-Ingest/1.0 (+local)' },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Fetch URL échoué: ${res.status}`);
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const isPdf = contentType.includes('application/pdf') || /\.pdf($|\?)/i.test(u.pathname);
  if (isPdf) {
    throw new Error('PDF détecté : extraction PDF automatique non activée. Copie/colle le texte extrait (ou fournis une version Markdown/HTML/texte).');
  }
  const raw = await res.text();
  const isCode = /\.(kicad_dru|dru|toml|md|mdx|txt|rst|json|ya?ml|py|sch|kicad_pcb|kicad_sch)$/i.test(u.pathname) || contentType.includes('text/plain') || contentType.includes('text/markdown') || contentType.includes('text/x-rst');
  let text = isCode ? raw : htmlToText(raw, contentType);
  if (looksLikeRst(u.toString(), text)) {
    text = rstToMarkdown(text);
  }
  const prepared = prepareRagDocumentContent({ content: text, source_url: u.toString(), contentTypeHint: contentType, titleHint: (!isCode ? extractTitle(raw) : null) || undefined });
  text = prepared.content;
  const title = prepared.titleHint || (!isCode ? extractTitle(raw) : null) || u.pathname.split('/').filter(Boolean).slice(-1)[0] || u.hostname;
  return { title: title.slice(0, 140), content: text.slice(0, 80000), source_url: u.toString(), prep: prepared.report };
}

function extractTitle(html: string): string | null {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!m) return null;
  return htmlToText(m[1] || '', 'text/html').trim() || null;
}

function htmlToText(input: string, contentType: string): string {
  if (contentType.includes('application/json')) {
    try { return JSON.stringify(JSON.parse(input), null, 2); } catch { return input; }
  }
  if (!contentType.includes('html') && !/<[a-z][\s\S]*>/i.test(input)) return input;
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h1|h2|h3|h4|tr|section|article)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
