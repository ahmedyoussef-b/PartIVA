import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const requireAdminMock = vi.fn();
const checkMock = vi.fn();
const savedDesktop = process.env.PARTIVA_DESKTOP;

vi.mock('@/lib/auth-admin', () => ({
  requireAdmin: (...a: unknown[]) => requireAdminMock(...a),
}));
vi.mock('@/lib/pcb/prerequisites', () => ({
  checkDevicePrerequisites: (...a: unknown[]) => checkMock(...a),
}));

import { GET } from './route';

describe('GET /api/pcb/prerequisites', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ role: 'ADMIN' });
    checkMock.mockResolvedValue({
      items: [
        { id: 'kicad-cli', label: 'KiCad', ok: true, required: true, detail: 'kicad-cli.exe' },
        { id: 'java', label: 'Java', ok: false, required: false, detail: 'absent' },
      ],
      ready: true,
      missing: [],
    });
    process.env.PARTIVA_DESKTOP = '1';
  });

  afterEach(() => {
    if (savedDesktop === undefined) delete process.env.PARTIVA_DESKTOP;
    else process.env.PARTIVA_DESKTOP = savedDesktop;
  });

  it('refuse le diagnostic en mode web (403 TAURI_REQUIRED)', async () => {
    delete process.env.PARTIVA_DESKTOP;
    const res = await GET();
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ error: 'TAURI_REQUIRED' });
    expect(checkMock).not.toHaveBeenCalled();
  });

  it('exige un administrateur', async () => {
    requireAdminMock.mockRejectedValue(new Error('Forbidden'));
    const res = await GET();
    expect(res.status).toBe(403);
    expect(checkMock).not.toHaveBeenCalled();
  });

  it('renvoie le diagnostic local en mode Tauri', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('no-store');
    const body = (await res.json()) as { ready: boolean; missing: string[]; items: unknown[] };
    expect(body.ready).toBe(true);
    expect(body.missing).toEqual([]);
    expect(body.items).toHaveLength(2);
  });
});
