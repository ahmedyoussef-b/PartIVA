import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  findDuplicateRagDocument,
  findDuplicateByHash,
  findDuplicateByNormalizedTitleOverlap,
} from './store';
import { chunkMarkdownSmart } from './smart-chunk';
import type { RagCollection, RagDocumentMeta, RagDocumentType } from './types';
import { druRulesToMarkdown, parseKicadDru } from './kicad-dru';
import { looksLikeRst, rstToMarkdown } from './rst';
import {
  canonicalizeSourceUrl,
  chunkProfileFor,
  contentHash,
  evaluateQuality,
  normalizeTags,
  CHUNKER_VERSION,
  PARSER_VERSION,
} from './quality';
import { prepareRagDocumentContent } from './prep';
import type { PrepReport } from './prep';

const ROOT = process.cwd();

function slug(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'document'
  );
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
  const spec: RagDocumentType[] = [
    'datasheet',
    'application_note',
    'rule',
    'standard',
    'correction',
  ];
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

export async function ingestRagDocument(input: IngestInput): Promise<{
  meta: RagDocumentMeta;
  chunksCount: number;
  duplicate?: boolean;
  reason?: string;
  quality?: ReturnType<typeof evaluateQuality>;
}> {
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
    if (existing)
      return { meta: existing, chunksCount: 0, duplicate: true, reason: 'duplicate_meta' };
    const byHash = await findDuplicateByHash(input.collection, preHash);
    if (byHash) return { meta: byHash, chunksCount: 0, duplicate: true, reason: 'duplicate_hash' };
    const byTitleOverlap = await findDuplicateByNormalizedTitleOverlap({
      collection: input.collection,
      document_type: input.document_type,
      title,
      content,
      source_url: canonicalUrl,
    });
    if (byTitleOverlap)
      return {
        meta: byTitleOverlap,
        chunksCount: 0,
        duplicate: true,
        reason: 'duplicate_title_overlap',
      };
  }

  const id = `${input.collection}_${slug(input.component || input.function || title)}_${Date.now().toString(36)}`;
  const dir = path.join(ROOT, 'rag_data', input.collection, input.document_type);
  await fs.mkdir(dir, { recursive: true });

  const modulePrefix = input.module ? `${input.module}_` : '';
  const base = `${modulePrefix}${slug(title)}.${id.slice(-6)}`;
  const normalizedRel = path.posix.join(
    'rag_data',
    input.collection,
    input.document_type,
    `${base}.md`,
  );
  const metaRel = path.posix.join(
    'rag_data',
    input.collection,
    input.document_type,
    `${base}.meta.json`,
  );
  const chunksRel = path.posix.join(
    'rag_data',
    input.collection,
    input.document_type,
    `${base}.chunks.json`,
  );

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
    pipeline: {
      fetched: !!input.source_url,
      cleaned: true,
      chunked: false,
      saved: false,
      reviewed: input.status === 'reviewed' || input.status === 'active' || false,
      indexed: false,
      smoke_tested: false,
    },
  };

  const isDruSource = /\.(kicad_dru|dru)($|\?)/i.test(input.source_url || '');
  const ruleCount = (content.match(/\(rule\s+/g) || []).length;
  const looksLikeDru =
    (isDruSource || (ruleCount >= 3 && content.trim().startsWith('('))) &&
    /\(constraint\s+/.test(content) &&
    !/<html/i.test(content);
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
    const looksLikeMdx =
      /^---\s*\n[\s\S]*?\n---/.test(content) ||
      /^import\s+/m.test(content) ||
      /<[A-Z][A-Za-z0-9]*[\s/>]/.test(content);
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
  await fs.writeFile(
    path.join(ROOT, metaRel),
    JSON.stringify({ ...meta, pipeline: { ...(meta.pipeline || {}), saved: true } }, null, 2),
    'utf8',
  );
  await fs.writeFile(path.join(ROOT, chunksRel), JSON.stringify(chunks, null, 2), 'utf8');

  return {
    meta: { ...meta, pipeline: { ...(meta.pipeline || {}), saved: true } },
    chunksCount: chunks.length,
    quality,
  };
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

async function extractPdfText(buffer: Buffer): Promise<string> {
  // pdf-parse v2 expects DOMMatrix in some environments; provide a minimal polyfill for Node.
  const g = globalThis as unknown as Record<string, unknown>;
  if (typeof g.DOMMatrix === 'undefined') {
    g.DOMMatrix = class DOMMatrix {
      a = 1;
      b = 0;
      c = 0;
      d = 1;
      e = 0;
      f = 0;
      m11 = 1;
      m12 = 0;
      m13 = 0;
      m14 = 0;
      m21 = 0;
      m22 = 1;
      m23 = 0;
      m24 = 0;
      m31 = 0;
      m32 = 0;
      m33 = 1;
      m34 = 0;
      m41 = 0;
      m42 = 0;
      m43 = 0;
      m44 = 1;
      is2D = true;
      isIdentity = true;
      constructor() {}
    };
  }

  // Prefer pdfjs-dist directly. In Node/Next, disable worker to avoid Turbopack worker bundling issues.
  try {
    const pdfjs = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as {
      getDocument: (src: unknown) => {
        promise: Promise<{
          numPages: number;
          getPage: (
            n: number,
          ) => Promise<{ getTextContent: () => Promise<{ items?: Array<{ str?: string }> }> }>;
          destroy?: () => Promise<void>;
        }>;
      };
      GlobalWorkerOptions?: { workerSrc?: string; workerPort?: unknown };
    };
    if (pdfjs?.GlobalWorkerOptions) {
      pdfjs.GlobalWorkerOptions.workerSrc = '';
      try {
        pdfjs.GlobalWorkerOptions.workerPort = null;
      } catch {
        /* ignore */
      }
    }
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      disableWorker: true,
      isEvalSupported: false,
      useSystemFonts: true,
      disableFontFace: true,
      verbosity: 0,
    } as unknown as Parameters<typeof pdfjs.getDocument>[0]);
    const doc = await loadingTask.promise;
    try {
      const parts: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        const strings = (content.items || []).map((it) => it?.str || '').filter(Boolean);
        if (strings.length) parts.push(strings.join(' '));
      }
      const txt = parts.join('\n\n').replace(/\r\n/g, '\n').trim();
      if (txt) {
        console.info(`[RAG][PREP] PDF extracted (no worker): ${txt.length} chars`);
        return txt;
      }
    } finally {
      try {
        await doc.destroy?.();
      } catch {
        /* ignore */
      }
    }
  } catch (e2) {
    console.warn('[RAG][PREP] pdfjs-dist failed:', e2 instanceof Error ? e2.message : e2);
  }

  // Fallback to pdf-parse (works in plain Node/tsx; may fail in Next bundler).
  try {
    const mod = (await import('pdf-parse')) as unknown as Record<string, unknown>;
    type PdfParseCtor = new (o: {
      data: Buffer;
      disableWorker?: boolean;
      isEvalSupported?: boolean;
    }) => { getText: () => Promise<{ text?: string }>; destroy?: () => Promise<void> };
    const def = mod.default as unknown;
    const PDFParse =
      (mod.PDFParse as PdfParseCtor | undefined) ||
      (def as { PDFParse?: PdfParseCtor } | undefined)?.PDFParse ||
      (typeof def === 'function' ? (def as unknown as PdfParseCtor) : undefined);
    if (!PDFParse) throw new Error('pdf-parse: API PDFParse introuvable');
    const parser = new PDFParse({ data: buffer, disableWorker: true, isEvalSupported: false });
    try {
      const result = await parser.getText();
      const text = String(result?.text || '')
        .replace(/\r\n/g, '\n')
        .trim();
      if (text.length > 0) {
        console.info(`[RAG][PREP] PDF extracted (pdf-parse): ${text.length} chars`);
        return text;
      }
    } finally {
      try {
        await parser.destroy?.();
      } catch {
        /* ignore */
      }
    }
  } catch (e) {
    console.warn('[RAG][PREP] pdf-parse fallback failed:', e instanceof Error ? e.message : e);
  }

  // Last resort: extract via a subprocess (Node) to avoid Next/Turbopack bundler worker issues.
  try {
    const { execFileSync } = await import('node:child_process');
    const { writeFileSync, unlinkSync, readFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const tmpIn = join(
      tmpdir(),
      `rag_pdf_${Date.now()}_${Math.random().toString(16).slice(2)}.pdf`,
    );
    const tmpOut = tmpIn + '.txt';
    const script = `
      import fs from 'node:fs';
      (async()=>{
        const g = globalThis;
        if (typeof g.DOMMatrix === 'undefined') {
          g.DOMMatrix = class DOMMatrix { constructor(){ this.a=1;this.b=0;this.c=0;this.d=1;this.e=0;this.f=0; this.m11=1;this.m12=0;this.m13=0;this.m14=0; this.m21=0;this.m22=1;this.m23=0;this.m24=0; this.m31=0;this.m32=0;this.m33=1;this.m34=0; this.m41=0;this.m42=0;this.m43=0;this.m44=1; this.is2D=true; this.isIdentity=true; } };
        }
        const buf=fs.readFileSync(process.argv[1]);
        // Try pdf-parse first (known to work in this repo's Node env)
        try {
          const mod = await import('pdf-parse');
          const PDFParse = mod.PDFParse || mod.default?.PDFParse || mod.default;
          if (PDFParse) {
            const parser = new PDFParse({ data: buf, disableWorker: true, isEvalSupported: false });
            try {
              const r = await parser.getText();
              const t = String((r && r.text) || '').replace(/\\r\\n/g,'\\n').trim();
              if (t) { fs.writeFileSync(process.argv[2], t, 'utf8'); return; }
            } finally { try { await parser.destroy?.(); } catch {} }
          }
        } catch {}
        // Fallback pdfjs-dist
        const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
        if(pdfjs.GlobalWorkerOptions) { pdfjs.GlobalWorkerOptions.workerSrc=''; try{pdfjs.GlobalWorkerOptions.workerPort=null;}catch{} }
        const task=pdfjs.getDocument({data:new Uint8Array(buf),disableWorker:true,isEvalSupported:false,useSystemFonts:true,disableFontFace:true,verbosity:0});
        const doc=await task.promise;
        const parts=[];
        for(let i=1;i<=doc.numPages;i++){ const p=await doc.getPage(i); const c=await p.getTextContent(); const s=(c.items||[]).map(it=> (it && it.str) || '').filter(Boolean); if(s.length) parts.push(s.join(' ')); }
        const txt=parts.join('\\n\\n').replace(/\\r\\n/g,'\\n').trim();
        fs.writeFileSync(process.argv[2], txt, 'utf8');
        try{await doc.destroy();}catch{}
      })().catch(e=>{ console.error(e && (e.stack||e.message) || e); process.exit(1); });
    `;
    writeFileSync(tmpIn, buffer);
    try {
      execFileSync(process.execPath, ['--input-type=module', '-e', script, tmpIn, tmpOut], {
        cwd: process.cwd(),
        timeout: 120000,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env },
      });
      const txt = readFileSync(tmpOut, 'utf8').replace(/\r\n/g, '\n').trim();
      if (txt) {
        console.info(`[RAG][PREP] PDF extracted (subprocess/no worker): ${txt.length} chars`);
        return txt;
      }
    } finally {
      try {
        unlinkSync(tmpIn);
      } catch {
        /* ignore */
      }
      try {
        unlinkSync(tmpOut);
      } catch {
        /* ignore */
      }
    }
  } catch (e3) {
    console.warn(
      '[RAG][PREP] subprocess PDF extraction failed:',
      e3 instanceof Error ? e3.message : e3,
    );
  }

  throw new Error(
    'PDF détecté mais extraction texte impossible (pdf-parse/pdfjs-dist indisponibles dans cet environnement).',
  );
}

export async function fetchUrlAsText(
  url: string,
): Promise<{ title: string; content: string; source_url: string; prep?: PrepReport }> {
  const normalized = normalizeFetchUrl(url);
  const u = new URL(normalized);
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('URL http/https requise');
  const res = await fetch(u.toString(), {
    headers: { 'User-Agent': 'PartIVA-RAG-Ingest/1.0 (+local)' },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Fetch URL échoué: ${res.status}`);
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const isPdf = contentType.includes('application/pdf') || /\.pdf($|\?)/i.test(u.pathname);

  if (isPdf) {
    const ab = await res.arrayBuffer();
    const buffer = Buffer.from(ab);
    const text = await extractPdfText(buffer);
    console.info(
      `[RAG][PREP] PDF extracted: ${buffer.length} bytes -> ${text.length} chars (${u.toString()})`,
    );
    if (!text || text.length < 40) {
      throw new Error(
        `PDF détecté mais extraction texte vide/insuffisante (${text?.length || 0} chars).`,
      );
    }
    const prepared = prepareRagDocumentContent({
      content: text,
      source_url: u.toString(),
      contentTypeHint: 'application/pdf',
      titleHint:
        decodeURIComponent(u.pathname.split('/').filter(Boolean).slice(-1)[0] || '') || undefined,
    });
    const finalText = prepared.content;
    const title =
      prepared.titleHint ||
      decodeURIComponent(u.pathname.split('/').filter(Boolean).slice(-1)[0] || '') ||
      u.hostname;
    if (finalText.length > 80000) {
      console.info(
        `[RAG][PREP] PDF large content: ${finalText.length} chars (no truncation, chunking downstream) (${u.toString()})`,
      );
    }
    return {
      title: title.slice(0, 140),
      content: finalText,
      source_url: u.toString(),
      prep: prepared.report,
    };
  }

  const raw = await res.text();
  const isCode =
    /\.(kicad_dru|dru|toml|md|mdx|txt|rst|json|ya?ml|py|sch|kicad_pcb|kicad_sch)$/i.test(
      u.pathname,
    ) ||
    contentType.includes('text/plain') ||
    contentType.includes('text/markdown') ||
    contentType.includes('text/x-rst');
  let text = isCode ? raw : htmlToText(raw, contentType);
  if (looksLikeRst(u.toString(), text)) {
    text = rstToMarkdown(text);
  }
  const prepared = prepareRagDocumentContent({
    content: text,
    source_url: u.toString(),
    contentTypeHint: contentType,
    titleHint: (!isCode ? extractTitle(raw) : null) || undefined,
  });
  text = prepared.content;
  const title =
    prepared.titleHint ||
    (!isCode ? extractTitle(raw) : null) ||
    decodeURIComponent(u.pathname.split('/').filter(Boolean).slice(-1)[0] || '') ||
    u.hostname;
  if (text.length > 80000) {
    console.info(
      `[RAG][PREP] Large content: ${text.length} chars (no truncation, chunking downstream) (${u.toString()})`,
    );
  }
  return {
    title: title.slice(0, 140),
    content: text,
    source_url: u.toString(),
    prep: prepared.report,
  };
}

function extractTitle(html: string): string | null {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!m) return null;
  return htmlToText(m[1] || '', 'text/html').trim() || null;
}

function htmlToText(input: string, contentType: string): string {
  if (contentType.includes('application/json')) {
    try {
      return JSON.stringify(JSON.parse(input), null, 2);
    } catch {
      return input;
    }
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
