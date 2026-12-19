export interface DruRule {
  name: string;
  condition?: string;
  constraint?: string;
  severity?: string;
  layer?: string;
  raw: string;
}

export interface DruParseResult {
  ok: boolean;
  version?: number;
  rules: DruRule[];
  errors: string[];
}

const KNOWN_BAD_LAYERS: Record<string, string> = {
  'F.Silkscreen': 'F.SilkS',
  'B.Silkscreen': 'B.SilkS',
  'F.SilkScreen': 'F.SilkS',
  'B.SilkScreen': 'B.SilkS',
};

export function parseKicadDru(text: string): DruParseResult {
  const errors: string[] = [];
  const rules: DruRule[] = [];
  const src = text.replace(/\r\n/g, '\n');
  const versionMatch = /\(version\s+(\d+)\)/.exec(src);
  const version = versionMatch ? Number(versionMatch[1]) : undefined;

  // Extract top-level (rule ...) blocks with simple parenthesis balancing.
  let i = 0;
  while (i < src.length) {
    const idx = src.indexOf('(rule', i);
    if (idx < 0) break;
    // ensure it's a token boundary
    const before = idx === 0 ? ' ' : src[idx - 1];
    if (before && /[A-Za-z0-9_]/.test(before)) { i = idx + 5; continue; }
    let depth = 0;
    const start = idx;
    let end = idx;
    for (let j = idx; j < src.length; j++) {
      const ch = src[j];
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0) { end = j + 1; break; }
      }
    }
    if (depth !== 0) {
      errors.push(`Règle non fermée à partir de l'offset ${idx}`);
      break;
    }
    const raw = src.slice(start, end).trim();
    rules.push(parseRuleBlock(raw));
    i = end;
  }

  for (const [bad, good] of Object.entries(KNOWN_BAD_LAYERS)) {
    if (src.includes(bad)) errors.push(`Nom de couche suspect: "${bad}" (attendu "${good}") — risque de rejet KiCad du .kicad_dru.`);
  }
  if (rules.length === 0) errors.push('Aucune règle (rule ...) trouvée dans le fichier .kicad_dru');
  return { ok: errors.length === 0, version, rules, errors };
}

function parseRuleBlock(raw: string): DruRule {
  const name = matchString(raw, /^\(rule\s+"([^"]+)"/) || matchString(raw, /^\(rule\s+([^\s)]+)/) || 'rule_sans_nom';
  const condition = matchString(raw, /\(condition\s+"([\s\S]*?)"\)/) || matchString(raw, /\(condition\s+([\s\S]*?)\)\s*(?:\(|$)/);
  const constraint = extractConstraint(raw);
  const severity = matchString(raw, /\(severity\s+([^\s)]+)\)/);
  const layer = matchString(raw, /\(layer\s+"?([^")\s]+)"?\)/);
  return {
    name: clean(name),
    condition: condition ? clean(condition) : undefined,
    constraint: constraint ? clean(constraint) : undefined,
    severity: severity ? clean(severity) : undefined,
    layer: layer ? clean(layer) : undefined,
    raw,
  };
}

function extractConstraint(raw: string): string | undefined {
  const m = /\(constraint\s+([a-zA-Z_]+)([\s\S]*?)\)/.exec(raw);
  if (!m) return undefined;
  const type = m[1];
  const body = (m[2] || '').replace(/\s+/g, ' ').trim();
  return body ? `${type} ${body}` : type;
}

function matchString(text: string, re: RegExp): string | undefined {
  const m = re.exec(text);
  return m?.[1];
}

function clean(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

export function druRulesToMarkdown(result: DruParseResult, source?: string): string {
  const lines: string[] = [];
  lines.push('# Règles KiCad DRC (.kicad_dru)');
  if (source) lines.push(`Source: ${source}`);
  if (result.version !== undefined) lines.push(`Version format: ${result.version}`);
  lines.push('');
  for (const r of result.rules) {
    lines.push(`## Règle: ${r.name}`);
    if (r.condition) lines.push(`- Condition: ${r.condition}`);
    if (r.constraint) lines.push(`- Contrainte: ${r.constraint}`);
    if (r.severity) lines.push(`- Sévérité: ${r.severity}`);
    if (r.layer) lines.push(`- Couche: ${r.layer}`);
    lines.push('- Format: KiCad .kicad_dru (S-expression)');
    lines.push('');
    lines.push('```lisp');
    lines.push(r.raw);
    lines.push('```');
    lines.push('');
  }
  if (result.errors.length > 0) {
    lines.push('## Erreurs de parsing');
    for (const e of result.errors) lines.push(`- ${e}`);
  }
  return lines.join('\n');
}
