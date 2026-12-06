import { cosine, embedText } from './vector';
import type { RagChunk, RagDocumentMeta } from './types';

export interface SmartChunkOptions {
  maxChars?: number;
  minChars?: number;
  targetChars?: number;
}

interface SectionBlock {
  heading: string;
  level: number;
  lines: string[];
}

function normalizeText(s: string): string {
  return s.replace(/\r\n/g, '\n').replace(/\t/g, '  ').trim();
}

function isMdHeading(line: string): { level: number; title: string } | null {
  const m = /^(#{1,6})\s+(.*\S)\s*$/.exec(line.trim());
  if (!m) return null;
  return { level: (m[1] || '#').length, title: (m[2] || 'Section').trim() };
}

function isRstUnderline(line: string): string | null {
  const t = line.trim();
  if (t.length < 3) return null;
  if (/^(=+|-+|~+|\^+|"+|\++|'+|`+|:+|_+|#+|\*+)$/.test(t)) return t[0] ?? null;
  return null;
}

const RST_LEVELS: Record<string, number> = {};
function rstLevel(char: string): number {
  if (!(char in RST_LEVELS)) RST_LEVELS[Object.keys(RST_LEVELS).length] = Object.keys(RST_LEVELS).length + 1;
  // stable common order fallback
  const order = ['=', '-', '~', '^', '"', '+', "'", '`', ':', '_', '#', '*'];
  const idx = order.indexOf(char);
  return idx >= 0 ? idx + 1 : 6;
}

export function extractSections(text: string): SectionBlock[] {
  const lines = normalizeText(text).split('\n');
  const sections: SectionBlock[] = [];
  let current: SectionBlock = { heading: 'Document', level: 1, lines: [] };

  const pushCurrent = () => {
    const content = current.lines.join('\n').trim();
    if (!content && sections.length === 0) {
      current = { heading: current.heading, level: current.level, lines: [] };
      return;
    }
    if (content) sections.push({ ...current, lines: [...current.lines] });
    current = { heading: 'Section', level: 1, lines: [] };
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const md = isMdHeading(line);
    if (md) {
      pushCurrent();
      current = { heading: md.title, level: md.level, lines: [line] };
      continue;
    }

    // RST style: Title\n==== or ----
    const next = lines[i + 1];
    const underline = typeof next === 'string' ? isRstUnderline(next) : null;
    const title = line.trim();
    if (underline && title.length >= 2 && title.length <= 140 && !/^\s/.test(line) && !/^[-*+]\s/.test(line)) {
      // avoid false positive on horizontal rule-like in text: require previous blank or start
      const prev = lines[i - 1];
      const prevBlank = prev === undefined || prev.trim() === '';
      if (prevBlank) {
        pushCurrent();
        current = { heading: title, level: rstLevel(underline), lines: [line, next ?? ''] };
        i++; // skip underline
        continue;
      }
    }

    current.lines.push(line);
  }

  const tail = current.lines.join('\n').trim();
  if (tail) sections.push(current);
  if (sections.length === 0) return [{ heading: 'Document', level: 1, lines: [normalizeText(text)] }];
  return sections;
}

function splitParagraphs(text: string): string[] {
  const parts = text
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [text.trim()].filter(Boolean);
}

function splitSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const matches = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g);
  const parts = (matches || [cleaned]).map((s) => s.trim()).filter(Boolean);
  return parts.length > 0 ? parts : [cleaned];
}

function splitLongText(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const paras = splitParagraphs(text);
  if (paras.length === 1) {
    // sentence fallback
    const sentences = splitSentences(text);
    if (sentences.length <= 1) {
      // hard split
      const out: string[] = [];
      for (let i = 0; i < text.length; i += maxChars) out.push(text.slice(i, i + maxChars).trim());
      return out.filter(Boolean);
    }
    return packUnits(sentences, maxChars, Math.floor(maxChars * 0.45));
  }
  return packUnits(paras, maxChars, Math.floor(maxChars * 0.45));
}

function packUnits(units: string[], maxChars: number, targetChars: number): string[] {
  const chunks: string[] = [];
  let buf: string[] = [];
  let size = 0;
  let prevVec: number[] | null = null;

  const flush = () => {
    const t = buf.join('\n\n').trim();
    if (t) chunks.push(t);
    buf = [];
    size = 0;
    prevVec = null;
  };

  for (let i = 0; i < units.length; i++) {
    const u = (units[i] || '').trim();
    if (!u) continue;
    const uSize = u.length;
    const vec = embedText(u);
    const sim = prevVec ? cosine(prevVec, vec) : 1;
    const isBoundary = prevVec ? sim < 0.22 : false; // local-hash embedding: low cosine = topic shift

    if (buf.length > 0 && (size + uSize + 2 > maxChars || (size >= targetChars && isBoundary))) {
      flush();
    }

    // if a single unit is huge, hard split it
    if (uSize > maxChars) {
      if (buf.length > 0) flush();
      for (let p = 0; p < u.length; p += maxChars) {
        const piece = u.slice(p, p + maxChars).trim();
        if (piece) chunks.push(piece);
      }
      prevVec = null;
      continue;
    }

    buf.push(u);
    size += uSize + 2;
    prevVec = vec;
  }
  if (buf.length > 0) flush();
  return chunks;
}

function mergeSmall(chunks: string[], minChars: number, maxChars: number): string[] {
  if (chunks.length <= 1) return chunks;
  const out: string[] = [];
  for (const chunk of chunks) {
    const c = chunk.trim();
    if (!c) continue;
    if (out.length === 0) { out.push(c); continue; }
    const prev = out[out.length - 1] ?? '';
    if ((prev.length < minChars || c.length < minChars) && (prev.length + c.length + 2) <= maxChars) {
      out[out.length - 1] = `${prev}\n\n${c}`.trim();
    } else {
      out.push(c);
    }
  }
  return out;
}

export function smartChunkText(text: string, options: SmartChunkOptions = {}): Array<{ section: string; content: string }> {
  const maxChars = options.maxChars ?? 1600;
  const minChars = options.minChars ?? 220;
  const targetChars = options.targetChars ?? 900;
  const sections = extractSections(text);
  const raw: Array<{ section: string; content: string }> = [];

  for (const section of sections) {
    const body = section.lines.join('\n').trim();
    if (body.length < 30) continue;
    const pieces = splitLongText(body, maxChars);
    for (const piece of pieces) raw.push({ section: section.heading.slice(0, 80) || 'Section', content: piece.trim() });
  }

  // merge small
  const merged: Array<{ section: string; content: string }> = [];
  for (const item of raw) {
    const prev = merged[merged.length - 1];
    if (prev && (prev.content.length < minChars || item.content.length < minChars) && (prev.content.length + item.content.length + 2) <= maxChars) {
      prev.content = `${prev.content}\n\n${item.content}`.trim();
      // keep previous section label (more stable)
    } else {
      merged.push({ ...item });
    }
  }

  return merged.length > 0 ? merged : [{ section: 'Document', content: normalizeText(text).slice(0, maxChars) }];
}

export function chunkMarkdownSmart(doc: RagDocumentMeta, md: string, options?: SmartChunkOptions): RagChunk[] {
  const chunks = smartChunkText(md, options);
  return chunks.map((c, i) => ({
    id: `${doc.id}::${i + 1}`,
    document_id: doc.id,
    collection: doc.collection,
    section: c.section,
    content: c.content.slice(0, 1800),
    tags: doc.tags,
    source_path: doc.normalized_path,
    module: doc.module,
  }));
}
