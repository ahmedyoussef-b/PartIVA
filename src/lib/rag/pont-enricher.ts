import path from 'node:path';
import type { EnrichedSource, NormalizedSource, ExtractedRuleCandidate, ExtractedReferenceCandidate } from './pont-types';

function dedupe<T>(arr: T[], key: (v: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const v of arr) {
    const k = key(v);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out;
}

function extractRuleCandidates(n: NormalizedSource): ExtractedRuleCandidate[] {
  const rules: ExtractedRuleCandidate[] = [];
  const text = n.text;
  // Markdown pattern: "## Rule: X" or "Rule ID: R-..."
  const ruleIdRe = /\b(R-[A-Z0-9_.-]+)\b/g;
  let m: RegExpExecArray | null;
  while ((m = ruleIdRe.exec(text)) !== null) {
    const ruleKey = m[1];
    if (!ruleKey) continue;
    rules.push({
      rule_key: ruleKey,
      name: ruleKey,
      category: n.documentType === 'standard' ? 'standard' : 'general',
      source: n.source.relativePath,
      source_locator: `match:${ruleKey}`,
      verification_status: n.source.sourceType === 'datasheet_fixture' ? 'fixture' : 'needs_review',
    });
  }
  // JSON rule-like objects
  if (n.source.sourceType === 'json' && n.metadata && typeof n.metadata === 'object') {
    const maybeRule = n.metadata as Record<string, unknown>;
    if (typeof maybeRule.name === 'string' && (typeof maybeRule.formula === 'string' || typeof maybeRule.category === 'string' || typeof maybeRule.rule_id === 'string')) {
      rules.push({
        rule_key: String(maybeRule.rule_id || maybeRule.id || maybeRule.name),
        name: String(maybeRule.name),
        category: String(maybeRule.category || 'general'),
        description: typeof maybeRule.description === 'string' ? maybeRule.description : undefined,
        source: n.source.relativePath,
        source_locator: 'json:root',
        verification_status: 'needs_review',
      });
    }
  }
  return dedupe(rules, (r) => r.rule_key + '|' + r.source);
}

function extractReferenceCandidates(n: NormalizedSource): ExtractedReferenceCandidate[] {
  const refs: ExtractedReferenceCandidate[] = [];
  const p = n.source.relativePath.toLowerCase();
  const isCdc = n.documentType === 'cdc_reference' || n.collectionHint === 'rag_cdc' || p.includes('/cdc');
  if (isCdc) {
    refs.push({
      name: n.title || path.basename(n.source.relativePath),
      function: undefined,
      context: n.collectionHint === 'rag_cdc' ? 'cdc' : undefined,
      sourceUrl: undefined,
      version: undefined,
      status: 'needs_review',
    });
  }
  return refs;
}

function extractComponents(n: NormalizedSource): Array<{ name: string; componentType?: string; source: string }> {
  const out: Array<{ name: string; componentType?: string; source: string }> = [];
  const text = n.text;
  // Pattern 1: "# Datasheet - X" / "Composant: X (Y)"
  const m = text.match(/^#\s+Datasheet\s*-\s*(.+)$/mi) || text.match(/^Composant\s*:\s*(.+)$/mi);
  const raw1 = m?.[1]?.trim();
  if (raw1) {
    const typeMatch = raw1.match(/^(.+?)\s*\((.+?)\)\s*$/);
    const name = (typeMatch?.[1] ?? raw1).trim();
    const ctype = typeMatch?.[2]?.trim();
    out.push({
      name,
      componentType: ctype || undefined,
      source: n.source.relativePath,
    });
  }
  // Pattern 2: fixture format "component: X" + optional "component_type: Y"
  const compLine = text.match(/^component\s*:\s*(.+)$/mi);
  if (compLine?.[1]) {
    const typeLine = text.match(/^component_type\s*:\s*(.+)$/mi);
    out.push({
      name: compLine[1].trim(),
      componentType: typeLine?.[1]?.trim() || undefined,
      source: n.source.relativePath,
    });
  }
  return dedupe(out, (c) => c.name + '|' + (c.componentType || ''));
}

export function enrichSource(normalized: NormalizedSource): EnrichedSource {
  const rules = extractRuleCandidates(normalized);
  const references = extractReferenceCandidates(normalized);
  const components = extractComponents(normalized);
  const needs_review: string[] = [];
  if (normalized.documentType === 'unknown') needs_review.push('document_type_unknown');
  if (normalized.collectionHint === 'unknown') needs_review.push('collection_unknown');
  for (const r of rules) if (r.verification_status === 'needs_review') needs_review.push(`rule:${r.rule_key}:needs_review`);
  for (const ref of references) if (ref.status === 'needs_review') needs_review.push(`reference:${ref.name}:needs_review`);
  if (components.length === 0 && normalized.source.sourceType === 'datasheet_fixture') needs_review.push('component_not_extracted');
  return {
    normalized,
    rules,
    references,
    components,
    enrichment: {
      status: needs_review.length > 0 || normalized.warnings.length > 0 ? 'partial' : 'ok',
      needs_review,
    },
  };
}
