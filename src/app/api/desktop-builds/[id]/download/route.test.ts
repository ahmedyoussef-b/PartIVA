import { beforeEach, describe, expect, it, vi } from 'vitest';

const requireAdminMock = vi.fn();
const findUnique = vi.fn();
const fetchMock = vi.fn();

vi.mock('@/lib/auth-admin', () => ({
  requireAdmin: (...a: unknown[]) => requireAdminMock(...a),
}));
vi.mock('@/lib/prisma', () => ({
  prisma: { desktopInstaller: { findUnique: (...a: unknown[]) => findUnique(...a) } },
}));
vi.stubGlobal('fetch', (...a: unknown[]) => fetchMock(...a));

import { GET } from './route';

const PARAMS = { params: Promise.resolve({ id: 'i1' }) };
const installer = {
  id: 'i1',
  version: '0.1.0',
  os: 'windows',
  fileType: 'msi',
  fileUrl: 'https://blob.example.com/PartIVA%20Desktop_0.1.0_x64_fr-FR.msi',
  fileSize: 89_726_993,
};

describe('GET /api/desktop-builds/[id]/download', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ role: 'ADMIN' });
    findUnique.mockResolvedValue(installer);
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      body: new ReadableStream(),
      headers: new Headers({ 'content-length': '89726993' }),
    });
  });

  it('exige un administrateur', async () => {
    requireAdminMock.mockRejectedValue(new Error('Forbidden'));
    const res = await GET(new Request('http://localhost/api/desktop-builds/i1/download'), PARAMS);
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('renvoie 404 si l’installateur n’existe pas', async () => {
    findUnique.mockResolvedValue(null);
    const res = await GET(new Request('http://localhost/api/desktop-builds/nope/download'), {
      params: Promise.resolve({ id: 'nope' }),
    });
    expect(res.status).toBe(404);
  });

  it('streame le Blob avec un Content-Disposition sûr', async () => {
    const res = await GET(new Request('http://localhost/api/desktop-builds/i1/download'), PARAMS);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/x-msi');
    expect(res.headers.get('Content-Disposition')).toContain('PartIVA_Desktop_0.1.0_x64_fr-FR.msi');
    expect(res.headers.get('Cache-Control')).toContain('no-store');
    expect(fetchMock).toHaveBeenCalledWith(installer.fileUrl, { cache: 'no-store' });
  });

  it('renvoie 502 si le Blob est indisponible', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404, body: null, headers: new Headers() });
    const res = await GET(new Request('http://localhost/api/desktop-builds/i1/download'), PARAMS);
    expect(res.status).toBe(502);
  });
});
