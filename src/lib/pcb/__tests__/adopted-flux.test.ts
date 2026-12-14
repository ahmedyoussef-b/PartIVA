import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  adoptFluxFromRun,
  appendFeedback,
  appendPlacementCache,
  appendProposal,
  computePlacementInputHash,
  findPlacementCache,
  getAdoptedFlux,
  getFeedback,
  getProposals,
  isAnchor,
  readNetsRun,
  setAdoptedFlux,
  updateNetStatus,
  writeNetsRun,
} from '../adopted-flux';

const ORIGINAL = process.env.PARTIVA_FLUX_DIR;
let tmp: string;
const PROJECT = 'proj-1';

beforeEach(async () => {
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'adopted-flux-test-'));
  process.env.PARTIVA_FLUX_DIR = tmp;
});

afterEach(async () => {
  if (ORIGINAL === undefined) delete process.env.PARTIVA_FLUX_DIR;
  else process.env.PARTIVA_FLUX_DIR = ORIGINAL;
  await fs.rm(tmp, { recursive: true, force: true });
});

describe('adopted-flux', () => {
  it('1. getAdoptedFlux retourne null si le fichier est absent', async () => {
    expect(await getAdoptedFlux(PROJECT)).toBeNull();
  });

  it('2. setAdoptedFlux puis getAdoptedFlux retourne le meme flux', async () => {
    const flux = {
      projectId: PROJECT,
      runId: 'mfg-1',
      components: [],
      board: { originX: 0, originY: 0, widthMm: 50, heightMm: 40 },
      anchors: [],
      adoptedAt: '2026-12-13T00:00:00.000Z',
    };
    await setAdoptedFlux(flux);
    expect(await getAdoptedFlux(PROJECT)).toEqual(flux);
  });

  it('3. adoptFluxFromRun extrait composants + placement et determine les anchors', async () => {
    const dir = path.join(tmp, PROJECT);
    await fs.mkdir(dir, { recursive: true });
    const run = {
      runId: 'mfg-1',
      projectId: PROJECT,
      selectedId: 'cand-1',
      candidates: [
        {
          id: 'cand-1',
          netlist: {
            components: [
              { ref: 'U1', name: 'NE555', footprint: 'Package_DIP:DIP-8' },
              { ref: 'J1', name: 'Connector', footprint: 'Connector_PinHeader:1x02' },
              { ref: 'R1', name: 'Resistor', footprint: 'Resistor_SMD:R_0603' },
            ],
            nets: [],
            connections: [],
            notes: [],
          },
        },
      ],
      placement: {
        board: { originX: 10, originY: 20, widthMm: 100, heightMm: 80 },
        components: [
          { ref: 'U1', xMm: 30, yMm: 40, rotationDeg: 0 },
          { ref: 'J1', xMm: 15, yMm: 25, rotationDeg: 90 },
        ],
      },
    };
    await fs.writeFile(path.join(dir, 'mfg-1.json'), JSON.stringify(run), 'utf8');

    const adopted = await adoptFluxFromRun(PROJECT, 'mfg-1');
    expect(adopted.runId).toBe('mfg-1');
    expect(adopted.board).toEqual({ originX: 10, originY: 20, widthMm: 100, heightMm: 80 });
    expect(adopted.components).toHaveLength(3);
    expect(adopted.components[0]).toMatchObject({ ref: 'U1', xMm: 30, yMm: 40 });
    expect(adopted.components[2]).toMatchObject({ ref: 'R1', xMm: 0, yMm: 0 });
    expect(adopted.anchors).toEqual(['U1', 'J1']);

    const persisted = JSON.parse(
      await fs.readFile(path.join(dir, 'adopted.json'), 'utf8'),
    ) as { components: unknown[] };
    expect(persisted.components).toHaveLength(3);
  });

  it('4. isAnchor : J*, U* et empreintes connecteur/boitier', () => {
    expect(isAnchor({ ref: 'J1' })).toBe(true);
    expect(isAnchor({ ref: 'U2' })).toBe(true);
    expect(isAnchor({ ref: 'R1', footprint: 'Connector_PinHeader:1x02' })).toBe(true);
    expect(isAnchor({ ref: 'R1', footprint: 'Resistor_SMD:R_0603' })).toBe(false);
  });

  it('5. adoptFluxFromRun echoue explicitement si le run est introuvable', async () => {
    await expect(adoptFluxFromRun(PROJECT, 'absent')).rejects.toThrow(/introuvable/);
  });
});

describe('propositions de placement', () => {
  const PROPOSAL = {
    runId: 'run-1',
    components: [{ ref: 'U1', name: 'NE555', xMm: 10, yMm: 20, rotationDeg: 0 }],
    score: 95,
    rationale: 'regroupement',
    ragHits: [{ title: 'IPC-2221', section: 'clearance', score: 1.2 }],
  };

  it('6. appendProposal sur projet vide -> iteration 1, fichier cree', async () => {
    const record = await appendProposal(PROJECT, PROPOSAL);
    expect(record.iteration).toBe(1);
    expect(record.createdAt).toBeTruthy();
    await expect(
      fs.access(path.join(tmp, PROJECT, 'placement-proposals.json')),
    ).resolves.toBeUndefined();
  });

  it('7. appendProposal deux fois -> iterations 1 puis 2', async () => {
    const first = await appendProposal(PROJECT, PROPOSAL);
    const second = await appendProposal(PROJECT, { ...PROPOSAL, runId: 'run-2' });
    expect([first.iteration, second.iteration]).toEqual([1, 2]);
  });

  it('8. getProposals sur projet vide -> []', async () => {
    expect(await getProposals(PROJECT)).toEqual([]);
  });

  it('9. getProposals apres 2 appels -> 2 propositions ordonnees', async () => {
    await appendProposal(PROJECT, PROPOSAL);
    await appendProposal(PROJECT, { ...PROPOSAL, runId: 'run-2' });
    const all = await getProposals(PROJECT);
    expect(all.map((p) => p.iteration)).toEqual([1, 2]);
    expect(all.map((p) => p.runId)).toEqual(['run-1', 'run-2']);
  });

  it('10. proposition sans composant -> throw', async () => {
    await expect(appendProposal(PROJECT, { ...PROPOSAL, components: [] })).rejects.toThrow(
      /sans composant/,
    );
  });

  it('10b. adoptFluxFromRun accepte une proposition indexee', async () => {
    await setAdoptedFlux({
      projectId: PROJECT,
      runId: 'old',
      components: [],
      board: { originX: 1, originY: 2, widthMm: 30, heightMm: 20 },
      anchors: [],
      adoptedAt: '2026-12-13T00:00:00.000Z',
    });
    const record = await appendProposal(PROJECT, PROPOSAL);
    const adopted = await adoptFluxFromRun(PROJECT, record.runId);
    expect(adopted.runId).toBe(record.runId);
    expect(adopted.components).toHaveLength(1);
    expect(adopted.board).toEqual({ originX: 1, originY: 2, widthMm: 30, heightMm: 20 });
  });
});

describe('feedback', () => {
  const FB = {
    rejectedRunId: 'run-1',
    appliedRunId: 'run-2',
    rejectedComponents: [{ ref: 'U1', xMm: 1, yMm: 2, rotationDeg: 0 }],
    appliedComponents: [{ ref: 'U1', xMm: 3, yMm: 4, rotationDeg: 90 }],
    reason: 'trop loin de J1',
  };

  it('11. getFeedback sur projet vide -> []', async () => {
    expect(await getFeedback(PROJECT)).toEqual([]);
  });

  it('12. appendFeedback puis getFeedback -> 1 paire horodatee', async () => {
    const record = await appendFeedback(PROJECT, FB);
    expect(record.createdAt).toBeTruthy();
    const all = await getFeedback(PROJECT);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({
      rejectedRunId: 'run-1',
      appliedRunId: 'run-2',
      reason: 'trop loin de J1',
    });
  });

  it('13. deux appels -> 2 paires ordonnees', async () => {
    await appendFeedback(PROJECT, FB);
    await appendFeedback(PROJECT, { ...FB, rejectedRunId: 'run-3', appliedRunId: 'run-4' });
    expect((await getFeedback(PROJECT)).map((f) => f.appliedRunId)).toEqual(['run-2', 'run-4']);
  });
});

describe('placement cache', () => {
  const INPUT = {
    components: [
      { ref: 'U1', name: 'NE555', xMm: 10, yMm: 20, rotationDeg: 0, footprint: 'DIP-8' },
      { ref: 'R1', name: 'Resistor', xMm: 30, yMm: 40, rotationDeg: 90 },
    ],
    board: { originX: 0, originY: 0, widthMm: 100, heightMm: 80 },
    rules: ['regle B', 'regle A'],
    ragHits: [{ title: 'IPC', section: 's', score: 1.2 }],
  };
  const PROPOSAL = {
    iteration: 1,
    runId: 'r1',
    components: [{ ref: 'U1', name: 'NE555', xMm: 10, yMm: 20, rotationDeg: 0 }],
    score: 90,
    rationale: 'x',
    ragHits: [],
    createdAt: '2026-12-13T00:00:00.000Z',
  };

  it('14. hash identique pour entrees identiques (ordre regles/composants indifferent)', () => {
    const a = computePlacementInputHash(INPUT);
    const b = computePlacementInputHash({
      ...INPUT,
      rules: ['regle A', 'regle B'],
      components: [...INPUT.components].reverse(),
    });
    expect(a).toBe(b);
  });

  it('15. hash different si entree differente', () => {
    expect(computePlacementInputHash(INPUT)).not.toBe(
      computePlacementInputHash({ ...INPUT, board: { ...INPUT.board, widthMm: 101 } }),
    );
  });

  it('16. findPlacementCache sur cache vide -> null', async () => {
    expect(await findPlacementCache(PROJECT, 'abc')).toBeNull();
  });

  it('17. append puis find -> entree retrouvee', async () => {
    const hash = computePlacementInputHash(INPUT);
    await appendPlacementCache(PROJECT, {
      hash,
      proposal: PROPOSAL,
      createdAt: '2026-12-13T00:00:00.000Z',
    });
    const found = await findPlacementCache(PROJECT, hash);
    expect(found?.proposal.runId).toBe('r1');
  });

  it('18. find hash inconnu -> null', async () => {
    await appendPlacementCache(PROJECT, {
      hash: 'h1',
      proposal: PROPOSAL,
      createdAt: '2026-12-13T00:00:00.000Z',
    });
    expect(await findPlacementCache(PROJECT, 'inconnu')).toBeNull();
  });
});

describe('persistance des nets', () => {
  it('19. readNetsRun normalise un statut absent en pending', async () => {
    const dir = path.join(tmp, PROJECT);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(
      path.join(dir, 'nets-1.json'),
      JSON.stringify({ runId: 'nets-1', nets: [{ name: 'GND', pins: ['U1.1', 'C1.2'] }] }),
      'utf8',
    );
    const data = await readNetsRun(PROJECT, 'nets-1');
    expect(data?.nets[0]?.status).toBe('pending');
  });

  it('20. updateNetStatus persiste puis relit', async () => {
    await writeNetsRun(PROJECT, {
      runId: 'nets-2',
      nets: [{ name: 'RESET', pins: ['U1.4', 'R1.2'], status: 'pending' }],
    });
    const updated = await updateNetStatus(PROJECT, 'nets-2', 'reset', 'validated');
    expect(updated?.status).toBe('validated');
    const reread = await readNetsRun(PROJECT, 'nets-2');
    expect(reread?.nets[0]?.status).toBe('validated');
  });

  it('21. updateNetStatus net inconnu -> null', async () => {
    await writeNetsRun(PROJECT, {
      runId: 'nets-3',
      nets: [{ name: 'GND', pins: ['U1.1', 'C1.2'], status: 'pending' }],
    });
    expect(await updateNetStatus(PROJECT, 'nets-3', 'ABSENT', 'validated')).toBeNull();
  });
});
