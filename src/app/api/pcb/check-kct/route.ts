import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import { kctCheck, kctDoctor } from '@/lib/pcb/kct-bridge';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface CheckKctBody {
  boardPath?: string;
  mfr?: string;
  timeoutMs?: number;
}

// DRC consultatif : ne bloque pas le pipeline et ne touche jamais au verdict
// VERT/ROUGE du DRC kicad-cli referent (D1, src/lib/pcb/drc.ts inchange).
export async function POST(req: Request) {
  const started = Date.now();
  try {
    const body = (await req.json().catch(() => ({}))) as CheckKctBody;
    const boardPath = typeof body.boardPath === 'string' ? body.boardPath.trim() : '';
    const mfr = typeof body.mfr === 'string' && body.mfr.trim() ? body.mfr.trim() : undefined;
    const timeoutMs =
      typeof body.timeoutMs === 'number' && Number.isFinite(body.timeoutMs) && body.timeoutMs > 0
        ? Math.floor(body.timeoutMs)
        : undefined;

    if (!boardPath) {
      return NextResponse.json({ ok: false, error: 'boardPath requis', stage: 'check' }, { status: 400 });
    }
    if (!boardPath.toLowerCase().endsWith('.kicad_pcb')) {
      return NextResponse.json(
        { ok: false, error: 'boardPath doit etre un .kicad_pcb', stage: 'check' },
        { status: 400 },
      );
    }
    try {
      await fs.access(boardPath);
    } catch {
      return NextResponse.json(
        { ok: false, error: `board introuvable: ${boardPath}`, stage: 'check' },
        { status: 400 },
      );
    }

    try {
      await kctDoctor();
    } catch (e) {
      return NextResponse.json(
        { ok: false, error: e instanceof Error ? e.message : 'kct doctor echoue', stage: 'doctor' },
        { status: 400 },
      );
    }

    const result = await kctCheck(boardPath, { mfr, timeoutMs });
    if (result.status === 'error') {
      console.warn('[KCT][CHECK][FAIL]', {
        boardPath,
        exitCode: result.exitCode,
        stderr: result.stderr.slice(0, 400),
      });
      return NextResponse.json(
        {
          ok: false,
          error: `kct check n'a pas pu s'executer (exit ${result.exitCode}): ${result.stderr.slice(0, 400)}`,
          stage: 'check',
        },
        { status: 400 },
      );
    }

    const durationMs = Date.now() - started;
    console.info('[KCT][CHECK]', {
      boardPath,
      status: result.status,
      exitCode: result.exitCode,
      durationMs,
    });
    return NextResponse.json({ ok: true, status: result.status, report: result.report, durationMs });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : 'Erreur interne kct', stage: 'internal' },
      { status: 500 },
    );
  }
}
