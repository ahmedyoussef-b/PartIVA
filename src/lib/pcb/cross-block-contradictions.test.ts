import { describe, expect, it } from 'vitest';
import { detectCrossBlockContradictions } from './cross-block-contradictions';
import type { RequirementAnswer } from './types';

function a(questionId: string, answer: string, blockId = 'b'): RequirementAnswer {
  return { blockId, questionId, answer, status: 'proposed' };
}

describe('M2.4 cross-block-contradictions', () => {
  it('1) power 3.3 + inputs capteur => power-level-sensor', () => {
    const out = detectCrossBlockContradictions([
      a('power', '3.3V', 'functions'),
      a('inputs', 'capteur', 'functions'),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      ruleId: 'power-level-sensor',
      questionIds: ['power', 'inputs'],
      severity: 'warning',
    });
  });

  it('2) WiFi sans consumption => wifi-consumption-missing', () => {
    const out = detectCrossBlockContradictions([
      a('communications', 'WiFi, BLE', 'functions'),
      // consumption absent
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]?.ruleId).toBe('wifi-consumption-missing');
    expect(out[0]?.questionIds).toEqual(['communications', 'consumption']);
  });

  it('3) industriel sans -40 => industrial-temp-range', () => {
    const out = detectCrossBlockContradictions([
      a('usage_type', 'industriel', 'usage'),
      a('temp_range', '0°C à 70°C', 'usage'),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]?.ruleId).toBe('industrial-temp-range');
    expect(out[0]?.questionIds).toEqual(['usage_type', 'temp_range']);
  });

  it('4) consumption > power (heuristique mA) => consumption-vs-power', () => {
    const out = detectCrossBlockContradictions([
      a('consumption', '500 mA', 'processing'),
      a('power', '100 mA', 'functions'),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]?.ruleId).toBe('consumption-vs-power');
    expect(out[0]?.questionIds).toEqual(['consumption', 'power']);
  });

  it('5) answers vide => []', () => {
    expect(detectCrossBlockContradictions([])).toEqual([]);
  });

  it('6) tri déterministe + déduplication (deux appels identiques => même sortie)', () => {
    const answers = [
      a('power', '3.3V', 'functions'),
      a('inputs', 'capteur', 'functions'),
      a('communications', 'WiFi', 'functions'),
      // no consumption => triggers wifi-consumption-missing too
    ];
    const out1 = detectCrossBlockContradictions(answers);
    const out2 = detectCrossBlockContradictions(answers);
    expect(out1).toEqual(out2);
    expect(out1.map((x) => x.ruleId)).toEqual([...out1.map((x) => x.ruleId)].sort());
    // no duplicates
    const keys = out1.map((x) => `${x.ruleId}|${x.questionIds.join(',')}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
