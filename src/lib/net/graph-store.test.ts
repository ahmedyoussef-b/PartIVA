import { afterEach, describe, expect, it, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import type { GraphInput } from './graph';

const input: GraphInput = {
  projectId: '__test-graph-store__',
  components: [
    { ref: 'U1', name: 'NE555', footprint: 'Package_DIP:DIP-8_W7.62mm', value: 'NE555' },
    { ref: 'C1', name: 'Capacitor', footprint: 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm' },
  ],
  nets: [
    { name: 'VCC_5V', pins: ['U1.8', 'C1.1'], type: 'power' },
    { name: 'GND', pins: ['U1.1', 'C1.2'], type: 'ground' },
  ],
  rules: ['Placer C2 au plus près de U1.VCC (<= 5 mm).'],
  source: 'test',
};

vi.mock('@/lib/net/graph-input', () => ({
  loadGraphInput: vi.fn(async (projectId: string) => ({ ...input, projectId })),
}));

import { graphPath, persistPlacementGraph, readPlacementGraph } from './graph-store';

const testProjectId = '__test-graph-store__';
const writtenFile = graphPath(testProjectId);

afterEach(async () => {
  await fs.unlink(writtenFile).catch(() => undefined);
});

describe('graph-store (D-NET-GRAPH-WRITER-ABSENT)', () => {
  it('persistPlacementGraph écrit un JSON valide (structure graphe complète)', async () => {
    const { file, graph } = await persistPlacementGraph(testProjectId);

    expect(file).toBe(writtenFile);
    expect(graph.projectId).toBe(testProjectId);
    expect(typeof graph.generatedAt).toBe('string');
    expect(Number.isNaN(Date.parse(graph.generatedAt))).toBe(false);
    expect(Array.isArray(graph.components)).toBe(true);
    expect(Array.isArray(graph.pins)).toBe(true);
    expect(Array.isArray(graph.nets)).toBe(true);
    expect(Array.isArray(graph.constraints)).toBe(true);
    expect(Array.isArray(graph.unknowns)).toBe(true);
    expect(graph.components.length).toBeGreaterThan(0);
    expect(graph.nets.length).toBeGreaterThan(0);

    const raw = JSON.parse(await fs.readFile(writtenFile, 'utf8')) as Record<string, unknown>;
    expect(raw.projectId).toBe(testProjectId);
    expect(Array.isArray(raw.components)).toBe(true);
    expect(Array.isArray(raw.pins)).toBe(true);
    expect(Array.isArray(raw.nets)).toBe(true);
    expect(Array.isArray(raw.constraints)).toBe(true);
    expect(Array.isArray(raw.unknowns)).toBe(true);
  });

  it('readPlacementGraph retourne null si fichier absent', async () => {
    await fs.unlink(writtenFile).catch(() => undefined);
    const result = await readPlacementGraph('__test-graph-store__missing__');
    expect(result).toBeNull();
  });

  it('readPlacementGraph retourne le graphe après persistPlacementGraph (idempotence: 2 appels valides)', async () => {
    const first = await persistPlacementGraph(testProjectId);
    const second = await persistPlacementGraph(testProjectId);
    const readBack = await readPlacementGraph(testProjectId);

    expect(first.graph.projectId).toBe(testProjectId);
    expect(second.graph.projectId).toBe(testProjectId);
    expect(readBack).not.toBeNull();
    expect(readBack?.projectId).toBe(testProjectId);
    expect(Array.isArray(readBack?.components)).toBe(true);
    expect(Array.isArray(readBack?.nets)).toBe(true);
    expect(Array.isArray(readBack?.constraints)).toBe(true);
  });
});
