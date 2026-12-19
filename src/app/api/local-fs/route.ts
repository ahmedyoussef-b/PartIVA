import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ROOT = path.join(process.cwd(), 'data', 'bdd-local');

type Node = { id: string; name: string; type: 'folder' | 'file'; path: string; children?: Node[]; size?: number };

function safeRel(input: unknown) {
  const raw = String(input ?? '').replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!raw) return '';
  const norm = path.posix.normalize(raw);
  if (norm === '.' || norm === './') return '';
  if (norm.startsWith('..') || norm.includes('/../') || path.isAbsolute(norm)) {
    throw new Error('Chemin invalide');
  }
  return norm;
}

function absFromRel(rel: string) {
  const abs = path.resolve(ROOT, rel);
  const root = path.resolve(ROOT);
  if (!abs.startsWith(root)) throw new Error('Chemin invalide');
  return abs;
}

async function ensureRoot() {
  await fs.mkdir(ROOT, { recursive: true });
  await fs.mkdir(path.join(ROOT, 'magasin'), { recursive: true });
}

async function walk(dirAbs: string, baseAbs: string): Promise<Node[]> {
  let entries: import('node:fs').Dirent[] = [];
  try { entries = await fs.readdir(dirAbs, { withFileTypes: true }); } catch { return []; }
  entries.sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1;
    if (!a.isDirectory() && b.isDirectory()) return 1;
    return a.name.localeCompare(b.name);
  });
  const out: Node[] = [];
  for (const ent of entries) {
    const abs = path.join(dirAbs, ent.name);
    const rel = path.relative(baseAbs, abs).replace(/\\/g, '/');
    if (ent.isDirectory()) {
      out.push({ id: rel, name: ent.name, type: 'folder', path: rel, children: await walk(abs, baseAbs) });
    } else {
      let size: number | undefined;
      try { size = (await fs.stat(abs)).size; } catch {}
      out.push({ id: rel, name: ent.name, type: 'file', path: rel, size });
    }
  }
  return out;
}

async function readPreview(abs: string) {
  const stat = await fs.stat(abs);
  if (stat.size > 200_000) {
    const buf = await fs.readFile(abs);
    return { content: buf.subarray(0, 200_000).toString('utf8'), truncated: true, size: stat.size };
  }
  const content = await fs.readFile(abs, 'utf8');
  return { content, truncated: false, size: stat.size };
}

export async function GET(req: NextRequest) {
  try {
    await ensureRoot();
    const url = new URL(req.url);
    const rel = safeRel(url.searchParams.get('path') || '');
    const op = url.searchParams.get('op') || 'tree';
    if (op === 'read') {
      const abs = absFromRel(rel);
      const st = await fs.stat(abs);
      if (st.isDirectory()) return NextResponse.json({ ok: false, error: 'Lecture impossible sur un dossier' }, { status: 400 });
      const preview = await readPreview(abs);
      return NextResponse.json({ ok: true, path: rel, name: path.basename(abs), ...preview });
    }
    const tree = await walk(ROOT, ROOT);
    return NextResponse.json({ ok: true, root: 'data/bdd-local', tree });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: String((e as {message?:unknown})?.message || e) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureRoot();
    const body = await req.json() as Record<string, unknown>;
    const action = String(body?.action || '');
    if (action === 'mkdir') {
      const rel = safeRel(body?.path);
      if (!rel) return NextResponse.json({ ok: false, error: 'path requis' }, { status: 400 });
      await fs.mkdir(absFromRel(rel), { recursive: true });
      return NextResponse.json({ ok: true });
    }
    if (action === 'write') {
      const rel = safeRel(body?.path);
      if (!rel) return NextResponse.json({ ok: false, error: 'path requis' }, { status: 400 });
      const abs = absFromRel(rel);
      await fs.mkdir(path.dirname(abs), { recursive: true });
      await fs.writeFile(abs, String(body?.content ?? ''), 'utf8');
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false, error: 'action invalide' }, { status: 400 });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: String((e as {message?:unknown})?.message || e) }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureRoot();
    const body = await req.json() as Record<string, unknown>;
    const action = String(body?.action || '');
    if (action === 'rename') {
      const from = safeRel(body?.from);
      const to = safeRel(body?.to);
      if (!from || !to) return NextResponse.json({ ok: false, error: 'from/to requis' }, { status: 400 });
      const absFrom = absFromRel(from);
      const absTo = absFromRel(to);
      await fs.mkdir(path.dirname(absTo), { recursive: true });
      await fs.rename(absFrom, absTo);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: false, error: 'action invalide' }, { status: 400 });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: String((e as {message?:unknown})?.message || e) }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await ensureRoot();
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const rel = safeRel(body?.path);
    if (!rel) return NextResponse.json({ ok: false, error: 'path requis' }, { status: 400 });
    const abs = absFromRel(rel);
    await fs.rm(abs, { recursive: true, force: true });
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: String((e as {message?:unknown})?.message || e) }, { status: 500 });
  }
}
