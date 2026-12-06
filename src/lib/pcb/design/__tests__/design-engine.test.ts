import { describe, it, expect } from 'vitest';
import { validateDesign } from '../design-validation';
import { storeDesign } from '../design-store';
import type { Design1 } from '../types';

function makeDesign(overrides: Partial<Design1> = {}): Design1 {
  const base: Design1 = {
    id: 'test-design-valid',
    projectId: 'test-design-valid',
    projectName: 'Test LED Flasher',
    version: 1,
    status: 'draft',
    generatedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    specSummary: { projectName: 'Test LED Flasher', description: '5V NE555 LED flasher', requirementCount: 3, constraints: [] },
    netlist: {
      components: [
        { ref: 'U1', name: 'NE555', footprint: 'DIP-8', role: 'timer' },
        { ref: 'R1', name: 'Resistor 1k', value: '1k', footprint: '0805', role: 'timing' },
        { ref: 'D1', name: 'LED', footprint: 'LED_0805', role: 'indicator' },
      ],
      nets: [
        { name: 'VCC_5V', type: 'power', pins: ['U1.8', 'R1.1'] },
        { name: 'GND', type: 'ground', pins: ['U1.1', 'D1.K'] },
        { name: 'OUT', type: 'signal', pins: ['U1.3', 'D1.A'] },
      ],
      connections: [
        { from: 'U1.8', to: 'R1.1', net: 'VCC_5V' },
        { from: 'U1.1', to: 'D1.K', net: 'GND' },
        { from: 'U1.3', to: 'D1.A', net: 'OUT' },
      ],
      notes: ['test'],
    },
    placement: {
      board: { widthMm: 50, heightMm: 50, layers: 2, thicknessMm: 1.6 },
      components: [
        { ref: 'U1', name: 'NE555', xMm: 25, yMm: 25, rotationDeg: 0, side: 'top' },
        { ref: 'R1', name: 'Resistor 1k', xMm: 10, yMm: 10, rotationDeg: 0, side: 'top' },
        { ref: 'D1', name: 'LED', xMm: 40, yMm: 25, rotationDeg: 0, side: 'top' },
      ],
      rules: ['keep decoupling close'],
    },
    drcErc: {
      checks: [
        { id: 'ERC-001', label: 'Références uniques', category: 'netlist', status: 'pass', detail: 'OK' },
        { id: 'ERC-002', label: 'Net alimentation', category: 'netlist', status: 'pass', detail: 'OK' },
      ],
      summary: { pass: 2, fail: 0, warning: 0, todo: 0 },
    },
    simulations: [
      { name: 'Fréquence astable NE555', type: 'timing', input: { R1_ohm: 1000 }, result: { frequency_hz: 0.716 }, pass: true, note: 'ok' },
    ],
    ragCitations: [
      { collection: 'rag_spec', title: 'ipc-standards.md', source: 'rag_spec/ipc.md', score: 3.7, excerpt: '...' },
    ],
  };
  return { ...base, ...overrides } as Design1;
}

describe('design-validation (Module 3)', () => {
  it('retourne VERT sur un DESIGN1 valide', async () => {
    const design = makeDesign({ id: 'test-design-valid', projectId: 'test-design-valid' });
    await storeDesign(design);

    const result = await validateDesign('test-design-valid');

    expect(result.verdict).toBe('VERT');
    expect(result.blockers).toHaveLength(0);
    expect(result.checklist.length).toBeGreaterThan(0);
    const netCheck = result.checklist.find((c) => c.id === 'V-NET-003');
    expect(netCheck?.ok).toBe(true);
  });

  it('retourne ROUGE quand netlist/composants sont invalides', async () => {
    const broken = makeDesign({
      id: 'test-design-broken',
      projectId: 'test-design-broken',
      netlist: { components: [], nets: [], connections: [], notes: [] },
      placement: { board: { widthMm: 50, heightMm: 50, layers: 2, thicknessMm: 1.6 }, components: [], rules: [] },
      drcErc: { checks: [{ id: 'ERC-001', label: 'Références uniques', category: 'netlist', status: 'fail', detail: 'manquant' }], summary: { pass: 0, fail: 1, warning: 0, todo: 0 } },
      simulations: [],
      ragCitations: [],
    });
    await storeDesign(broken);

    const result = await validateDesign('test-design-broken');

    expect(result.verdict).toBe('ROUGE');
    expect(result.blockers.length).toBeGreaterThan(0);
    expect(result.checklist.some((c) => c.id === 'V-NET-001' && c.ok === false)).toBe(true);
  });
});
