import { describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildPinManifest, extractPinData } from './electrical-knowledge-extract';
import type { DatasheetManifest } from './electrical-knowledge';

async function mkTmp() { return fs.mkdtemp(path.join(os.tmpdir(), 'rag-elk2-')); }
async function writeText(p: string, v: string) { await fs.mkdir(path.dirname(p), { recursive: true }); await fs.writeFile(p, v, 'utf8'); }

const ne555Text = `
Table 4-1. Pin Functions
GND 1 Ground
TRIG 2 Input
OUT 3 Output
RESET 4 Input
CONT 5 Input/output
THRES 6 Input
DISCH 7 Output
VCC 8 Input supply voltage, 4.5 V to 16 V.
VCC Supply voltage 4.5 16 V
IO Output current ±225 mA
`;

const amsText = `
1A LDO Voltage Regulator
Input Supply Voltage VIN 18 V
VOUT 2
VIN 3
ADJ/GND 1
`;

describe('RAG-ELK-LOT2 extraction déterministe', () => {
  it('extrait U1 NE555 (pins + VCC limits + output current) sans invention', async () => {
    const root = await mkTmp();
    const ds = path.join(root, 'ne555.md');
    await writeText(ds, ne555Text);
    const res = await extractPinData(ds, 'U1', { ref: 'U1', source: 'TI', sourceType: 'local-rag', hash: 'abc', path: ds, collectedAt: '2026-01-01T00:00:00Z', matchedBy: 'ne555' });
    expect(res.status).toBe('partial');
    expect(res.pins).toHaveLength(8);
    const vcc = res.pins.find(p => p.pin_number === '8');
    expect(vcc?.pin_name).toBe('VCC');
    expect(vcc?.electrical_type).toBe('power_in');
    expect(vcc?.voltage_limits.min_v).toBe(4.5);
    expect(vcc?.voltage_limits.max_v).toBe(16);
    expect(vcc?.source_references.length).toBeGreaterThan(0);
    expect(['needs_review','verified']).toContain(vcc?.verification_status);
    const out = res.pins.find(p => p.pin_number === '3');
    expect(out?.electrical_type).toBe('output');
    expect(out?.current_limits.max_a).toBeCloseTo(0.225, 3);
    // no invented nominal
    expect(vcc?.voltage_limits.nominal_v).toBeNull();
  });

  it('extrait AMS1117 (VIN max + Iout max) avec needs_review', async () => {
    const root = await mkTmp();
    const ds = path.join(root, 'ams1117.md');
    await writeText(ds, amsText);
    const res = await extractPinData(ds, 'LDO', { ref: 'LDO', source: 'url', sourceType: 'local-rag', hash: 'def', path: ds, collectedAt: '2026-01-01T00:00:00Z', matchedBy: 'ams1117' });
    expect(res.status).toBe('partial');
    const vin = res.pins.find(p => p.pin_name === 'VIN');
    expect(vin?.voltage_limits.max_v).toBe(18);
    expect(vin?.electrical_type).toBe('power_in');
    expect(vin?.source_references.length).toBeGreaterThan(0);
    const vout = res.pins.find(p => p.pin_name === 'VOUT');
    expect(vout?.current_limits.max_a).toBe(1);
  });

  it('ref sans datasheet dans manifest LOT1 => unknown explicite', async () => {
    const manifest: DatasheetManifest = { projectId: 'p', generatedAt: '2026-01-01T00:00:00Z', refs: ['U1'], entries: [], unknowns: [{ ref: 'C1', reason: 'no ds', searchedPaths: [] }] };
    const out = await buildPinManifest(['C1'], manifest, { projectId: 'p', now: () => new Date('2026-12-16T00:00:00Z') });
    expect(out.candidates).toHaveLength(1);
    expect(out.candidates[0].status).toBe('unknown');
    expect(out.candidates[0].pins).toHaveLength(0);
    expect(out.candidates[0].unknowns[0]).toContain('No local datasheet');
  });

  it('source_references présentes quand valeur non-null est posée', async () => {
    const root = await mkTmp();
    const ds = path.join(root, 'ne555.md');
    await writeText(ds, ne555Text);
    const res = await extractPinData(ds, 'U1', { ref: 'U1', source: 'TI', sourceType: 'local-rag', hash: 'abc', path: ds, collectedAt: '2026-01-01T00:00:00Z', matchedBy: 'ne555' });
    for (const pin of res.pins) {
      const hasNonNull = [pin.voltage_limits.min_v, pin.voltage_limits.max_v, pin.voltage_limits.nominal_v, pin.current_limits.min_a, pin.current_limits.max_a, pin.current_limits.nominal_a].some(v => v !== null);
      if (hasNonNull) expect(pin.source_references.length).toBeGreaterThan(0);
    }
  });

  it('buildPinManifest agrège refs mixtes (U1 present, C1 absent)', async () => {
    const root = await mkTmp();
    const ds = path.join(root, 'ne555.md');
    await writeText(ds, ne555Text);
    const manifest: DatasheetManifest = {
      projectId: 'p', generatedAt: '2026-01-01T00:00:00Z', refs: ['U1','C1'],
      entries: [{ ref: 'U1', source: 'TI', sourceType: 'local-rag', hash: 'abc', path: ds, collectedAt: '2026-01-01T00:00:00Z', matchedBy: 'ne555' }],
      unknowns: [{ ref: 'C1', reason: 'no ds', searchedPaths: ['rag_data'] }],
    };
    const out = await buildPinManifest(['U1','C1'], manifest, { projectId: 'p', now: () => new Date('2026-12-16T00:00:00Z') });
    expect(out.summary.partial).toBe(1);
    expect(out.summary.unknown).toBe(1);
    expect(out.summary.pins).toBe(8);
    expect(out.candidates.find(c=>c.ref==='C1')?.status).toBe('unknown');
  });

  it('extrait fixture C1 (source fixture) => status fixture, verification_status fixture, source_references fixture', async () => {
    const ds = path.join(process.cwd(), 'src/lib/rag/fixtures/electrical/fixture_c1_capacitor.md');
    const res = await extractPinData(ds, 'C1', { ref: 'C1', source: 'fixture', sourceType: 'fixture', hash: 'h', path: ds, collectedAt: '2026-12-17T00:00:00Z', matchedBy: 'c1' });
    expect(res.status).toBe('fixture');
    expect(res.pins.length).toBeGreaterThan(0);
    expect(res.pins[0].verification_status).toBe('fixture');
    expect(res.pins[0].source_references[0].source).toBe('fixture');
    expect(res.unknowns.join(' ')).toContain('FIXTURE');
  });

  it('buildPinManifest avec fixture C1 => candidate fixture (pas unknown)', async () => {
    const ds = path.join(process.cwd(), 'src/lib/rag/fixtures/electrical/fixture_c1_capacitor.md');
    const manifest: DatasheetManifest = { projectId: 'p', generatedAt: '2026-12-17T00:00:00Z', refs: ['C1'], entries: [{ ref: 'C1', source: 'fixture', sourceType: 'fixture', hash: 'h', path: ds, collectedAt: '2026-12-17T00:00:00Z', matchedBy: 'c1' }], unknowns: [] };
    const out = await buildPinManifest(['C1'], manifest, { projectId: 'p', now: () => new Date('2026-12-17T00:00:00Z') });
    expect(out.candidates[0].status).toBe('fixture');
    expect(out.candidates[0].pins.length).toBeGreaterThan(0);
  });
});
