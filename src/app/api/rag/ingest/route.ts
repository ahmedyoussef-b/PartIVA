import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { fetchUrlAsText, ingestRagDocument } from '@/lib/rag/ingest';
import { suggestRagMetadata } from '@/lib/rag/suggest';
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
  const collection = body.collection as RagCollection;
  const document_type = body.document_type as RagDocumentType;
  const mode = body.mode === 'url' ? 'url' : 'text';

  if (collection !== 'rag_cdc' && collection !== 'rag_spec') {
    return NextResponse.json({ error: 'collection requise (rag_cdc|rag_spec)' }, { status: 400 });
  }
  if (typeof document_type !== 'string') {
    return NextResponse.json({ error: 'document_type requis' }, { status: 400 });
  }

  try {
    const urls = Array.isArray(body.source_urls) ? body.source_urls.map(String).filter(Boolean).slice(0, 10) : null;
    if (mode === 'url' && urls && urls.length > 0) {
      const results = [];
      const autoMeta = body.auto_metadata !== false;
      for (const source_url of urls) {
        const fetched = await fetchUrlAsText(source_url);
        const suggestion = autoMeta ? suggestRagMetadata({ title: fetched.title, source_url: fetched.source_url, content: fetched.content, preferredCollection: collection }) : null;
        const result = await ingestRagDocument({
          collection: (suggestion?.collection || collection) as RagCollection,
          module: (body.module === 'cdc' || body.module === 'spec' || body.module === 'design' || body.module === 'fab') ? body.module : suggestion?.module,
          document_type: (suggestion?.document_type || document_type) as RagDocumentType,
          title: fetched.title,
          content: fetched.content,
          function: typeof body.function === 'string' && body.function.trim() ? body.function : suggestion?.function,
          component: typeof body.component === 'string' && body.component.trim() ? body.component : suggestion?.component,
          context: typeof body.context === 'string' ? body.context : undefined,
          source: typeof body.source === 'string' ? body.source : 'web',
          source_url: fetched.source_url,
          version: typeof body.version === 'string' ? body.version : undefined,
          tags: Array.isArray(body.tags) && body.tags.length > 0 ? body.tags.map(String) : (suggestion?.tags || []),
          status: body.status === 'active' || body.status === 'reviewed' || body.status === 'draft' ? body.status : 'draft',
        });
        console.info('[RAG][INGEST]', { collection: result.meta.collection, document_type: result.meta.document_type, mode, id: result.meta.id, chunks: result.chunksCount, status: result.meta.status, source_url: fetched.source_url, duplicate: result.duplicate || false });
        results.push({ ...result, suggestion });
      }
      return NextResponse.json({ ok: true, count: results.length, results });
    }

    let title = typeof body.title === 'string' ? body.title : '';
    let content = typeof body.content === 'string' ? body.content : '';
    let source_url = typeof body.source_url === 'string' ? body.source_url : undefined;

    if (mode === 'url') {
      if (!source_url) return NextResponse.json({ error: 'source_url requis (mode=url)' }, { status: 400 });
      const fetched = await fetchUrlAsText(source_url);
      title = title || fetched.title;
      content = content || fetched.content;
      source_url = fetched.source_url;
    }

    const result = await ingestRagDocument({
      collection,
      module: body.module === 'cdc' || body.module === 'spec' || body.module === 'design' || body.module === 'fab' ? body.module : undefined,
      document_type,
      title,
      content,
      function: typeof body.function === 'string' ? body.function : undefined,
      component: typeof body.component === 'string' ? body.component : undefined,
      context: typeof body.context === 'string' ? body.context : undefined,
      source: typeof body.source === 'string' ? body.source : (mode === 'url' ? 'web' : 'manual'),
      source_url,
      version: typeof body.version === 'string' ? body.version : undefined,
      tags: Array.isArray(body.tags) ? body.tags.map(String) : undefined,
      status: body.status === 'active' || body.status === 'reviewed' || body.status === 'draft' ? body.status : 'draft',
    });

    console.info('[RAG][INGEST]', { collection, document_type, mode, id: result.meta.id, chunks: result.chunksCount, status: result.meta.status });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Erreur ingestion RAG';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
