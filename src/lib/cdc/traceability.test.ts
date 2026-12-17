import { describe, expect, it } from 'vitest';
import { buildTraceabilityMatrix } from './traceability';

describe('buildTraceabilityMatrix (CDC-13)', () => {
  it('traçabilité complète (CDC1/CDC2/SPEC1 alignés) => coverage 100%', () => {
    const out = buildTraceabilityMatrix({
      projectId: 'p1',
      cdc1Text: 'Le client veut une carte USB 5V avec LED témoin et fréquence 1Hz.',
      cdc2Text: 'CDC2: alimentation USB 5V, indicateur LED, fréquence 1Hz, carte 50x30mm.',
      spec: [
        { key: 'input_voltage', value: '5V' },
        { key: 'led_indicator', value: 'LED témoin' },
      ],
    });
    expect(out.validation_status).toBe('valid');
    expect(out.coverage).toBe(100);
    expect(out.gaps).toEqual([]);
    expect(out.entries.length).toBe(2);
    expect(out.entries[0].status).toBe('traced');
    expect(out.entries[0].chain).toEqual(['CDC1', 'CDC2', 'SPEC1.input_voltage']);
    expect(out.entries[0].cdc2Source).toBeTruthy();
    expect(out.entries[0].cdc1Source).toBeTruthy();
  });

  it('traçabilité partielle => gaps + coverage < 100%', () => {
    const out = buildTraceabilityMatrix({
      cdc1Text: 'Carte USB simple.',
      cdc2Text: 'CDC2: alimentation USB 5V.',
      spec: [
        { key: 'input_voltage', value: '5V' },
        { key: 'motor_torque_nm', value: '2Nm' },
      ],
    });
    expect(out.validation_status).toBe('needs_review');
    expect(out.coverage).toBeLessThan(100);
    expect(out.gaps).toContain('SPEC1.motor_torque_nm');
    const gap = out.entries.find((e) => e.specElement === 'SPEC1.motor_torque_nm');
    expect(gap?.status === 'gap' || gap?.status === 'partial').toBe(true);
  });

  it('CDC1 vide => incomplete + unknown explicite', () => {
    const out = buildTraceabilityMatrix({
      cdc1Text: '',
      cdc2Text: 'CDC2: 5V',
      spec: [{ key: 'input_voltage', value: '5V' }],
    });
    expect(out.validation_status).toBe('incomplete');
    expect(out.coverage).toBe(0);
    expect(out.unknowns.some((u) => u.includes('CDC1 absent ou vide'))).toBe(true);
  });

  it('CDC2 vide => incomplete + unknown explicite', () => {
    const out = buildTraceabilityMatrix({
      cdc1Text: 'Besoin 5V',
      cdc2Text: '',
      spec: [{ key: 'input_voltage', value: '5V' }],
    });
    expect(out.validation_status).toBe('incomplete');
    expect(out.unknowns.some((u) => u.includes('CDC2 absent ou vide'))).toBe(true);
  });

  it('SPEC1 vide => incomplete + unknown explicite', () => {
    const out = buildTraceabilityMatrix({
      cdc1Text: 'Besoin 5V',
      cdc2Text: 'CDC2 5V',
      spec: [],
    });
    expect(out.validation_status).toBe('incomplete');
    expect(out.unknowns.some((u) => u.includes('SPEC1 absent ou vide'))).toBe(true);
    expect(out.entries).toEqual([]);
  });
});
