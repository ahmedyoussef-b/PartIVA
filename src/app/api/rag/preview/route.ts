import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { fetchUrlAsText } from '@/lib/rag/ingest';
import { smartChunkText } from '@/lib/rag/smart-chunk';
import { suggestRagMetadata } from '@/lib/rag/suggest';
import { canonicalizeSourceUrl, evaluateQuality, makeSmokeQueries, chunkProfileFor } from '@/lib/rag/quality';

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
  if (!source_url) return NextResponse.json({ error: 'source_url requis' }, { status: 400 });

  try {
    const preview = await fetchUrlAsText(source_url);
    const suggestion = suggestRagMetadata({
      title: preview.title,
      source_url: preview.source_url,
      content: preview.content,
      preferredCollection: body.collection === 'rag_cdc' || body.collection === 'rag_spec' ? body.collection : undefined,
    });
    const profile = chunkProfileFor(suggestion.document_type, suggestion.module);
    const chunks = smartChunkText(preview.content, profile).map((c, i) => ({
      index: i + 1,
      section: c.section,
      chars: c.content.length,
      preview: c.content.slice(0, 220),
    }));
    const quality = evaluateQuality(preview.content, preview.source_url);
    const smokeQueries = makeSmokeQueries({ title: preview.title, component: suggestion.component, function: suggestion.function, tags: suggestion.tags, content: preview.content });
    return NextResponse.json({
      ok: true,
      ...preview,
      canonical_url: canonicalizeSourceUrl(preview.source_url),
      contentLength: preview.content.length,
      chunkProfile: profile,
      chunkPreview: { count: chunks.length, chunks: chunks.slice(0, 40) },
      suggestion,
      quality,
      smokeQueries,
      prep: (preview as any).prep || null,
      pipeline: { fetched: true, cleaned: true, chunked: true, saved: false, reviewed: false, indexed: false, smoke_tested: false },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Erreur preview URL';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
