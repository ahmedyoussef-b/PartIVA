import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';

export const runtime = 'nodejs';

async function rmrf(target: string) {
  await fs.rm(target, { recursive: true, force: true });
}

async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true });
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { confirm?: string; scope?: string };
  if (body.confirm !== 'RESET_RAG') {
    return NextResponse.json({ error: 'Confirmation requise: confirm="RESET_RAG"' }, { status: 400 });
  }

  const root = process.cwd();
  const ragDataDir = path.join(root, 'rag_data');
  const ragCdc = path.join(ragDataDir, 'rag_cdc');
  const ragSpec = path.join(ragDataDir, 'rag_spec');
  const vectorDir = path.join(root, 'vector');

  // reset complet: vider tout rag_data et tout vector
  await rmrf(ragDataDir);
  await rmrf(vectorDir);

  // recreate clean structure
  await ensureDir(ragCdc);
  await ensureDir(ragSpec);
  await ensureDir(vectorDir);
  await fs.writeFile(path.join(ragCdc, '.gitkeep'), '', 'utf8');
  await fs.writeFile(path.join(ragSpec, '.gitkeep'), '', 'utf8');

  console.info('[RAG][RESET]', { scope: body.scope || 'all' });
  return NextResponse.json({ ok: true, reset: ['rag_data/* (vidé)', 'vector/* (vidé)', 'rag_data/rag_cdc recréé', 'rag_data/rag_spec recréé', 'vector recréé'] });
}
