import { canonicalizeSourceUrl } from './quality';

export type PrepFormat = 'mdx' | 'markdown' | 'rst' | 'html' | 'kicad_dru' | 'plain' | 'json' | 'unknown';

export interface PrepReport {
  format: PrepFormat;
  canonical_url?: string;
  original_chars: number;
  prepared_chars: number;
  removed: {
    frontmatter: boolean;
    imports: number;
    jsx_tags: number;
    html_comments: number;
    html_blocks: number;
  };
  headings: string[];
  section_candidates: Array<{ heading: string; level: number }>;
  warnings: string[];
  actions: string[];
}

export interface PreparedRagContent {
  content: string;
  titleHint?: string;
  report: PrepReport;
}

function detectFormat(sourceUrl?: string, content = ''): PrepFormat {
  const u = (sourceUrl || '').toLowerCase();
  const t = content.trim();
  if (/\.(kicad_dru|dru)($|\?)/i.test(u)) return 'kicad_dru';
  if (/\.mdx($|\?)/i.test(u) || (/^---\s*\n[\s\S]*?\n---/.test(t) && (/^import\s+/m.test(t) || /<[A-Z][A-Za-z0-9]*[\s/>]/.test(t)))) return 'mdx';
  if (looksLikeRstUrlOrContent(u, t)) return 'rst';
  if (/\.md($|\?)/i.test(u)) return 'markdown';
  if (/\.json($|\?)/i.test(u)) return 'json';
  if (/<html|<body|<div|<script/i.test(t)) return 'html';
  if (/^#{1,6}\s+/m.test(t)) return 'markdown';
  return 'plain';
}

function looksLikeRstUrlOrContent(url: string, text: string): boolean {
  if (/\.rst($|\?)/i.test(url)) return true;
  const t = (text || '').slice(0, 12000);
  if (!t) return false;
  const signals = [
    /^\.\.\s+[a-z-]+::/m.test(t),
    /:(ref|doc|code-block|download|class|name):`/.test(t),
    /\{IDF_TARGET_[A-Z0-9_]+\}/.test(t),
    /^={3,}\s*$/m.test(t) && /^[A-Za-z0-9 _.-]+\n={3,}\s*$/m.test(t),
  ].filter(Boolean).length;
  return signals >= 2;
}

function stripFrontmatter(text: string): { text: string; removed: boolean; titleHint?: string } {
  const m = text.match(/^---\s*\n([\s\S]*?)\n---\n?/);
  if (!m) return { text, removed: false };
  const fm = m[1] || '';
  const title = fm.match(/^\s*title\s*:\s*["']?(.+?)["']?\s*$/m)?.[1]?.trim();
  return { text: text.slice(m[0].length), removed: true, titleHint: title };
}

function cleanMdx(text: string): { text: string; removed: PrepReport['removed']; actions: string[]; warnings: string[] } {
  let t = text.replace(/\r\n/g, '\n');
  const actions: string[] = [];
  const warnings: string[] = [];
  const removed = { frontmatter: false, imports: 0, jsx_tags: 0, html_comments: 0, html_blocks: 0 };

  // protect fenced code blocks
  const fences: string[] = [];
  t = t.replace(/```[\s\S]*?```/g, (m) => {
    const i = fences.push(m) - 1;
    return `\n__FENCE_${i}__\n`;
  });

  const fm = stripFrontmatter(t);
  t = fm.text;
  removed.frontmatter = fm.removed;
  if (fm.removed) actions.push('frontmatter_removed');

  const beforeImports = t;
  t = t.replace(/^\s*(import|export)\s.+$/gm, '');
  removed.imports = (beforeImports.match(/^\s*(import|export)\s.+$/gm) || []).length;
  if (removed.imports > 0) actions.push('mdx_import_export_removed');

  const beforeComments = t;
  t = t.replace(/<!--([\s\S]*?)-->/g, '');
  removed.html_comments = (beforeComments.match(/<!--([\s\S]*?)-->/g) || []).length;
  if (removed.html_comments > 0) actions.push('html_comments_removed');

  // remove JSX/MDX component tags but keep inner textual content already outside tags
  const beforeJsx = t;
  t = t.replace(/<([A-Z][A-Za-z0-9]*)\b[^>]*\/>/g, ' ');
  t = t.replace(/<\/?([A-Z][A-Za-z0-9]*)(\b[^>]*)?>/g, ' ');
  removed.jsx_tags = (beforeJsx.match(/<\/?[A-Z][A-Za-z0-9]*\b[^>]*\/?>/g) || []).length;
  if (removed.jsx_tags > 0) actions.push('jsx_tags_removed');

  // remove leftover empty attribute-like artifacts from broken JSX removal
  t = t.replace(/^\s*contributors=\{[^}]+\}\s*$/gm, '');
  t = t.replace(/^\s*\/?>\s*$/gm, '');

  // simple html leftovers (safe/common tags only)
  const beforeHtml = t;
  t = t.replace(/<br\s*\/?>(?=\s|$)/gi, '\n');
  t = t.replace(/<\/(p|div|li|ul|ol|h1|h2|h3|h4|h5|h6|tr|td|th|table|section|article|blockquote|pre|code)>/gi, '\n');
  t = t.replace(/<(p|div|li|ul|ol|h1|h2|h3|h4|h5|h6|tr|td|th|table|section|article|blockquote|pre|code)(\s[^>]*)?>/gi, ' ');
  removed.html_blocks = Math.max(0, (beforeHtml.match(/<\/?(p|div|li|ul|ol|h1|h2|h3|h4|h5|h6|tr|td|th|table|section|article|blockquote|pre|code|br)\b[^>]*>/gi) || []).length);
  if (removed.html_blocks > 0) actions.push('html_tags_stripped');

  t = t
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  // restore fenced code blocks
  t = t.replace(/__FENCE_(\d+)__/g, (_m, i) => fences[Number(i)] ?? '');
  t = t.replace(/\n{3,}/g, '\n\n').trim();

  if (!t) warnings.push('prepared_content_empty');
  return { text: t, removed, actions, warnings };
}

function cleanPlain(text: string): { text: string; actions: string[]; warnings: string[] } {
  let t = (text || '')
    .replace(/\r\n/g, '\n');
  const actions: string[] = [];
  const warnings: string[] = [];

  // common Sphinx/RST residues that may survive previous conversion
  const before = t;
  t = t.replace(/:link_to_translation:`[^`]*`/g, '');
  t = t.replace(/\{IDF_TARGET_[A-Z0-9_]+:[^}]+\}/g, (m) => {
    const def = m.match(/default\s*=\s*"([^"]+)"/i)?.[1];
    return def || 'ESP32 target value';
  });
  t = t.replace(/\{IDF_TARGET_[A-Z0-9_]+\}/g, 'ESP32 target value');
  t = t.replace(/^\.\.\s+[a-z-]+::.*$/gm, '');
  // Remove .. image::, .. figure::, .. include::, .. only::, .. note::, .. attention::
  t = t.replace(/^\.\..*::\s.*$/gm, '');
  // Remove Target: lines
  t = t.replace(/^Target:\s*(html|latex|.*?)$/gm, '');
  // Remove .. _label: references
  t = t.replace(/^\.\._\w+:.*$/gm, '');
  if (t !== before) actions.push('rst_residues_cleaned');

  t = t
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (t !== before.trim()) actions.push('whitespace_normalized');
  if (!t) warnings.push('prepared_content_empty');
  return { text: t, actions: Array.from(new Set(actions)), warnings };
}

export function isNavigationPage(url: string, content: string): boolean {
  const u = (url || '').toLowerCase();
  const t = (content || '').trim();

  // Critères d'URL
  const urlIndicators = u.includes('index.rst') || u.includes('index.md') ||
                        u.includes('toc') || u.includes('navigation') ||
                        u.includes('summary') || u.includes('sitemap');

  // Critères de contenu : ratio liens/texte > 50%
  const linkCount = (t.match(/<[^>]+>/g) || []).length;
  const totalWords = t.replace(/<[^>]+>/g, '').split(/\s+/).filter(x => x.length > 0).length;
  const linkRatio = totalWords > 0 ? linkCount / totalWords : 0;
  const highLinkRatio = linkRatio > 0.5;

  // Critères de titres de navigation
  const navTitles = ['table of contents', 'overview', 'sitemap'];
  const lowerT = t.toLowerCase();
  const hasNavTitle = navTitles.some(t => lowerT.includes(t));

  return urlIndicators || highLinkRatio || hasNavTitle;
}

function extractHeadings(md: string): Array<{ heading: string; level: number }> {
  const out: Array<{ heading: string; level: number }> = [];
  for (const line of md.split('\n')) {
    const m = /^(#{1,6})\s+(.*\S)\s*$/.exec(line.trim());
    if (m && m[1]) out.push({ level: m[1].length, heading: (m[2] || '').trim() });
  }
  return out;
}

export function prepareRagDocumentContent(input: { content: string; source_url?: string; contentTypeHint?: string; titleHint?: string }): PreparedRagContent {
  const original = (input.content || '').replace(/\r\n/g, '\n');
  const canonical = canonicalizeSourceUrl(input.source_url);
  const format = detectFormat(canonical || input.source_url, original);

  let prepared = original;
  let titleHint = input.titleHint;
  const actions: string[] = [];
  const warnings: string[] = [];
  let removed: PrepReport['removed'] = { frontmatter: false, imports: 0, jsx_tags: 0, html_comments: 0, html_blocks: 0 };

  if (format === 'kicad_dru') {
    const cleaned = cleanPlain(prepared);
    prepared = cleaned.text;
    actions.push('dru_passthrough', ...cleaned.actions);
    warnings.push(...cleaned.warnings);
  } else if (format === 'mdx' || format === 'markdown' || format === 'html') {
    const fm = stripFrontmatter(prepared);
    if (fm.removed) {
      removed.frontmatter = true;
      prepared = fm.text;
      if (fm.titleHint && !titleHint) titleHint = fm.titleHint;
      actions.push('frontmatter_removed');
    }
    const isMdxLike = format === 'mdx' || /^import\s+/m.test(prepared) || /<[A-Z][A-Za-z0-9]*[\s/>]/.test(prepared) || /<\//.test(prepared);
    if (isMdxLike) {
      const cleaned = cleanMdx(prepared);
      prepared = cleaned.text;
      removed = {
        frontmatter: removed.frontmatter || cleaned.removed.frontmatter,
        imports: removed.imports + cleaned.removed.imports,
        jsx_tags: removed.jsx_tags + cleaned.removed.jsx_tags,
        html_comments: removed.html_comments + cleaned.removed.html_comments,
        html_blocks: removed.html_blocks + cleaned.removed.html_blocks,
      };
      actions.push(...cleaned.actions.filter((a) => a !== 'frontmatter_removed'));
      warnings.push(...cleaned.warnings);
    } else {
      const cleaned = cleanPlain(prepared);
      prepared = cleaned.text;
      actions.push(...cleaned.actions);
      warnings.push(...cleaned.warnings);
    }
  } else {
    const cleaned = cleanPlain(prepared);
    prepared = cleaned.text;
    actions.push(...cleaned.actions);
    warnings.push(...cleaned.warnings);
  }

  const headings = extractHeadings(prepared).map((h) => h.heading);
  const section_candidates = extractHeadings(prepared).slice(0, 200);
  if (headings.length === 0) warnings.push('no_headings_detected');
  if (prepared.length < 200) warnings.push('prepared_content_short');

  return {
    content: prepared,
    titleHint,
    report: {
      format,
      canonical_url: canonical,
      original_chars: original.length,
      prepared_chars: prepared.length,
      removed,
      headings: headings.slice(0, 100),
      section_candidates,
      warnings: Array.from(new Set(warnings)),
      actions: Array.from(new Set(actions)),
    },
  };
}

export type RagModule = 'cdc' | 'spec' | 'design' | 'fab';
export interface RoutingSuggestion {
  collection: 'rag_cdc' | 'rag_spec';
  module: RagModule;
  document_type: 'cdc_reference'|'project_case'|'product_pattern'|'datasheet'|'application_note'|'rule'|'standard'|'correction';
  function?: string;
  tags: string[];
  confidence: number; // 0..1
  reason: string;
  needs_review: boolean;
}

function norm(s: string): string {
  return (s || '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, ' ').replace(/[^a-z0-9\s\.\-\+]/g, ' ').replace(/\s+/g, ' ').trim();
}

function has(h: string, ...words: string[]) { return words.some(w => h.includes(w)); }

export function inferRoutingFromSection(input: { heading: string; content: string; source_url?: string }): RoutingSuggestion {
  const h = norm(input.heading);
  const c = norm((input.content || '').slice(0, 1200));
  const hay = `${h} ${c}`;
  const tags = new Set<string>();

  const pick = (module: RagModule, collection: 'rag_cdc'|'rag_spec', document_type: RoutingSuggestion['document_type'], fn: string, confidence: number, reason: string, extraTags: string[] = []): RoutingSuggestion => {
    extraTags.forEach(t=>tags.add(t));
    tags.add(module);
    return { collection, module, document_type, function: fn, tags: Array.from(tags).slice(0, 12), confidence, reason, needs_review: confidence < 0.7 };
  };

  if (has(h, 'decoupling')) return pick('spec','rag_spec','rule','power',0.9,'decoupling_heading',['decoupling','power']);
  if (has(h, 'power supply') || (has(h,'power') && !has(h,'overview'))) return pick('spec','rag_spec','rule','power',0.9,'power_keywords',['power']);
  if (has(h, 'clock', 'crystal', 'oscillator', 'hse', 'lse') || has(hay,'crystal','oscillator','xtal')) return pick('spec','rag_spec','rule','clock', has(h,'clock','crystal','oscillator')?0.9:0.72,'clock_keywords',['clock','crystal']);
  if (has(h, 'usb')) return pick('spec','rag_spec','rule','usb',0.9,'usb_heading',['usb']);
  if (has(h, 'reset', 'nrst')) return pick('spec','rag_spec','rule','reset',0.9,'reset_heading',['reset']);
  if (has(h, 'boot')) return pick('spec','rag_spec','rule','boot',0.88,'boot_heading',['boot']);
  if (has(h, 'swd', 'debug', 'jtag', 'uart')) return pick('spec','rag_spec','rule','debug',0.86,'debug_heading',['debug']);
  if (has(h, 'pinout', 'gpio', 'pin header', 'pin headers', 'strapping')) return pick('spec','rag_spec','datasheet','pinout',0.85,'pinout_heading',['pinout']);
  if (has(h, 'schematic')) return pick('spec','rag_spec','application_note','schematic',0.8,'schematic_heading',['schematic']);
  if (has(h, 'layout', 'placement', 'routing', 'ground plane', 'copper', 'drc', 'silkscreen', 'pcb layout')) return pick('design','rag_spec','rule','layout',0.86,'layout_keywords',['layout']);
  if (has(h, 'manufacturing', 'gerber', 'bom', 'cpl', 'jlcpcb', 'assembly', 'fabrication', 'cost', 'order', 'bringup', 'flashing', 'firmware', 'download')) return pick('fab','rag_spec','application_note','manufacturing',0.8,'fab_keywords',['fabrication']);
  if (has(h, 'what we are building', 'board specifications', 'introduction', 'objectif', 'besoin', 'contexte', 'overview')) return pick('cdc','rag_cdc','cdc_reference','board_overview',0.78,'heading_cdc', ['cdc','board-spec']);

  return { collection: 'rag_spec', module: 'spec', document_type: 'application_note', function: 'general', tags: ['needs-routing'], confidence: 0.25, reason: 'no_confident_match', needs_review: true };
}
