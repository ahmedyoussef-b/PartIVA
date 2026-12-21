import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { Prisma } from '@/generated/prisma/client';

const findUnique = vi.fn();
const transaction = vi.fn();
const deleteNets = vi.fn();
const deleteComponents = vi.fn();
const deleteValidations = vi.fn();
const updateProject = vi.fn();
const updateProjectDirect = vi.fn();
const existsSync = vi.fn();
const mkdirSync = vi.fn();
const readFileSync = vi.fn();
const renameSync = vi.fn();
const unlinkSync = vi.fn();
const writeFileSync = vi.fn();
const spawnSync = vi.fn();
const findWizardValidations = vi.fn();
const txFindUnique = vi.fn();
const createCheckpointMock = vi.fn();
const purgeFindMany = vi.fn();
const purgeDeleteMany = vi.fn();

const tx = {
  pcbNet: { deleteMany: (...args: unknown[]) => deleteNets(...args) },
  pcbComponent: { deleteMany: (...args: unknown[]) => deleteComponents(...args) },
  pcbWizardValidation: { deleteMany: (...args: unknown[]) => deleteValidations(...args) },
  pcbProject: {
    update: (...args: unknown[]) => updateProject(...args),
    findUnique: (...args: unknown[]) => txFindUnique(...args),
  },
  pcbCheckpoint: {
    create: (...args: unknown[]) => createCheckpointMock(...args),
    findMany: (...args: unknown[]) => purgeFindMany(...args),
    deleteMany: (...args: unknown[]) => purgeDeleteMany(...args),
  },
};

vi.mock('@/lib/auth-admin', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    pcbProject: {
      findUnique: (...args: unknown[]) => findUnique(...args),
      update: (...args: unknown[]) => updateProjectDirect(...args),
    },
    pcbWizardValidation: { findMany: (...args: unknown[]) => findWizardValidations(...args) },
    $transaction: (...args: unknown[]) => transaction(...args),
  },
}));
vi.mock('node:child_process', () => ({
  spawn: vi.fn(),
  spawnSync: (...args: unknown[]) => spawnSync(...args),
}));
vi.mock('node:fs', () => ({
  existsSync: (...args: unknown[]) => existsSync(...args),
  mkdirSync: (...args: unknown[]) => mkdirSync(...args),
  readFileSync: (...args: unknown[]) => readFileSync(...args),
  renameSync: (...args: unknown[]) => renameSync(...args),
  unlinkSync: (...args: unknown[]) => unlinkSync(...args),
  writeFileSync: (...args: unknown[]) => writeFileSync(...args),
}));

import { requireAdmin } from '@/lib/auth-admin';
import { POST } from './route';

const PARAMS = { params: Promise.resolve({ id: 'proj-1' }) };

function request(action: string) {
  return new NextRequest('http://localhost/api/pcb/projects/proj-1/board', {
    method: 'POST',
    body: JSON.stringify({ action }),
  });
}

async function post(action: string) {
  return POST(request(action), PARAMS);
}

describe('POST /api/pcb/projects/[id]/board — reset', () => {
  afterEach(() => vi.unstubAllEnvs());
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('PARTIVA_KICAD_ALLOWED_ROOTS', 'C:/data');
    findWizardValidations.mockResolvedValue([]);
    vi.mocked(requireAdmin).mockResolvedValue({ role: 'ADMIN' } as never);
    findUnique.mockResolvedValue({
      id: 'proj-1',
      name: 'Projet Test',
      kicadFilePath: 'C:/data/carte.kicad_pcb',
      status: 'requirements_validated',
      components: [],
      nets: [],
      requirements: [],
      sourcingCache: null,
    });
    existsSync.mockReturnValue(true);
    readFileSync.mockReturnValue('(kicad_pcb (footprint "R1"))');
    transaction.mockImplementation(async (cb: (t: typeof tx) => Promise<void>) => cb(tx));
    deleteNets.mockResolvedValue({ count: 2 });
    deleteComponents.mockResolvedValue({ count: 3 });
    deleteValidations.mockResolvedValue({ count: 1 });
    updateProject.mockResolvedValue({ id: 'proj-1' });
    updateProjectDirect.mockResolvedValue({ id: 'proj-1' });
    txFindUnique.mockResolvedValue({
      id: 'proj-1',
      requirements: [{ id: 'req1' }],
      components: [{ id: 'comp1' }],
      nets: [{ id: 'net1' }],
    });
    createCheckpointMock.mockResolvedValue({ id: 'cp1' });
    purgeFindMany.mockResolvedValue([]);
    purgeDeleteMany.mockResolvedValue({ count: 0 });
  });

  it('exige un administrateur', async () => {
    vi.mocked(requireAdmin).mockRejectedValue(new Error('Unauthorized'));
    const res = await post('reset');
    expect(res.status).toBe(401);
  });

  it('efface composants, nets et validations et remet le projet après validation CDC', async () => {
    const res = await post('reset');
    expect(res.status).toBe(200);
    expect(deleteNets).toHaveBeenCalledWith({ where: { projectId: 'proj-1' } });
    expect(deleteComponents).toHaveBeenCalledWith({ where: { projectId: 'proj-1' } });
    expect(deleteValidations).toHaveBeenCalledWith({ where: { projectId: 'proj-1' } });
    expect(updateProject).toHaveBeenCalledWith({
      where: { id: 'proj-1' },
      data: {
        kicadFilePath: expect.stringContaining('carte-test.kicad_pcb'),
        sourcingCache: Prisma.JsonNull,
        status: 'requirements_validated',
      },
    });
  });

  it('ne touche pas aux données dérivées pour un simple open', async () => {
    const res = await post('open');
    expect(res.status).toBe(200);
    expect(deleteNets).not.toHaveBeenCalled();
    expect(deleteComponents).not.toHaveBeenCalled();
    expect(deleteValidations).not.toHaveBeenCalled();
    expect(updateProject).toHaveBeenCalledWith({
      where: { id: 'proj-1' },
      data: { kicadFilePath: expect.any(String) },
    });
  });

  it('reset n’ouvre ni ne ferme KiCad', async () => {
    vi.stubEnv('PARTIVA_DESKTOP', '1');
    existsSync.mockImplementation((p: string) => !String(p).endsWith('.lck'));
    spawnSync.mockReturnValue({ stdout: '1', stderr: '', status: 0 });
    const res = await post('reset');
    expect(res.status).toBe(200);
    expect(spawnSync).not.toHaveBeenCalled();
    const body = (await res.json()) as { closedWindows: number; lockReleased: boolean };
    expect(body.closedWindows).toBe(0);
    expect(body.lockReleased).toBe(true);
  });

  it('reload est un alias lecture seule de sync, sans GUI', async () => {
    vi.stubEnv('PARTIVA_DESKTOP', '1');
    existsSync.mockImplementation((p: string) => !String(p).endsWith('.lck'));
    spawnSync.mockReturnValue({ stdout: '1', stderr: '', status: 0 });
    const res = await post('reload');
    expect(res.status).toBe(200);
    expect(spawnSync).not.toHaveBeenCalled();
    const body = (await res.json()) as { action: string; kicadFilePath: string };
    expect(body.action).toBe('reload');
    expect(body.kicadFilePath).toBe('C:/data/carte.kicad_pcb');
  });

  it('refuse une ouverture automatique de KiCad (403)', async () => {
    const res = await POST(
      new NextRequest('http://localhost/api/pcb/projects/proj-1/board', {
        method: 'POST',
        body: JSON.stringify({ action: 'launch', source: 'auto' }),
      }),
      PARAMS,
    );
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ error: 'AUTO_LAUNCH_FORBIDDEN' });
    expect(spawnSync).not.toHaveBeenCalled();
  });

  it('restaure le plateau si la transaction échoue', async () => {
    transaction.mockRejectedValue(new Error('DB down'));
    const res = await post('reset');
    expect(res.status).toBe(500);
    expect(writeFileSync).toHaveBeenLastCalledWith(
      expect.stringContaining('carte-test.kicad_pcb'),
      '(kicad_pcb (footprint "R1"))',
      'utf8',
    );
  });

  it('affiche le résultat sous le nom du projet (show)', async () => {
    vi.stubEnv('PARTIVA_DESKTOP', '1');
    existsSync.mockImplementation((p: string) => !String(p).endsWith('.lck'));
    spawnSync.mockReturnValue({ stdout: '1', stderr: '', status: 0 });
    findUnique.mockResolvedValue({
      id: 'proj-1',
      name: 'Carte Test',
      kicadFilePath: 'C:/data/carte-test.kicad_pcb',
    });
    const res = await post('show');
    expect(res.status).toBe(200);
    expect(renameSync).toHaveBeenCalledWith(
      'C:/data/carte-test.kicad_pcb',
      expect.stringContaining('Carte Test.kicad_pcb'),
    );
    expect(updateProjectDirect).toHaveBeenCalledWith({
      where: { id: 'proj-1' },
      data: { kicadFilePath: expect.stringContaining('Carte Test.kicad_pcb') },
    });
    const body = (await res.json()) as { kicadFilePath: string; renamed: boolean };
    expect(body.renamed).toBe(true);
    expect(body.kicadFilePath).toContain('Carte Test.kicad_pcb');
  });

  it('show refuse un chemin DB hors répertoire autorisé sans mutation FS', async () => {
    findUnique.mockResolvedValue({
      id: 'proj-1',
      name: 'Carte Test',
      kicadFilePath: 'C:/Windows/System32/secret.kicad_pcb',
    });
    const res = await post('show');
    expect(res.status).toBe(400);
    const body = (await res.json()) as { ok: boolean; error?: string };
    expect(body.ok).toBe(false);
    expect(body.error).toContain('répertoire autorisé');
    expect(renameSync).not.toHaveBeenCalled();
    expect(unlinkSync).not.toHaveBeenCalled();
  });

  it('(f) reset crée un snapshot auto-reset de l’état AVANT suppression', async () => {
    const res = await post('reset');
    expect(res.status).toBe(200);
    expect(createCheckpointMock).toHaveBeenCalledTimes(1);
    const arg = createCheckpointMock.mock.calls[0][0] as {
      data: { label: string; snapshot: { components: unknown[]; nets: unknown[] } };
    };
    expect(arg.data.label).toMatch(/^auto-reset-/);
    expect(arg.data.snapshot.components).toEqual([{ id: 'comp1' }]);
    expect(arg.data.snapshot.nets).toEqual([{ id: 'net1' }]);
    expect(createCheckpointMock.mock.invocationCallOrder[0]).toBeLessThan(
      deleteNets.mock.invocationCallOrder[0]!,
    );
  });

  it('(g) reset applique la rétention : purge après création, 10 auto conservés', async () => {
    purgeFindMany.mockResolvedValue(Array.from({ length: 11 }, (_, i) => ({ id: `auto${i}` })));
    purgeDeleteMany.mockResolvedValue({ count: 1 });

    const res = await post('reset');

    expect(res.status).toBe(200);
    expect(purgeDeleteMany).toHaveBeenCalledWith({ where: { id: { in: ['auto10'] } } });
    expect(createCheckpointMock.mock.invocationCallOrder[0]).toBeLessThan(
      purgeFindMany.mock.invocationCallOrder[0]!,
    );
  });

  it('(h) open ne crée aucun snapshot ni purge', async () => {
    const res = await post('open');
    expect(res.status).toBe(200);
    expect(createCheckpointMock).not.toHaveBeenCalled();
    expect(purgeFindMany).not.toHaveBeenCalled();
  });
});
