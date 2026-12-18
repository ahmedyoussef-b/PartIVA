import crypto from 'node:crypto';
import type { RagCollection, RagDocumentType } from './types';

export const PARSER_VERSION = 'rag-parser-v2';
export const CHUNKER_VERSION = 'rag-chunker-hybrid-v1';

export function canonicalizeSourceUrl(input?: string): string | undefined {
  if (!input) return undefined;
  try {
    const u = new URL(input.trim());
    // GitHub blob -> raw canonical
    if (u.hostname === 'github.com') {
      const parts = u.pathname.split('/').filter(Boolean);
      const blobIdx = parts.indexOf('blob');
      if (parts.length >= 5 && blobIdx === 2) {
        const [owner, repo, , ref, ...rest] = parts;
        return `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${rest.join('/')}`;
      }
    }
    // drop common tracking params
    ['utm_source','utm_medium','utm_campaign','utm_term','utm_content'].forEach((k)=>u.searchParams.delete(k));
    u.hash = '';
    return u.toString();
  } catch {
    return input.trim();
  }
}

export function contentHash(text: string): string {
  return crypto.createHash('sha256').update(text.replace(/\r\n/g,'\n').trim()).digest('hex').slice(0, 16);
}

export interface QualityReport {
  score: number; // 0..100
  level: 'low' | 'medium' | 'high';
  issues: string[];
  metrics: {
    chars: number;
    lines: number;
    headings: number;
    bullets: number;
    directiveResidue: number;
    replacementResidue: number;
    avgLineLength: number;
  };
}

export function evaluateQuality(text: string, sourceUrl?: string): QualityReport {
  const t = (text || '').replace(/\r\n/g,'\n').trim();
  const lines = t ? t.split('\n') : [];
  const chars = t.length;
  const headings = lines.filter((l)=>/^#{1,6}\s+/.test(l.trim())).length;
  const bullets = lines.filter((l)=>/^[-*]\s+/.test(l.trim()) || /^\d+[.)]\s+/.test(l.trim())).length;
  const directiveResidue = (t.match(/^\.\.\s+[a-z-]+::/gm) || []).length + (t.match(/\{IDF_TARGET_[A-Z0-9_]+\}/g) || []).length;
  const replacementResidue = (t.match(/�|\uFFFD/g) || []).length;
  const avgLineLength = lines.length ? Math.round(chars / lines.length) : 0;

  let score = 100;
  const issues: string[] = [];
  if (chars < 200) { score -= 35; issues.push('contenu_trop_court'); }
  if (chars < 800) { score -= 10; issues.push('contenu_faible'); }
  if (headings === 0) { score -= 10; issues.push('peu_de_structure'); }
  if (directiveResidue > 0) { score -= Math.min(30, directiveResidue * 3); issues.push('residus_directives'); }
  if (replacementResidue > 0) { score -= Math.min(20, replacementResidue); issues.push('caracteres_invalides'); }
  if (avgLineLength > 500) { score -= 10; issues.push('lignes_trop_longues'); }
  if (/</.test(t) && /<html|<div|<script/i.test(t)) { score -= 25; issues.push('html_residuel'); }
  const mdxResidue = (t.match(/^import\s+.+$/gm) || []).length + (t.match(/<[A-Z][A-Za-z0-9]*[\s/>]/g) || []).length;
  if (mdxResidue > 0) { score -= Math.min(25, mdxResidue * 2); issues.push('mdx_jsx_residuel'); }
  if (sourceUrl && /\.pdf($|\?)/i.test(sourceUrl)) { score -= 20; issues.push('pdf_source'); }
  score = Math.max(0, Math.min(100, score));
  const level: QualityReport['level'] = score >= 75 ? 'high' : score >= 50 ? 'medium' : 'low';
  return { score, level, issues, metrics: { chars, lines: lines.length, headings, bullets, directiveResidue, replacementResidue, avgLineLength } };
}

export function chunkProfileFor(type: RagDocumentType, module?: string) {
  // profils adaptatifs simples (sans magie côté moteur M1/M2)
  if (type === 'datasheet') return { maxChars: 1800, minChars: 280, targetChars: 1000 };
  if (type === 'rule' && (module === 'fab' || module === 'design')) return { maxChars: 1400, minChars: 180, targetChars: 800 };
  if (type === 'cdc_reference' || type === 'project_case') return { maxChars: 1700, minChars: 260, targetChars: 950 };
  return { maxChars: 1600, minChars: 220, targetChars: 900 };
}

export function makeSmokeQueries(input: { title?: string; component?: string; function?: string; tags?: string[]; content?: string }): { query: string; discriminant: boolean }[] {
  const out: Array<{ query: string; discriminant: boolean }> = [];
  const seen = new Set<string>();

  const push = (q: string, discriminant: boolean) => {
    const v = q.trim().replace(/\s+/g, ' ');
    if (!v || v.length < 2) return;
    const lv = v.toLowerCase();
    if (seen.has(lv)) return;
    seen.add(lv);
    out.push({ query: v.slice(0, 90), discriminant });
  };

  const title = (input.title || '').trim();
  const comp = (input.component || '').trim();
  const fn = (input.function || '').trim();
  const tags = (input.tags || []).filter(Boolean).slice(0, 6);

  // 1. Utiliser les headings de section reels depuis le contenu (h1-h3)
  const content = (input.content || '').slice(0, 4000);
  const headingMatches = content.match(/^#{1,3}\s+(.+)$/gm);
  if (headingMatches) {
    const navKeywords = ['table of contents', 'overview', 'introduction', 'conclusion', 'appendix'];
    for (const line of headingMatches) {
      const h = line.replace(/^#{1,3}\s+/, '').trim();
      if (h.length < 4 || navKeywords.some(k => h.toLowerCase().startsWith(k))) continue;
      const parts = h.split(/[^\u2014\u2013\u002D\u2026]+/).map((x) => x.trim()).filter(Boolean);
      if (parts.length > 0) {
        const specific = parts.slice(-1)[0] || h;
        if (specific.length >= 3) {
          const genericPrefixes = ['stm32', 'esp32', 'avr', 'pic', 'generic', 'general'];
          const specificLower = specific.toLowerCase();
          const isGeneric = genericPrefixes.some(p => specificLower.startsWith(p));
          push(specific, !isGeneric);
        }
      }
    }
  }

  // 2. Generator des queries discriminantes basées sur component + fonction
  if (comp && fn && fn !== 'general') {
    const genericComps = ['stm32', 'esp32', 'avr', 'pic'];
    const isGenericComp = genericComps.some(g => comp.toLowerCase().startsWith(g));
    if (!isGenericComp) {
      push(comp + ' ' + fn, true);
    }
  }

  // 3. Utiliser un tag spcifique (non identique au composant)
  if (tags && tags.length > 0) {
    const compLower = comp.toLowerCase();
    const specificTag = tags.find((t: string) => t.toLowerCase() !== compLower);
    if (specificTag) {
      if (comp) push(comp + ' ' + specificTag, true);
      else push(specificTag, true);
    }
    if (comp && tags.length > 0) {
      push(comp + ' ' + tags[0], true);
    }
  }

  // 4. Si le titre a une partie spcifique apres un separateur
  const titleParts = title.split(/[^\u2014\u2013\u002D\u2026]+/).map((x) => x.trim()).filter(Boolean);
  if (titleParts.length > 1) {
    const specificTitle = titleParts.slice(-1)[0] || titleParts[0] || "";
    if (specificTitle.length >= 3) {
      const genericPrefixes = ['stm32', 'esp32', 'avr', 'pic', 'generic', 'general'];
      const specificLower = specificTitle.toLowerCase();
      const isGeneric = genericPrefixes.some(p => specificLower.startsWith(p)) || specificTitle.match(/^\d+\./);
      push(specificTitle, !isGeneric);
    }
  }

  // 5. Fallback: au moins 1 query meme si generique
  if (out.length === 0) {
    if (comp && title) push(comp + ' ' + title, false);
    else if (title) push(title, false);
    else if (comp) push(comp, false);
  }

  return out.filter(Boolean).slice(0, 5);
}

export function normalizeTags(tags?: string[]): string[] {
  return Array.from(new Set((tags || []).map((t) => String(t).trim().toLowerCase()).filter(Boolean))).slice(0, 30);
}

export function isCollectionTypeCompatible(collection: RagCollection, type: RagDocumentType): boolean {
  const cdc: RagDocumentType[] = ['cdc_reference', 'project_case', 'product_pattern'];
  const spec: RagDocumentType[] = ['datasheet', 'application_note', 'rule', 'standard', 'correction'];
  return (collection === 'rag_cdc' ? cdc : spec).includes(type);
}
