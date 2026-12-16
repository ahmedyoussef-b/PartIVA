import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from './design/types';
import {
  buildPlacementState,
  computeOrderFromNetlist,
  getPlacementState,
  initPlacementState,
  placementStatePath,
  refreshPlacementState,
  setPlacementState,
  type PlacementState,
} from './placement-state';

const PROJECT_ID = 'cmxcgfelq00002ofc4sty18if';
const EXPECTED_ORDER = ['U1', 'C2', 'R1', 'R2', 'C1', 'R3', 'D1', 'J1'];

async function design1(): Promise<Design1> {
  const raw = await fs.readFile(
    path.join(process.cwd(), 'data', 'pcb-designs', `${PROJECT_ID}.json`),
    'utf8',
  );
  return JSON.parse(raw) as Design1;
}

const written: string[] = [];
const realStatePath = placementStatePath(PROJECT_ID);
let realStateBackup: string | null = null;

beforeAll(async () => {
  // Les tests 7/9 utilisent le projet reel : sauvegarder pour ne jamais
  // ecraser l'etat de l'utilisateur a la fin de la suite.
  realStateBackup = await fs.readFile(realStatePath, 'utf8').catch(() => null);
});

afterEach(async () => {
  for (const file of written.splice(0)) {
    if (file === realStatePath && realStateBackup !== null) {
      await fs.writeFile(file, realStateBackup, 'utf8');
    } else {
      await fs.unlink(file).catch(() => undefined);
    }
  }
});

describe('computeOrderFromNetlist (E.1 - ordre electrique (dp))', () => {
  it('1. DESIGN1 donne exactement U1, C2, R1, R2, C1, R3, D1, J1', async () => {
    const design = await design1();
    expect(computeOrderFromNetlist(design.netlist, design.placement.rules)).toEqual(EXPECTED_ORDER);
  });

  it('2. compte les paires (ref,pin) distinctes : R3.2 ne compte pas deux fois', async () => {
    const design = await design1();
    const withDuplicate = computeOrderFromNetlist(design.netlist, design.placement.rules);
    const deduped: Design1['netlist'] = {
      ...design.netlist,
      nets: design.netlist.nets.map((net) => ({
        ...net,
        pins: Array.from(new Set(net.pins)),
      })),
    };
    expect(computeOrderFromNetlist(deduped, design.placement.rules)).toEqual(withDuplicate);
  });

  it('3. ordre electrique : IC > decouplage > passif > connecteur', () => {
    const netlist: Design1['netlist'] = {
      components: [
        { ref: 'R9', name: 'Resistor' },
        { ref: 'J1', name: 'Connector' },
        { ref: 'C9', name: 'Capacitor' },
        { ref: 'U9', name: 'IC' },
      ],
      nets: [
        { name: 'VCC', type: 'power', pins: ['R9.1', 'J1.1', 'C9.1', 'U9.1'] },
        { name: 'GND', type: 'ground', pins: ['R9.2', 'J1.2', 'C9.2', 'U9.2'] },
      ],
      connections: [],
      notes: [],
    };
    expect(computeOrderFromNetlist(netlist)).toEqual(['U9', 'C9', 'R9', 'J1']);
  });

  it('4. deterministe : deux appels identiques, et ref inconnue ignoree', async () => {
    const design = await design1();
    expect(computeOrderFromNetlist(design.netlist, design.placement.rules)).toEqual(
      computeOrderFromNetlist(design.netlist, design.placement.rules),
    );
    const withGhost: Design1['netlist'] = {
      ...design.netlist,
      nets: [...design.netlist.nets, { name: 'GHOST', pins: ['ZZ9.1', 'ZZ9.2'] }],
    };
    expect(computeOrderFromNetlist(withGhost, design.placement.rules)).toEqual(EXPECTED_ORDER);
  });
});

describe('placement-state.json (A - persistance)', () => {
  const tempProject = `test-step-a-${Date.now()}`;

  it('5. ecrit puis relit sans perte (board, statuts, order, currentIndex)', async () => {
    const state: PlacementState = buildPlacementState(
      { components: [{ ref: 'U1', name: 'IC' }, { ref: 'R1', name: 'Resistor' }], nets: [], connections: [], notes: [] },
      {
        board: { widthMm: 70, heightMm: 55, layers: 2, thicknessMm: 1.6 },
        components: [
          { ref: 'U1', name: 'IC', xMm: 20, yMm: 20, rotationDeg: 0, side: 'top' },
          { ref: 'R1', name: 'R', xMm: 6, yMm: 6, rotationDeg: 0, side: 'top' },
        ],
        rules: [],
      },
      { originX: 0, originY: 0, widthMm: 70, heightMm: 55 },
    );
    written.push(placementStatePath(tempProject));
    await setPlacementState(tempProject, state);
    const read = await getPlacementState(tempProject);
    expect(read).toEqual(state);
    expect(read?.board).toEqual({ originX: 0, originY: 0, widthMm: 70, heightMm: 55 });
    expect(read?.components.every((c) => c.status === 'pending')).toBe(true);
    expect(read?.currentIndex).toBe(0);
  });

  it('6. getPlacementState renvoie null si le fichier est absent', async () => {
    expect(await getPlacementState(`absent-${Date.now()}`)).toBeNull();
  });

  it('7. initPlacementState sur le projet reel : board 70x55, 8 pending, currentIndex 0', async () => {
    written.push(placementStatePath(PROJECT_ID));
    await fs.unlink(placementStatePath(PROJECT_ID)).catch(() => undefined);
    const state = await initPlacementState(PROJECT_ID);
    expect(state).not.toBeNull();
    expect(state!.board).toEqual({ widthMm: 70, heightMm: 55, originX: 0, originY: 0 });
    expect(state!.components).toHaveLength(8);
    expect(state!.components.every((c) => c.status === 'pending')).toBe(true);
    expect(state!.components.every((c) => c.score === null && c.rationale === null)).toBe(true);
    expect(state!.order).toEqual(EXPECTED_ORDER);
    expect(state!.currentIndex).toBe(0);
    // deuxieme appel : relecture du fichier deja persiste.
    const again = await initPlacementState(PROJECT_ID);
    expect(again).toEqual(state);
  });

  it('8. rafraichit board/order sans ecraser statuts, positions ni currentIndex', async () => {
    const design = await design1();
    const fresh = buildPlacementState(
      design.netlist,
      design.placement,
      { originX: 0, originY: 0, widthMm: 70, heightMm: 55 },
    );
    const existing: PlacementState = {
      ...fresh,
      board: { originX: 0, originY: 0, widthMm: 292.1, heightMm: 120.65 },
      order: ['J1', 'U1'],
      currentIndex: 2,
      components: fresh.components.map((c, i) =>
        i === 0
          ? {
              ...c,
              x: 33,
              y: 27.5,
              rotation: 90,
              status: 'fixed' as const,
              score: 95,
              rationale: 'C2 a 3 mm de U1',
            }
          : c,
      ),
    };
    const next = refreshPlacementState(existing, fresh);
    expect(next.board).toEqual({ originX: 0, originY: 0, widthMm: 70, heightMm: 55 });
    expect(next.order).toEqual(EXPECTED_ORDER);
    expect(next.currentIndex).toBe(2);
    expect(next.components[0]).toMatchObject({
      x: 33,
      y: 27.5,
      rotation: 90,
      status: 'fixed',
      score: 95,
      rationale: 'C2 a 3 mm de U1',
    });
    expect(next.components.slice(1).every((c) => c.status === 'pending')).toBe(true);
  });

  it('Axe 8: buildPlacementState persiste iteration0 (snapshot initial DESIGN1)', async () => {
    const state = buildPlacementState(
      { components: [{ ref: 'U1', name: 'IC' }], nets: [], connections: [], notes: [] },
      {
        board: { widthMm: 70, heightMm: 55, layers: 2, thicknessMm: 1.6 },
        components: [{ ref: 'U1', name: 'IC', xMm: 20, yMm: 10, rotationDeg: 0, side: 'top' }],
        rules: [],
      },
      { originX: 0, originY: 0, widthMm: 70, heightMm: 55 },
    );
    expect(state.iteration0?.source).toBe('design1');
    expect(state.iteration0?.components).toEqual([{ ref: 'U1', x: 20, y: 10, rotation: 0 }]);
    expect(typeof state.iteration0?.at).toBe('string');
  });

  it('Axe 6/8: refreshPlacementState preserve iteration0 et ragHitsCount', async () => {
    const fresh = buildPlacementState(
      { components: [{ ref: 'U1', name: 'IC' }], nets: [], connections: [], notes: [] },
      {
        board: { widthMm: 70, heightMm: 55, layers: 2, thicknessMm: 1.6 },
        components: [{ ref: 'U1', name: 'IC', xMm: 20, yMm: 10, rotationDeg: 0, side: 'top' }],
        rules: [],
      },
      { originX: 0, originY: 0, widthMm: 70, heightMm: 55 },
    );
    const existing: PlacementState = {
      ...fresh,
      iteration0: { at: '2026-01-01T00:00:00.000Z', source: 'design1', components: [{ ref: 'U1', x: 1, y: 2, rotation: 0 }] },
      ragHitsCount: 5,
      currentIndex: 1,
      components: [{ ...fresh.components[0], x: 30, y: 30, status: 'fixed', score: 90, rationale: 'ok' }],
    };
    const next = refreshPlacementState(existing, fresh);
    expect(next.iteration0?.at).toBe('2026-01-01T00:00:00.000Z');
    expect(next.iteration0?.components[0].x).toBe(1);
    expect(next.ragHitsCount).toBe(5);
    expect(next.components[0].status).toBe('fixed');
  });

  it('9. idempotence runtime : 2 appels apres fixation preservent fixed/currentIndex', async () => {
    written.push(placementStatePath(PROJECT_ID));
    const initial = await initPlacementState(PROJECT_ID);
    expect(initial).not.toBeNull();
    const mutated: PlacementState = {
      ...initial!,
      currentIndex: 1,
      components: initial!.components.map((c, i) =>
        i === 0 ? { ...c, status: 'fixed', score: 91 } : c,
      ),
    };
    await setPlacementState(PROJECT_ID, mutated);
    const after = await initPlacementState(PROJECT_ID);
    expect(after!.currentIndex).toBe(1);
    expect(after!.components[0]).toMatchObject({ status: 'fixed', score: 91 });
    expect(after!.board).toEqual({ widthMm: 70, heightMm: 55, originX: 0, originY: 0 });
    expect(after!.order).toEqual(EXPECTED_ORDER);
  });

  it('10. generate appelle initPlacementState apres resolveMfgBoard', async () => {
    const source = await fs.readFile(
      path.join(process.cwd(), 'src', 'app', 'api', 'pcb', 'flux', 'generate', 'route.ts'),
      'utf8',
    );
    expect(source).toContain('initPlacementState(projectId)');
    expect(source.indexOf('initPlacementState(projectId)')).toBeGreaterThan(
      source.indexOf('resolveMfgBoard(projectId)'),
    );
  });
});
