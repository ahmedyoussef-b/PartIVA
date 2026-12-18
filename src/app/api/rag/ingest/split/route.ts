import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { fetchUrlAsText, ingestRagDocument } from '@/lib/rag/ingest';
import { fallbackSplitRule, matchRule, mergeSmallSections, splitMarkdownSections, type RagSplitRule } from '@/lib/rag/split';
import type { RagCollection, RagDocumentType } from '@/lib/rag/types';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const source_url = typeof body.source_url === 'string' ? body.source_url.trim() : '';
  let content = typeof body.content === 'string' ? body.content : '';
  let title = typeof body.title === 'string' ? body.title.trim() : '';
  const rules = Array.isArray(body.rules) ? (body.rules as RagSplitRule[]) : [];
  const defaultStatus = body.status === 'active' || body.status === 'reviewed' || body.status === 'draft' ? body.status : 'draft';

  if (!source_url && !content.trim()) return NextResponse.json({ error: 'source_url ou content requis' }, { status: 400 });
  const useFallback = body.use_fallback === true;
  if (rules.length === 0 && !useFallback) return NextResponse.json({ error: 'rules[] requis (ou use_fallback=true)' }, { status: 400 });

  try {
    if (!content.trim() && source_url) {
      const fetched = await fetchUrlAsText(source_url);
      content = fetched.content;
      title = title || fetched.title;
    }

    const sections = mergeSmallSections(splitMarkdownSections(content), 120);
    const created: Array<Record<string, unknown>> = [];
    const skipped: Array<Record<string, unknown>> = [];
    const useFallbackLocal = body.use_fallback === true;

    for (const section of sections) {
      if ((section.content || '').trim().length < 40) { skipped.push({ heading: section.heading, reason: 'too_short' }); continue; }
      const rule = matchRule(section, rules) || (useFallbackLocal ? fallbackSplitRule(section) : null);
      if (!rule) {
        skipped.push({ heading: section.heading, reason: 'no_rule_match' });
        continue;
      }
      const docTitle = (rule.title || `${title || 'Document'} — ${section.heading}`).slice(0, 140);
      const result = await ingestRagDocument({
        collection: rule.collection as RagCollection,
        module: rule.module,
        document_type: rule.document_type as RagDocumentType,
        title: docTitle,
        content: section.content,
        function: rule.function,
        component: rule.component,
        context: rule.context,
        source: typeof body.source === 'string' ? body.source : 'web',
        source_url: source_url || undefined,
        tags: Array.isArray(rule.tags) ? rule.tags : [],
        status: rule.status || defaultStatus,
        dedupe: body.dedupe === 'allow' ? 'allow' : 'skip',
      });
      if (result.duplicate) {
        skipped.push({ heading: section.heading, reason: 'duplicate', existing_id: result.meta.id, path: result.meta.normalized_path });
        continue;
      }
      created.push({
        heading: section.heading,
        collection: rule.collection,
        document_type: rule.document_type,
        module: rule.module,
        id: result.meta.id,
        chunks: result.chunksCount,
        path: result.meta.normalized_path,
      });
    }

    const duplicates = created.length === 0 ? skipped.filter((x:any)=>x.reason==='duplicate').length : skipped.filter((x:any)=>x.reason==='duplicate').length;
    console.info('[RAG][INGEST_SPLIT]', { source_url: source_url || '(inline)', sections: sections.length, created: created.length, skipped: skipped.length, duplicates });
    return NextResponse.json({ ok: true, title, source_url: source_url || null, sections: sections.length, createdCount: created.length, skippedCount: skipped.length, duplicates, created, skipped: skipped.slice(0, 50) });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Erreur ingestion split';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
