import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { validateLlmNetlist } from '@/lib/pcb/design/design-engine';
import { validateNetlist } from '@/lib/pcb/netlist-validation';

type Fixture = {
  name: string;
  components: Array<{ ref: string; name: string; footprint?: string; value?: string; role?: string }>;
  nets: Array<{ name: string; type: string; pins: string[] }>;
  expected: { valid: boolean; conflict?: boolean; missingPower?: boolean; missingGnd?: boolean };
};

function loadFixtures(): Fixture[] {
  const dir = path.join(process.cwd(), 'src/lib/net/fixtures');
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(path.join(dir, f), 'utf8')));
}

function analyze(f: Fixture) {
  const started = Date.now();
  const llm = validateLlmNetlist({
    components: f.components.map((c) => ({ ref: c.ref, name: c.name, value: c.value ?? '', footprint: c.footprint ?? '', role: c.role ?? '' })),
    nets: f.nets.map((n) => ({ name: n.name, type: n.type, pins: n.pins })),
    notes: [],
  });
  const basic = validateNetlist(f.components.map((c) => ({ reference: c.ref, name: c.name, footprint: c.footprint ?? null })), f.nets.map((n) => ({ name: n.name, pins: n.pins })));
  const pinOwners = new Map<string, string>();
  const conflicts: string[] = [];
  for (const n of f.nets) for (const p of n.pins) { const prev = pinOwners.get(p); if (prev && prev !== n.name) conflicts.push(`${p}:${prev}+${n.name}`); else pinOwners.set(p, n.name); }
  const hasPower = f.nets.some((n) => /vcc|vdd|vin|vout|power|3v3|5v/i.test(`${n.name} ${n.type}`));
  const hasGnd = f.nets.some((n) => /gnd|ground/i.test(`${n.name} ${n.type}`));
  const missingConnections = basic.errors.filter((e) => e.code === 'UNCONNECTED_PIN').length;
  const elapsedMs = Date.now() - started;
  return {
    name: f.name,
    expected: f.expected,
    measured: {
      validateLlmNetlist: llm,
      validateNetlistOk: basic.ok,
      validateNetlistErrors: basic.errors.map((e) => e.code),
      validateNetlistWarnings: basic.warnings.map((w) => w.code),
      conflicts,
      hasPower,
      hasGnd,
      missingConnections,
      elapsedMs,
    },
    pass:
      llm.ok === f.expected.valid &&
      (!!f.expected.conflict === (conflicts.length > 0)) &&
      (!!f.expected.missingPower === !hasPower) &&
      (!!f.expected.missingGnd === !hasGnd),
  };
}

describe('E.3-u / benchmark 7 circuits', () => {
  it('mesure les 7 fixtures et produit un rapport brut', () => {
    const fixtures = loadFixtures();
    expect(fixtures).toHaveLength(7);
    const results = fixtures.map(analyze);
    const report = {
      generatedAt: new Date().toISOString(),
      total: results.length,
      passed: results.filter((r) => r.pass).length,
      failed: results.filter((r) => !r.pass).length,
      metrics: {
        exactitude: Number((results.filter((r) => r.pass).length / results.length).toFixed(3)),
        conflitsDetectes: results.filter((r) => r.measured.conflicts.length > 0).length,
        connexionsManquantesDetectees: results.filter((r) => r.measured.missingConnections > 0 || !r.measured.hasGnd || !r.measured.hasPower).length,
        connexionsIncorrectes: results.filter((r) => r.measured.conflicts.length > 0).length,
        netsJustifies: results.filter((r) => r.measured.validateNetlistOk || r.measured.validateNetlistErrors.length > 0).length,
        tempsMsTotal: results.reduce((a, r) => a + r.measured.elapsedMs, 0),
      },
      results,
      notes: {
        D_NET_GATE_VS_STATUS: 'validated (UI, prêt pour examen) != gate.ok (compilation, prêt à compiler). LOT 4: proposal contraintes validated mais gate.ok=false.',
        D_NET_COMPLETENESS_ISSUES: 'LOT 4 gate completenessIssues=4 (proposition contraintes exclut OUT/LED_A; pins U1.3,R3.2,D1.A,D1.K non connectés dans cette variante). Échec documenté, route approve refuse 422.',
        D_NET_CONFLICT_SCOPE: 'Le contrôle conflict (verifyIndependent) évalue la proposition (conflictCount de la proposition). Le graphe LOT 3 contient 1 violation PIN_MULTI_NET R3.2; la proposition contraintes l exclut => conflict=pass côté proposition, violation graphe documentée séparément.',
      },
    };
    const outDir = path.join(process.cwd(), 'data', 'net-benchmark');
    mkdirSync(outDir, { recursive: true });
    writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
    console.log('BENCHMARK_REPORT=' + JSON.stringify(report));
    for (const r of results) {
      expect(r.pass, `${r.name}: ${JSON.stringify(r.measured)}`).toBe(true);
    }
  });
});
