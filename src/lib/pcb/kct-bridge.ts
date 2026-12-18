// Pont Node -> kicad-tools (kct) : préflight et placement du Module 3.
// Aucune installation automatique : si kct est absent, échec explicite.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const MAX_BUFFER = 20 * 1024 * 1024;

export interface KctDoctorResult {
  ok: boolean;
  version?: string;
  kicadCompat?: string;
  raw: unknown;
}

export interface KctPlacementResult {
  ok: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
}

export interface KctCheckResult {
  ok: boolean; // true si exit 0, false si exit 1 ou 2
  exitCode: number; // 0, 1, 2 (pas 5)
  status: 'pass' | 'fail' | 'incomplete' | 'error';
  report: unknown; // JSON parse (structure confirmee partiellement : verdict/exit_code)
  stdout: string;
  stderr: string;
}

interface ExecFileError {
  code?: number | string;
  stdout?: string;
  stderr?: string;
  message?: string;
}

interface DoctorJson {
  installed_version?: unknown;
  environment?: { checks?: Array<{ name?: string; status?: string; detail?: string }> };
}

export function resolveKctPath(): string {
  const env = process.env.PARTIVA_KCT_CLI?.trim();
  if (env) return env;
  throw new Error('PARTIVA_KCT_CLI non defini - kct introuvable.');
}

export async function kctDoctor(): Promise<KctDoctorResult> {
  const bin = resolveKctPath();
  let stdout = '';
  try {
    const r = (await execFileAsync(bin, ['doctor', '--format', 'json'], {
      timeout: 30_000,
      windowsHide: true,
      maxBuffer: MAX_BUFFER,
    })) as { stdout: string; stderr: string };
    stdout = r.stdout;
  } catch (e) {
    const err = e as ExecFileError;
    const detail = (err.stderr || err.message || '').slice(0, 1000);
    throw new Error(`kct doctor a echoue (exit ${String(err.code ?? '?')}): ${detail}`);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(stdout);
  } catch {
    throw new Error('kct doctor: JSON invalide');
  }

  const obj = raw as DoctorJson;
  const version = typeof obj.installed_version === 'string' ? obj.installed_version : undefined;
  const kicadCheck = Array.isArray(obj.environment?.checks)
    ? obj.environment.checks.find((c) => c?.name === 'kicad-cli')
    : undefined;
  const kicadCompat = kicadCheck
    ? `${kicadCheck.status ?? '?'}: ${kicadCheck.detail ?? ''}`.trim()
    : undefined;

  return { ok: true, version, kicadCompat, raw };
}

export async function kctPlacementOptimize(
  boardPath: string,
  placedPath: string,
  opts?: { iterations?: number; timeoutMs?: number },
): Promise<KctPlacementResult> {
  if (!boardPath || !placedPath) throw new Error('boardPath et placedPath requis');
  if (placedPath === boardPath) {
    throw new Error('placedPath identique a boardPath refuse (pas d ecriture in-place)');
  }

  const bin = resolveKctPath();
  const args = [
    'placement',
    'optimize',
    boardPath,
    '--iterations',
    String(opts?.iterations ?? 1000),
    '-o',
    placedPath,
    '--format',
    'json',
  ];

  try {
    const r = (await execFileAsync(bin, args, {
      timeout: opts?.timeoutMs ?? 120_000,
      windowsHide: true,
      maxBuffer: MAX_BUFFER,
    })) as { stdout: string; stderr: string };
    return { ok: true, exitCode: 0, stdout: r.stdout, stderr: r.stderr };
  } catch (e) {
    const err = e as ExecFileError;
    return {
      ok: false,
      exitCode: typeof err.code === 'number' ? err.code : -1,
      stdout: err.stdout ?? '',
      stderr: err.stderr ?? err.message ?? '',
    };
  }
}

// DRC consultatif via kct check (D1 : kicad-cli reste le referent du verdict).
export async function kctCheck(
  boardPath: string,
  opts?: { mfr?: string; timeoutMs?: number },
): Promise<KctCheckResult> {
  if (!boardPath) throw new Error('boardPath requis');

  const bin = resolveKctPath();
  const args = ['check', boardPath, '--mfr', opts?.mfr ?? 'jlcpcb', '--format', 'json'];

  let r: { stdout: string; stderr: string };
  try {
    r = (await execFileAsync(bin, args, {
      timeout: opts?.timeoutMs ?? 120_000,
      windowsHide: true,
      maxBuffer: MAX_BUFFER,
    })) as { stdout: string; stderr: string };
  } catch (e) {
    const err = e as ExecFileError;
    const exitCode = typeof err.code === 'number' ? err.code : -1;
    if (exitCode === 2) {
      const report = parseKctJson(err.stdout ?? '');
      const verdict = (report as { verdict?: unknown } | null)?.verdict;
      const status = verdict === 'incomplete' ? 'incomplete' : verdict === 'pass' ? 'pass' : 'fail';
      return { ok: false, exitCode, status, report, stdout: err.stdout ?? '', stderr: err.stderr ?? '' };
    }
    return {
      ok: false,
      exitCode,
      status: 'error',
      report: null,
      stdout: err.stdout ?? '',
      stderr: err.stderr ?? err.message ?? '',
    };
  }

  return {
    ok: true,
    exitCode: 0,
    status: 'pass',
    report: parseKctJson(r.stdout),
    stdout: r.stdout,
    stderr: r.stderr,
  };
}

function parseKctJson(stdout: string): unknown {
  try {
    return JSON.parse(stdout);
  } catch {
    throw new Error('kct: JSON invalide');
  }
}
