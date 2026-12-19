import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth-admin', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/pcb/design/design-engine', () => ({ generateDesign: vi.fn() }));
vi.mock('@/lib/pcb/design/design-store', () => ({ getDesign: vi.fn() }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    pcbProject: { findUnique: vi.fn(), update: vi.fn() },
  },
}));

import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { generateDesign } from '@/lib/pcb/design/design-engine';
import { POST } from './route';

function makeRequest(body: unknown = { projectId: 'proj-1' }) {
  return new Request('http://localhost/api/pcb/design', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/pcb/design — A2 propagation kicadFilePath', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAdmin).mockResolvedValue({ role: 'ADMIN' } as never);
  });

  it('1. kicadFilePath null -> propage design.kicadPcbPath', async () => {
    const design = { projectId: 'proj-1', kicadPcbPath: 'F:/data/board.kicad_pcb' };
    vi.mocked(generateDesign).mockResolvedValue(design as never);
    vi.mocked(prisma.pcbProject.findUnique).mockResolvedValue({ kicadFilePath: null } as never);
    vi.mocked(prisma.pcbProject.update).mockResolvedValue({} as never);

    const res = await POST(makeRequest());

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.design).toEqual(design);
    expect(prisma.pcbProject.update).toHaveBeenCalledTimes(1);
    expect(prisma.pcbProject.update).toHaveBeenCalledWith({
      where: { id: 'proj-1' },
      data: { kicadFilePath: 'F:/data/board.kicad_pcb' },
    });
  });

  it('2. kicadFilePath déjà renseigné -> ne propage pas (upload manuel préservé)', async () => {
    const design = { projectId: 'proj-1', kicadPcbPath: 'F:/data/board.kicad_pcb' };
    vi.mocked(generateDesign).mockResolvedValue(design as never);
    vi.mocked(prisma.pcbProject.findUnique).mockResolvedValue({
      kicadFilePath: 'C:/uploaded/manual.kicad_pcb',
    } as never);

    const res = await POST(makeRequest());

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(prisma.pcbProject.update).not.toHaveBeenCalled();
  });

  it('3. kicadPcbPath absent du DESIGN1 -> ne propage pas et ne lit pas le projet', async () => {
    vi.mocked(generateDesign).mockResolvedValue({ projectId: 'proj-1' } as never);

    const res = await POST(makeRequest());

    expect(res.status).toBe(200);
    expect(prisma.pcbProject.findUnique).not.toHaveBeenCalled();
    expect(prisma.pcbProject.update).not.toHaveBeenCalled();
  });

  it('4. update échoue -> réponse 200 conservée (propagation best-effort)', async () => {
    const design = { projectId: 'proj-1', kicadPcbPath: 'F:/data/board.kicad_pcb' };
    vi.mocked(generateDesign).mockResolvedValue(design as never);
    vi.mocked(prisma.pcbProject.findUnique).mockResolvedValue({ kicadFilePath: null } as never);
    vi.mocked(prisma.pcbProject.update).mockRejectedValue(new Error('DB error'));

    const res = await POST(makeRequest());

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.design).toEqual(design);
  });
});

describe('POST /api/pcb/design - mapping erreurs netlist', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAdmin).mockResolvedValue({ role: 'ADMIN' } as never);
  });

  it('5. DESIGN1_INVALID_NETLIST -> 422 structure', async () => {
    vi.mocked(generateDesign).mockRejectedValue(new Error('DESIGN1_INVALID_NETLIST:too_few_nets'));
    const res = await POST(makeRequest());
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body).toEqual({
      error: 'DESIGN1_INVALID_NETLIST:too_few_nets',
      code: 'DESIGN1_INVALID_NETLIST',
      reason: 'too_few_nets',
    });
  });

  it('6. autre erreur -> 500 conserve', async () => {
    vi.mocked(generateDesign).mockRejectedValue(new Error('boom'));
    const res = await POST(makeRequest());
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toEqual({ error: 'boom' });
  });
});
