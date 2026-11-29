import { beforeEach, describe, expect, it, vi } from 'vitest';

const requireAdminMock = vi.fn();
const findMany = vi.fn();

vi.mock('@/lib/auth-admin', () => ({
  requireAdmin: (...a: unknown[]) => requireAdminMock(...a),
}));
vi.mock('@/lib/prisma', () => ({
  prisma: { desktopInstaller: { findMany: (...a: unknown[]) => findMany(...a) } },
}));

import { GET } from './route';

describe('GET /api/desktop-builds', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ role: 'ADMIN' });
    findMany.mockResolvedValue([
      {
        id: 'i1',
        version: '0.1.0',
        os: 'windows',
        fileType: 'msi',
        fileUrl: 'https://blob.example.com/PartIVA_0.1.0_x64_fr-FR.msi',
        fileSize: 89_726_993,
        createdAt: new Date('2026-11-28T10:00:00Z'),
        isLatest: true,
      },
    ]);
  });

  it('refuse un visiteur non admin', async () => {
    requireAdminMock.mockRejectedValue(new Error('Forbidden'));
    const res = await GET(new Request('http://localhost/api/desktop-builds'));
    expect(res.status).toBe(403);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('refuse un visiteur non connecté', async () => {
    requireAdminMock.mockRejectedValue(new Error('Unauthorized'));
    const res = await GET(new Request('http://localhost/api/desktop-builds'));
    expect(res.status).toBe(401);
  });

  it('renvoie une URL de téléchargement contrôlée, pas l’URL Blob directe', async () => {
    const res = await GET(new Request('http://localhost/api/desktop-builds'));
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('no-store');
    const body = (await res.json()) as {
      builds: Array<{ downloadUrl: string; filename: string; size: number }>;
    };
    expect(body.builds[0]?.downloadUrl).toBe('/api/desktop-builds/i1/download');
    expect(body.builds[0]?.filename).toBe('PartIVA_0.1.0_x64_fr-FR.msi');
    expect(body.builds[0]?.size).toBe(89_726_993);
  });
});
