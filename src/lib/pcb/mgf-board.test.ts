import { describe, expect, it } from 'vitest';
import {
  buildMfgPlacement,
  normalizeMfgBoard,
  proposalBoardFrame,
  resolveMfgBoard,
  type MfgPlacementSeed,
} from './mgf-board';

const PROJECT_ID = 'cmxcgfelq00002ofc4sty18if';
const REFS = ['U1', 'R1', 'R2', 'R3', 'C1', 'C2', 'D1', 'J1'];

/** Coordonnees IA relatives au circuit (espace DESIGN1 0..70 / 0..55). */
const RELATIVE_SEEDS: MfgPlacementSeed[] = REFS.map((ref, i) => ({
  ref,
  xMm: 10 + (i % 4) * 12,
  yMm: 10 + Math.floor(i / 4) * 20,
  rotationDeg: 0,
}));

describe('resolveMfgBoard (Axe 1 - board reel MGF)', () => {
  it('1. utilise le board 70 x 55 de DESIGN1, pas le plateau 292 x 120 de carte-test.kicad_pcb', async () => {
    const board = await resolveMfgBoard(PROJECT_ID, {
      originX: 59.69,
      originY: 81.28,
      widthMm: 292.1,
      heightMm: 120.65,
    });
    expect(board).toEqual({ originX: 0, originY: 0, widthMm: 70, heightMm: 55 });
    expect(board.widthMm).not.toBe(292.1);
    expect(board.heightMm).not.toBe(120.65);
  });

  it('2. normalise l origine : gr_rect (20,20)-(90,75) devient (0,0)-(70,55)', () => {
    expect(
      normalizeMfgBoard({ originX: 20, originY: 20, widthMm: 70, heightMm: 55 }),
    ).toEqual({ originX: 0, originY: 0, widthMm: 70, heightMm: 55 });
    expect(
      normalizeMfgBoard({ originX: 59.69, originY: 81.28, widthMm: 292.1, heightMm: 120.65 }),
    ).toEqual({ originX: 0, originY: 0, widthMm: 292.1, heightMm: 120.65 });
  });

  it('3. repli legacy sans DESIGN1 ni depot : board fourni normalise', async () => {
    const board = await resolveMfgBoard('projet-inexistant-axe1', {
      originX: 59.69,
      originY: 81.28,
      widthMm: 292.1,
      heightMm: 120.65,
    });
    expect(board.originX).toBe(0);
    expect(board.originY).toBe(0);
    expect(board.widthMm).toBe(292.1);
  });
});

describe('proposalBoardFrame (rendu canvas ant-plateau-vide)', () => {
  it('6. cadre la proposition sur 0..70 / 0..55, pas sur le plateau Tauri 292 x 120', () => {
    const frame = proposalBoardFrame({ originX: 0, originY: 0, widthMm: 70, heightMm: 55 });
    expect(frame).not.toBeNull();
    expect(frame!.origin).toEqual({ x: 0, y: 0 });
    expect(frame!.dimensions).toEqual({ width: 70, height: 55 });
    expect(frame!.edges).toEqual([
      { type: 'rect', layer: 'Edge.Cuts', x1: 0, y1: 0, x2: 70, y2: 55, width: 0.2 },
    ]);
    expect(frame!.tracks).toEqual([]);
    expect(JSON.stringify(frame)).not.toContain('292.1');
    expect(proposalBoardFrame(null)).toBeNull();
  });
});

describe('buildMfgPlacement (integration du chemin generate)', () => {
  it('4. place les 8 composants dans le cadre reel 0..70 / 0..55', async () => {
    const board = await resolveMfgBoard(PROJECT_ID);
    const components = buildMfgPlacement(
      {
        proposedPlacement: RELATIVE_SEEDS,
        netlist: {
          components: REFS.map((ref) => ({ ref })),
          nets: [
            { name: 'VCC', pins: ['U1.8', 'C2.1'] },
            { name: 'GND', pins: ['U1.1', 'C1.2', 'J1.2'] },
            { name: 'OUT', pins: ['U1.3', 'R3.2', 'D1.2'] },
          ],
        },
      },
      board,
    );

    expect(components).not.toBeNull();
    const placed = components!;
    expect(placed).toHaveLength(8);
    expect(placed.map((p) => p.ref).sort()).toEqual([...REFS].sort());
    for (const p of placed) {
      expect(p.xMm).toBeGreaterThanOrEqual(0);
      expect(p.xMm).toBeLessThanOrEqual(70);
      expect(p.yMm).toBeGreaterThanOrEqual(0);
      expect(p.yMm).toBeLessThanOrEqual(55);
      // Aucune position dans l'ancien gabarit (origine 59.69 / 81.28).
      expect(p.xMm).toBeLessThan(90);
      expect(p.yMm).toBeLessThan(75);
    }
  });

  it('5. ne decale pas les coordonnees IA relatives de (59.69, 81.28)', () => {
    const board = { originX: 0, originY: 0, widthMm: 70, heightMm: 55 };
    const placed = buildMfgPlacement(
      {
        proposedPlacement: [{ ref: 'U1', xMm: 20, yMm: 20, rotationDeg: 0 }],
        netlist: {
          components: [{ ref: 'U1' }],
          nets: [],
        },
      },
      board,
    );
    expect(placed).not.toBeNull();
    // Avec l'ancien board, (20,20) etait considere "relatif" et devenait ~79.7,101.3.
    expect(placed![0]!.xMm).toBeGreaterThanOrEqual(0);
    expect(placed![0]!.xMm).toBeLessThanOrEqual(70);
    expect(placed![0]!.yMm).toBeGreaterThanOrEqual(0);
    expect(placed![0]!.yMm).toBeLessThanOrEqual(55);
  });
});
