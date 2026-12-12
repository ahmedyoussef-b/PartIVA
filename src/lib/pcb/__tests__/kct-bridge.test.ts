import { afterEach, describe, expect, it, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

vi.mock('node:child_process', () => ({ execFile: vi.fn() }));

import { execFile } from 'node:child_process';
import { kctDoctor, kctPlacementOptimize, resolveKctPath } from '../kct-bridge';

const execFileMock = vi.mocked(execFile);
const ORIGINAL_ENV = process.env.PARTIVA_KCT_CLI;

type ExecCallback = (err: unknown, result?: { stdout: string; stderr: string }) => void;

function callbackOf(args: unknown[]): ExecCallback {
  return args[args.length - 1] as ExecCallback;
}

function mockExecFile(onCall: (cb: ExecCallback) => void) {
  execFileMock.mockImplementation(((...args: unknown[]) => {
    onCall(callbackOf(args));
    return {} as never;
  }) as never);
}

afterEach(() => {
  vi.clearAllMocks();
  if (ORIGINAL_ENV === undefined) delete process.env.PARTIVA_KCT_CLI;
  else process.env.PARTIVA_KCT_CLI = ORIGINAL_ENV;
});

describe('resolveKctPath', () => {
  it('1. retourne PARTIVA_KCT_CLI quand defini', () => {
    process.env.PARTIVA_KCT_CLI = 'C:/kct/kct.exe';
    expect(resolveKctPath()).toBe('C:/kct/kct.exe');
  });

  it('2. throw quand PARTIVA_KCT_CLI absent', () => {
    delete process.env.PARTIVA_KCT_CLI;
    expect(() => resolveKctPath()).toThrow(/PARTIVA_KCT_CLI/);
  });
});

describe('kctDoctor', () => {
  it('3. parse un JSON valide (exit 0) et extrait version + compat KiCad', async () => {
    process.env.PARTIVA_KCT_CLI = 'kct';
    mockExecFile((cb) =>
      cb(null, {
        stdout: JSON.stringify({
          check: 'version-drift',
          installed_version: '0.30.0',
          ok: true,
          environment: {
            check: 'environment',
            ok: true,
            checks: [{ name: 'kicad-cli', status: 'ok', detail: 'found at kicad-cli (KiCad 10.0.6)' }],
          },
        }),
        stderr: '',
      }),
    );

    const result = await kctDoctor();
    expect(result.ok).toBe(true);
    expect(result.version).toBe('0.30.0');
    expect(result.kicadCompat).toContain('KiCad 10.0.6');
  });

  it('4. throw sur JSON invalide (pas de fallback)', async () => {
    process.env.PARTIVA_KCT_CLI = 'kct';
    mockExecFile((cb) => cb(null, { stdout: 'not-json', stderr: '' }));

    await expect(kctDoctor()).rejects.toThrow(/JSON invalide/);
  });
});

describe('kctPlacementOptimize', () => {
  it('5. exit 0 + fichier produit -> ok, board original intact', async () => {
    process.env.PARTIVA_KCT_CLI = 'kct';
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kct-bridge-test-'));
    const board = path.join(dir, 'board.kicad_pcb');
    const placed = path.join(dir, 'board.placed.kicad_pcb');
    await fs.writeFile(board, '(kicad_pcb original)', 'utf8');
    const before = crypto.createHash('sha256').update(await fs.readFile(board)).digest('hex');

    mockExecFile((cb) => {
      void fs.writeFile(placed, '(kicad_pcb placed)', 'utf8');
      cb(null, { stdout: '{"command":"placement"}', stderr: '' });
    });

    const result = await kctPlacementOptimize(board, placed, { iterations: 10 });

    expect(result.ok).toBe(true);
    expect(result.exitCode).toBe(0);
    await expect(fs.access(placed)).resolves.toBeUndefined();
    const after = crypto.createHash('sha256').update(await fs.readFile(board)).digest('hex');
    expect(after).toBe(before);

    const callArgs = execFileMock.mock.calls[0];
    expect(callArgs[0]).toBe('kct');
    expect(callArgs[1]).toEqual(
      expect.arrayContaining(['placement', 'optimize', board, '--iterations', '10', '-o', placed, '--format', 'json']),
    );
  });
});
