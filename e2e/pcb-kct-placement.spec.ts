import { test, expect } from '@playwright/test';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const SOURCE_BOARD = path.resolve('src/lib/pcb/boards/carte-test.kicad_pcb');
const KCT = process.env.PARTIVA_KCT_CLI?.trim();

function sha256(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function copyBoardToTemp(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'partiva-kct-e2e-'));
  const board = path.join(dir, 'carte-test.kicad_pcb');
  await fs.copyFile(SOURCE_BOARD, board);
  return board;
}

test.describe('kct placement (lot 1)', () => {
  test('1. POST /api/pcb/place-kct produit un board place distinct', async ({ request }) => {
    test.skip(!KCT, 'kct non installe — PARTIVA_KCT_CLI absent');
    const board = await copyBoardToTemp();
    const res = await request.post('/api/pcb/place-kct', { data: { boardPath: board, iterations: 100 } });
    expect(res.status()).toBe(200);
    const json = (await res.json()) as { ok: boolean; placedPath: string };
    expect(json.ok).toBe(true);
    expect(json.placedPath).not.toBe(board);
    await expect(fs.access(json.placedPath)).resolves.toBeUndefined();
  });

  test('2. le board original reste bit-identique', async ({ request }) => {
    test.skip(!KCT, 'kct non installe — PARTIVA_KCT_CLI absent');
    const board = await copyBoardToTemp();
    const before = sha256(await fs.readFile(board));
    const res = await request.post('/api/pcb/place-kct', { data: { boardPath: board, iterations: 100 } });
    expect(res.status()).toBe(200);
    const after = sha256(await fs.readFile(board));
    expect(after).toBe(before);
  });
});
