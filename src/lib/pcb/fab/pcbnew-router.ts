import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import path from 'node:path';

const execAsync = promisify(exec);

function findKicadPython(): string | null {
  const candidates = [
    'C:\\Program Files\\KiCad\\10.0\\bin\\python.exe',
    'C:\\Program Files\\KiCad\\9.0\\bin\\python.exe',
  ];
  for (const c of candidates) if (existsSync(c)) return c;
  return null;
}

function scriptPath(): string {
  return path.join(process.cwd(), 'src', 'lib', 'pcb', 'fab', 'kicad_dsn_ses.py');
}

export async function exportDsnWithPcbnew(boardPath: string, dsnPath: string): Promise<{ ok: boolean; detail: string }> {
  const py = findKicadPython();
  if (!py) return { ok: false, detail: 'KiCad python.exe introuvable' };
  const script = scriptPath();
  if (!existsSync(script)) return { ok: false, detail: 'kicad_dsn_ses.py introuvable' };
  try {
    const cmd = `"${py}" "${script}" export-dsn "${boardPath}" "${dsnPath}"`;
    const { stdout, stderr } = await execAsync(cmd, { timeout: 120000, maxBuffer: 4 * 1024 * 1024 });
    const ok = existsSync(dsnPath);
    return { ok, detail: ok ? `DSN exporté via pcbnew. ${stdout.trim()}` : `Export DSN échoué. ${stderr.slice(-300)}` };
  } catch (e: unknown) {
    const er = e as { stderr?: unknown; message?: unknown };
    const ok = existsSync(dsnPath);
    if (ok) return { ok: true, detail: `DSN exporté (warning process). ${String(er?.message || e).slice(-200)}` };
    return { ok: false, detail: `Export DSN pcbnew échec: ${String(er?.stderr || er?.message || e).slice(-400)}` };
  }
}

export async function importSesWithPcbnew(boardPath: string, sesPath: string, outPath: string): Promise<{ ok: boolean; detail: string }> {
  const py = findKicadPython();
  if (!py) return { ok: false, detail: 'KiCad python.exe introuvable' };
  const script = scriptPath();
  if (!existsSync(script)) return { ok: false, detail: 'kicad_dsn_ses.py introuvable' };
  try {
    const cmd = `"${py}" "${script}" import-ses "${boardPath}" "${sesPath}" "${outPath}"`;
    const { stdout, stderr } = await execAsync(cmd, { timeout: 120000, maxBuffer: 4 * 1024 * 1024 });
    const ok = existsSync(outPath);
    return { ok, detail: ok ? `SES importé via pcbnew. ${stdout.trim()}` : `Import SES échoué. ${stderr.slice(-300)}` };
  } catch (e: unknown) {
    const er = e as { stderr?: unknown; message?: unknown };
    const ok = existsSync(outPath);
    if (ok) return { ok: true, detail: `SES importé (warning process). ${String(er?.message || e).slice(-200)}` };
    return { ok: false, detail: `Import SES pcbnew échec: ${String(er?.stderr || er?.message || e).slice(-400)}` };
  }
}

export function hasKicadPython(): boolean {
  return !!findKicadPython();
}
