import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import { kctDoctor, kctPlacementOptimize } from '@/lib/pcb/kct-bridge';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface PlaceKctBody {
  boardPath?: string;
  iterations?: number;
  timeoutMs?: number;
}

export async function POST(req: Request) {
  const started = Date.now();
  try {
    const body = (await req.json().catch(() => ({}))) as PlaceKctBody;
    const boardPath = typeof body.boardPath === 'string' ? body.boardPath.trim() : '';
    const iterations =
      typeof body.iterations === 'number' && Number.isFinite(body.iterations) && body.iterations > 0
        ? Math.floor(body.iterations)
        : undefined;
    const timeoutMs =
      typeof body.timeoutMs === 'number' && Number.isFinite(body.timeoutMs) && body.timeoutMs > 0
        ? Math.floor(body.timeoutMs)
        : undefined;

    if (!boardPath) {
      return NextResponse.json({ ok: false, error: 'boardPath requis', stage: 'placement' }, { status: 400 });
    }
    if (!boardPath.toLowerCase().endsWith('.kicad_pcb')) {
      return NextResponse.json(
        { ok: false, error: 'boardPath doit etre un .kicad_pcb', stage: 'placement' },
        { status: 400 },
      );
    }
    try {
      await fs.access(boardPath);
    } catch {
      return NextResponse.json(
        { ok: false, error: `board introuvable: ${boardPath}`, stage: 'placement' },
        { status: 400 },
      );
    }

    const placedPath = boardPath.replace(/\.kicad_pcb$/i, '.placed.kicad_pcb');
    if (placedPath === boardPath) {
      return NextResponse.json(
        { ok: false, error: 'placedPath identique a boardPath refuse', stage: 'placement' },
        { status: 400 },
      );
    }

    let doctor;
    try {
      doctor = await kctDoctor();
    } catch (e) {
      return NextResponse.json(
        { ok: false, error: e instanceof Error ? e.message : 'kct doctor echoue', stage: 'doctor' },
        { status: 400 },
      );
    }

    const placement = await kctPlacementOptimize(boardPath, placedPath, { iterations, timeoutMs });
    if (!placement.ok) {
      console.warn('[KCT][PLACE][FAIL]', {
        boardPath,
        exitCode: placement.exitCode,
        stderr: placement.stderr.slice(0, 400),
      });
      return NextResponse.json(
        {
          ok: false,
          error: `kct placement optimize echoue (exit ${placement.exitCode}): ${placement.stderr.slice(0, 400)}`,
          stage: 'placement',
        },
        { status: 400 },
      );
    }

    try {
      await fs.access(placedPath);
    } catch {
      return NextResponse.json(
        { ok: false, error: `fichier place non produit: ${placedPath}`, stage: 'placement' },
        { status: 400 },
      );
    }

    const durationMs = Date.now() - started;
    console.info('[KCT][PLACE]', {
      boardPath,
      placedPath,
      iterations: iterations ?? 1000,
      durationMs,
    });
    return NextResponse.json({
      ok: true,
      placedPath,
      doctor: { version: doctor.version, kicadCompat: doctor.kicadCompat },
      durationMs,
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : 'Erreur interne kct', stage: 'internal' },
      { status: 500 },
    );
  }
}
