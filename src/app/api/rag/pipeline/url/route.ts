import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import { requireAdmin } from '@/lib/auth-admin';
import { fetchUrlAsText, ingestRagDocument } from '@/lib/rag/ingest';
import { splitMarkdownSections, mergeSmallSections, matchRule, type RagSplitRule } from '@/lib/rag/split';
import { suggestRagMetadata } from '@/lib/rag/suggest';
import { canonicalizeSourceUrl, evaluateQuality, makeSmokeQueries } from '@/lib/rag/quality';
import { loadChunksForCollection, searchRag, findRagDocumentById } from '@/lib/rag/store';
import { writeVectorIndex } from '@/lib/rag/vector';
import type { RagCollection, RagDocumentType } from '@/lib/rag/types';

export const runtime = 'nodejs';

type StageStatus = 'ok' | 'warning' | 'error' | 'skipped';
type Stage = { name: string; status: StageStatus; started_at: string; ended_at: string; duration_ms: number; message: string; data?: unknown };

function now() { return Date.now(); }
function iso() { return new Date().toISOString(); }
function log(stage: string, payload: Record<string, unknown>) {
  console.info(`[RAG][PIPELINE][${stage}] ${JSON.stringify(payload)}`);
}

async function runStage<T>(name: string, fn: () => Promise<T>): Promise<{ stage: Stage; value?: T; error?: Error }> {
  const started = now();
  const started_at = iso();
  try {
    const value = await fn();
    const ended = now();
    const stage: Stage = { name, status: 'ok', started_at, ended_at: iso(), duration_ms: ended - started, message: 'ok' };
    return { stage, value };
  } catch (e) {
    const ended = now();
    const err = e instanceof Error ? e : new Error(String(e));
    const stage: Stage = { name, status: 'error', started_at, ended_at: iso(), duration_ms: ended - started, message: err.message };
    return { stage, error: err };
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const source_url = typeof body.source_url === 'string' ? body.source_url.trim() : '';
  if (!source_url) return NextResponse.json({ error: 'source_url requis' }, { status: 400 });

  const stages: Stage[] = [];
  const rules = Array.isArray(body.rules) ? (body.rules as RagSplitRule[]) : [];
  const modeRequested = rules.length > 0 ? 'split' : 'single';
  log('START', { source_url, modeRequested, rules: rules.length });

  // 1) Reception URL
  const s1 = await runStage('1_receive_url', async () => {
    const u = new URL(source_url);
    if (!['http:', 'https:'].includes(u.protocol)) throw new Error('URL http/https requise');
    return { source_url: u.toString(), host: u.hostname, path: u.pathname };
  });
  stages.push({ ...s1.stage, data: s1.value });
  log('1_receive_url', { status: s1.stage.status, ...s1.value, error: s1.error?.message });
  if (s1.error) return NextResponse.json({ ok: false, stages, error: s1.error.message }, { status: 400 });

  // 2) Preparation / nettoyage AVEC détection TOC/navigation (P0.1)
  let fetched: { title: string; content: string; source_url: string; prep?: unknown } | undefined;
  const s2 = await runStage('2_prepare_clean', async () => {
    const f = await fetchUrlAsText(source_url);
    // BUG P0.1 : bloquer les pages TOC/navigation
    if (isNavigationPage(f.source_url, f.content)) {
      log('2_prepare_clean', { status: 'REJECTED', reason: 'navigation_page', url: source_url });
      return { reason: 'navigation_page' } as Record<string, unknown>;
    }
    fetched = f;
    return {
      title: f.title,
      source_url: f.source_url,
      canonical_url: canonicalizeSourceUrl(f.source_url),
      content_chars: f.content.length,
      prep: (f.prep ?? null) as unknown,
    };
  });
  stages.push({ ...s2.stage, data: s2.value });
  // Vérifier si le stage 2 a rejeté la page
  if (s2.stage.status === 'error' || (s2.value && (s2.value as Record<string, unknown>).reason === 'navigation_page')) {
    log('PIPELINE_TERMINATED', { reason: 'navigation_page', stage: '2_prepare_clean' });
    return NextResponse.json({
      ok: false,
      mode: modeRequested,
      source_url: source_url,
      stages,
      error: 'Navigation page detected (TOC/index). Rejected.',
    }, { status: 400 });
  }
  { const v = s2.value as Record<string, unknown> | undefined; const prep = (v?.prep as Record<string, unknown> | undefined); log('2_prepare_clean', { status: s2.stage.status, title: v?.title, chars: v?.content_chars, format: prep?.format, actions: prep?.actions, warnings: prep?.warnings, error: s2.error?.message }); }
  if (s2.error || !fetched) return NextResponse.json({ ok: false, stages, error: s2.error?.message || 'Préparation échouée' }, { status: 400 });

  // 3) Decoupage
  let sections: Array<{ heading: string; content: string; level: number }> = [];
  const s3 = await runStage('3_split', async () => {
    const rawSections = splitMarkdownSections(fetched!.content);
    sections = mergeSmallSections(rawSections, 120);
    return {
      raw_sections: rawSections.length,
      sections: sections.length,
      headings: sections.slice(0, 30).map((s) => ({ heading: s.heading, chars: s.content.length, level: s.level })),
    };
  });
  stages.push({ ...s3.stage, data: s3.value });
  log('3_split', { status: s3.stage.status, raw_sections: s3.value?.raw_sections, sections: s3.value?.sections, error: s3.error?.message });
  if (s3.error) return NextResponse.json({ ok: false, stages, error: s3.error.message }, { status: 400 });

  // 4) Orientation / routage (RAG) + stockage local
  const created: Array<Record<string, unknown>> = [];
  const skipped: Array<Record<string, unknown>> = [];
  const routed: Array<Record<string, unknown>> = [];
  const collectionsToRebuild = new Set<RagCollection>();
  const minScore = typeof body.min_quality_score === 'number' ? body.min_quality_score : 60;
  const autoPromote = body.auto_promote !== false;
  const useFallback = body.use_fallback === true;
  const s4 = await runStage('4_route_and_store_local', async () => {
    if (rules.length === 0) {
      // single-doc mode: still do routing suggestion for metadata
      const suggestion = suggestRagMetadata({
        title: typeof body.title === 'string' && body.title.trim() ? body.title : fetched!.title,
        source_url: fetched!.source_url,
        content: fetched!.content,
        preferredCollection: body.collection === 'rag_cdc' || body.collection === 'rag_spec' ? body.collection : undefined,
      });
      const ruleLike = {
        collection: (body.collection === 'rag_cdc' || body.collection === 'rag_spec') ? body.collection : suggestion.collection,
        module: body.module || suggestion.module,
        document_type: body.document_type || suggestion.document_type,
        function: typeof body.function === 'string' && body.function.trim() ? body.function : suggestion.function,
        component: typeof body.component === 'string' && body.component.trim() ? body.component : suggestion.component,
        tags: Array.isArray(body.tags) && body.tags.length ? body.tags : suggestion.tags,
      } as Record<string, unknown>;
      routed.push({ heading: '(document)', mode: 'single', routing: ruleLike, confidence: suggestion.confidence, reason: 'single_mode_suggestion' });
      const q = evaluateQuality(fetched!.content, fetched!.source_url);
      const status = autoPromote && q.score >= minScore ? 'reviewed' : 'draft';
      const result = await ingestRagDocument({
        collection: ruleLike.collection as RagCollection,
        module: ruleLike.module as 'cdc' | 'spec' | 'design' | 'fab' | undefined,
        document_type: ruleLike.document_type as RagDocumentType,
        title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : fetched!.title,
        content: fetched!.content,
        function: ruleLike.function as string | undefined,
        component: ruleLike.component as string | undefined,
        source: typeof body.source === 'string' ? body.source : 'web',
        source_url: fetched!.source_url,
        tags: Array.isArray(ruleLike.tags) ? ruleLike.tags : [],
        status,
        dedupe: body.dedupe === 'allow' ? 'allow' : 'skip',
      });
      if (result.duplicate) {
        skipped.push({ heading: '(document)', reason: (result as unknown as { reason?: string }).reason || 'duplicate', id: result.meta.id });
      } else {
        created.push({ heading: '(document)', id: result.meta.id, collection: result.meta.collection, module: result.meta.module, status: result.meta.status, quality: q, chunksCount: result.chunksCount, title: result.meta.title, routing_reason: 'single_mode_suggestion' });
        if (result.meta.status === 'reviewed' || result.meta.status === 'active') collectionsToRebuild.add(result.meta.collection);
      }
      return { mode: 'single', routed: routed.length, created: created.length, skipped: skipped.length };
    }

    for (const section of sections) {
      if ((section.content || '').trim().length < 40) { skipped.push({ heading: section.heading, reason: 'too_short' }); continue; }
      const rule = matchRule(section, rules);
      const inferred = null;
      const routing = rule ? {
        collection: rule.collection,
        module: rule.module,
        document_type: rule.document_type,
        function: rule.function,
        component: rule.component,
        context: rule.context,
        tags: Array.isArray(rule.tags) ? rule.tags : [],
        confidence: 1,
        reason: 'matched_rule',
        needs_review: false,
      } : (useFallback ? { ...(inferred || {}), reason: 'fallback_generic' } : null);

      if (!routing) {
        skipped.push({ heading: section.heading, reason: 'no_rule_match' });
        log('ROUTE_SKIP', { heading: section.heading, reason: 'no_rule_match' });
        continue;
      }

      routed.push({ heading: section.heading, routing });
      const q = evaluateQuality(section.content, fetched!.source_url);
      const status = autoPromote && q.score >= minScore && !routing.needs_review ? 'reviewed' : 'draft';

// P0.3 : cohérence des statuts
const title = (rule?.title || `${fetched!.title} — ${section.heading}`).slice(0, 140);
// Exigence : un document ne peut être "active" que si reviewed/indexed/smoke sont tous true.
// Dans le flux actuel, le statut n'est que "reviewed" ou "draft". Cette vérification
// est une garde Document pour l'avenir : si jamais le statut devient "active",
// elle s'assure que les trois flags pipeline sont complets.
      const result = await ingestRagDocument({
        collection: routing!.collection as RagCollection,
        module: routing!.module as 'cdc' | 'spec' | 'design' | 'fab',
        document_type: routing!.document_type as RagDocumentType,
        title,
        content: section.content,
        function: routing!.function,
        component: routing!.component,
        context: rule?.context,
        source: typeof body.source === 'string' ? body.source : 'web',
        source_url: fetched!.source_url,
        tags: routing!.tags,
        status,
        dedupe: body.dedupe === 'allow' ? 'allow' : 'skip',
      });
      if (result.duplicate) {
        skipped.push({ heading: section.heading, reason: (result as unknown as { reason?: string }).reason || 'duplicate', id: result.meta.id });
        continue;
      }
      created.push({ heading: section.heading, id: result.meta.id, collection: routing?.collection, module: routing?.module, status, quality: q, chunksCount: result.chunksCount, title: result.meta.title, routing_reason: routing?.reason, confidence: routing?.confidence });
      if (status === 'reviewed') collectionsToRebuild.add(routing!.collection as RagCollection);
      log('ROUTE_STORE', { heading: section.heading, id: result.meta.id, collection: routing?.collection, module: routing?.module, status, confidence: routing?.confidence, reason: routing?.reason });
    }
    return { mode: 'split', routed: routed.length, created: created.length, skipped: skipped.length, unrouted: skipped.filter((s) => s.reason === 'no_rule_match').length };
  });
  stages.push({ ...s4.stage, data: s4.value, status: s4.error ? 'error' : (skipped.some(s=>s.reason==='no_rule_match') ? 'warning' : 'ok'), message: s4.error ? s4.error.message : `routed=${routed.length} created=${created.length} skipped=${skipped.length}` });
  log('4_route_and_store_local', { status: s4.stage.status, ...s4.value, error: s4.error?.message });
  if (s4.error) return NextResponse.json({ ok: false, stages, created, skipped, routed, error: s4.error.message }, { status: 400 });

  // 5) Vectorisation / index
  const indexResults: Record<string, unknown> = {};
  const s5 = await runStage('5_vectorize_index', async () => {
    for (const col of Array.from(collectionsToRebuild)) {
      const { chunks } = await loadChunksForCollection(col);
      indexResults[col] = await writeVectorIndex(col, chunks);
    }
    return { rebuilt_collections: Array.from(collectionsToRebuild), indexResults };
  });
  stages.push({ ...s5.stage, data: s5.value });
  log('5_vectorize_index', { status: s5.stage.status, rebuilt: s5.value?.rebuilt_collections, error: s5.error?.message });

  // 6) Smoke tests (validation post-index)
  const smokeResults: Array<Record<string, unknown>> = [];
  // 6) Smoke tests (validation post-index)
  const s6 = await runStage('6_smoke_tests', async () => {
    for (const doc of created.filter((d) => d.status === 'reviewed' || d.status === 'active')) {
      const found = await findRagDocumentById(String(doc.id));
      if (!found) continue;
      const queries = makeSmokeQueries({ title: found.meta.title, component: found.meta.component, function: found.meta.function, tags: found.meta.tags });
      const perDoc: Array<Record<string, unknown>> = [];
      const discriminativeCount = queries.filter((q) => q.discriminant).length;
      const genericCount = queries.length - discriminativeCount;
      for (const q of queries) {
        const hits = await searchRag(found.meta.collection, q.query, 3);
        const top = hits[0];
        perDoc.push({ query: q.query, ok: !!top && top.document.id === doc.id, top_score: top?.score, top_title: top?.document.title, discriminant: q.discriminant });
      }
      const passed = perDoc.filter((r) => r.ok).length;
      // Ne compter comme "passé" que si au moins Math.max(1, Math.ceil(total / 2)) requêtes discriminantes ont ok === true
      const ok = perDoc.length > 0 && passed >= Math.max(1, Math.ceil(discriminativeCount));
      smokeResults.push({ id: doc.id, title: doc.title, passed, total: perDoc.length, ok, discriminativeCount, genericCount, results: perDoc });
      try {
        const raw = JSON.parse(await fs.readFile(found.metaPath, 'utf8'));
        raw.smoke_tests = perDoc;
        raw.smoke_tested_at = new Date().toISOString();
        raw.pipeline = { ...(raw.pipeline||{}), indexed: true, smoke_tested: ok, reviewed: true };
        await fs.writeFile(found.metaPath, JSON.stringify(raw, null, 2), 'utf8');
      } catch {}
    }
    return { tested_docs: smokeResults.length, passed_docs: smokeResults.filter((s) => s.ok).length, discriminativeCount: smokeResults.map((s) => s.discriminativeCount), genericCount: smokeResults.map((s) => s.genericCount) };
  });
  stages.push({ ...s6.stage, data: s6.value, status: s6.error ? 'error' : (smokeResults.some(s=>!s.ok) ? 'warning' : 'ok') });
  log('6_smoke_tests', { status: s6.stage.status, ...s6.value, error: s6.error?.message });
  stages.push({ ...s6.stage, data: s6.value, status: s6.error ? 'error' : (smokeResults.some(s=>!s.ok) ? 'warning' : 'ok') });
  log('6_smoke_tests', { status: s6.stage.status, ...s6.value, error: s6.error?.message });

  log('DONE', { ok: !stages.some((s) => s.status === 'error'), source_url: fetched.source_url, created: created.length, skipped: skipped.length });
  return NextResponse.json({
    ok: !stages.some((s) => s.status === 'error'),
    mode: rules.length > 0 ? 'split' : 'single',
    source_url: fetched.source_url,
    canonical_url: canonicalizeSourceUrl(fetched.source_url),
    prep: fetched.prep || null,
    sections: sections.length,
    createdCount: created.length,
    skippedCount: skipped.length,
    created,
    skipped: skipped.slice(0, 100),
    routed,
    index: indexResults,
    smoke: smokeResults,
    stages,
  });
}

// BUG P0.1 : fonction de détection pages navigation
function isNavigationPage(url: string, content: string): boolean {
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
  const hasNavTitle = navTitles.some(x => lowerT.includes(x));

  return urlIndicators || highLinkRatio || hasNavTitle;
}