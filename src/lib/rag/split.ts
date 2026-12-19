import type { RagCollection, RagDocumentType } from './types';

export interface RagSplitRule {
  match: string; // substring/regex-like simple token matched against heading or content start
  collection: RagCollection;
  document_type: RagDocumentType;
  module?: 'cdc' | 'spec' | 'design' | 'fab';
  title?: string;
  function?: string;
  component?: string;
  context?: string;
  tags?: string[];
  status?: 'draft' | 'reviewed' | 'active';
}

export interface RagSection {
  heading: string;
  content: string;
  level: number;
}

function isMdHeading(line: string): { level: number; title: string } | null {
  const m = /^(#{1,6})\s+(.*\S)\s*$/.exec(line.trim());
  if (!m) return null;
  return { level: (m[1] || '#').length, title: (m[2] || 'Section').trim() };
}

function isRstUnderline(line: string): boolean {
  const t = (line || '').trim();
  return t.length >= 3 && /^(=+|-+|~+|\^+|"+|\++|'+|`+|:+|_+|#+|\*+)$/.test(t);
}

export function splitMarkdownSections(md: string): RagSection[] {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const sections: RagSection[] = [];
  let heading = 'Introduction';
  let level = 1;
  let buf: string[] = [];

  const flush = () => {
    const content = buf.join('\n').trim();
    if (!content) { buf = []; return; }
    // keep tiny sections; mergeSmallSections() will merge them
    sections.push({ heading, content, level });
    buf = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const mdh = isMdHeading(line);
    if (mdh) {
      flush();
      level = mdh.level;
      heading = mdh.title;
      buf.push(line);
      continue;
    }

    // RST heading: title line followed by underline, previous line blank/start
    const next = lines[i + 1];
    const prev = lines[i - 1];
    const title = line.trim();
    const prevBlank = prev === undefined || prev.trim() === '';
    if (prevBlank && title && title.length <= 140 && !/^\s/.test(line) && typeof next === 'string' && isRstUnderline(next) && next.trim().length >= Math.min(title.length, 3)) {
      flush();
      level = 1;
      heading = title;
      buf.push(line, next);
      i++; // skip underline
      continue;
    }

    buf.push(line);
  }
  flush();
  return sections;
}

function norm(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function matchRule(section: RagSection, rules: RagSplitRule[]): RagSplitRule | null {
  const hay = norm(section.heading + ' ' + section.content.slice(0, 300));
  for (const rule of rules) {
    const needle = norm(rule.match);
    if (!needle) continue;
    if (hay.includes(needle)) return rule;
  }
  return null;
}

export function mergeSmallSections(sections: RagSection[], minChars = 120): RagSection[] {
  const out: RagSection[] = [];
  for (const section of sections) {
    const content = (section.content || '').trim();
    if (!content) continue;
    if (content.length < minChars && out.length > 0) {
      const prev = out[out.length - 1]!;
      out[out.length - 1] = { heading: prev.heading, content: prev.content + '\n\n' + content, level: prev.level };
      continue;
    }
    if (content.length < minChars && out.length === 0) {
      out.push({ heading: section.heading, content, level: section.level });
      continue;
    }
    if (out.length === 1 && out[0]!.content.length < minChars) {
      const first = out[0]!;
      out[0] = { heading: section.heading, content: first.content + '\n\n' + content, level: section.level };
      continue;
    }
    out.push({ heading: section.heading, content, level: section.level });
  }
  return out;
}

export function fallbackSplitRule(section: RagSection): RagSplitRule {
  const h = norm(section.heading);
  const ragModule: 'cdc' | 'spec' | 'design' | 'fab' =
    /layout|placement|routage|routing|copper|cuivre|silkscreen|serigraphie|drc|ground plane|plan de masse|board setup/.test(h) ? 'design'
    : /manufactur|fabrication|gerber|bom|cpl|jlcpcb|assembly|assemblage|flash|firmware|bringup|bring up|test|cout|cost|order|commande|solder/.test(h) ? 'fab'
    : /what we are building|board specifications|introduction|overview|bill of materials|cdc|besoin|objectif|contexte/.test(h) ? 'cdc'
    : 'spec';
  const collection: RagCollection = ragModule === 'cdc' ? 'rag_cdc' : 'rag_spec';
  const document_type: RagDocumentType = ragModule === 'cdc' ? 'cdc_reference' : 'application_note';
  const fn = ragModule === 'design' ? 'layout' : ragModule === 'fab' ? 'manufacturing' : ragModule === 'cdc' ? 'board_overview' : 'general';
  return { match: '*', collection, document_type, module: ragModule, function: fn, tags: [ragModule] };
}
