import type { RequirementAnswer } from './types';

export type CrossBlockSeverity = 'warning' | 'error';

export interface CrossBlockContradiction {
  ruleId: string;
  message: string;
  questionIds: string[];
  severity: CrossBlockSeverity;
}

function getAnswer(answers: RequirementAnswer[], questionId: string): string {
  return (answers.find((a) => a.questionId === questionId)?.answer ?? '').trim();
}

function hasNumber(text: string): boolean {
  return /\d+([.,]\d+)?/.test(text);
}

// Parse a current value in mA. Returns null if ambiguous / no current unit.
function parseCurrentMilliAmps(text: string): number | null {
  const t = text.toLowerCase().replace(',', '.');
  // Match number followed by current unit (ua/ma/a). Avoid bare numbers without unit.
  const m = t.match(/(\d+(?:\.\d+)?)\s*(u\s*a|µ\s*a|ma|a)\b/i);
  if (!m) return null;
  const value = Number(m[1]);
  if (!Number.isFinite(value)) return null;
  const unit = (m[2] || '').replace(/\s+/g, '').toLowerCase();
  if (unit === 'ma') return value;
  if (unit === 'a') return value * 1000;
  if (unit === 'ua' || unit === 'µa') return value / 1000;
  return null;
}

function dedupeAndSort(items: CrossBlockContradiction[]): CrossBlockContradiction[] {
  const seen = new Set<string>();
  const out: CrossBlockContradiction[] = [];
  for (const it of items) {
    const key = `${it.ruleId}|${[...it.questionIds].sort().join(',')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...it, questionIds: [...it.questionIds] });
  }
  out.sort((a, b) => {
    const r = a.ruleId.localeCompare(b.ruleId);
    if (r !== 0) return r;
    return a.questionIds.join(',').localeCompare(b.questionIds.join(','));
  });
  return out;
}

export function detectCrossBlockContradictions(answers: RequirementAnswer[]): CrossBlockContradiction[] {
  const list = Array.isArray(answers) ? answers : [];
  if (list.length === 0) return [];

  const out: CrossBlockContradiction[] = [];
  const power = getAnswer(list, 'power');
  const inputs = getAnswer(list, 'inputs');
  const communications = getAnswer(list, 'communications');
  const consumption = getAnswer(list, 'consumption');
  const usageType = getAnswer(list, 'usage_type');
  const tempRange = getAnswer(list, 'temp_range');

  // 1) power-level-sensor
  if (power && inputs && /3\.3/.test(power) && /capteur/i.test(inputs)) {
    out.push({
      ruleId: 'power-level-sensor',
      message: 'Capteur déclaré avec alimentation 3.3V — vérifier la compatibilité (level shifter ?)',
      questionIds: ['power', 'inputs'],
      severity: 'warning',
    });
  }

  // 2) wifi-consumption-missing
  if (communications && /wifi/i.test(communications) && !consumption) {
    out.push({
      ruleId: 'wifi-consumption-missing',
      message: 'WiFi sélectionné mais consommation non renseignée — critique pour le choix du MCU',
      questionIds: ['communications', 'consumption'],
      severity: 'warning',
    });
  }

  // 3) industrial-temp-range
  if (usageType === 'industriel' && tempRange && !tempRange.includes('-40')) {
    out.push({
      ruleId: 'industrial-temp-range',
      message: 'Usage industriel mais plage de température non étendue (-40°C recommandé)',
      questionIds: ['usage_type', 'temp_range'],
      severity: 'warning',
    });
  }

  // 4) consumption-vs-power (heuristique texte, courant mA/A)
  if (consumption && power && hasNumber(consumption) && hasNumber(power)) {
    const consMa = parseCurrentMilliAmps(consumption);
    const powMa = parseCurrentMilliAmps(power);
    if (consMa !== null && powMa !== null && consMa > powMa) {
      out.push({
        ruleId: 'consumption-vs-power',
        message: "Consommation cible potentiellement supérieure à l'alimentation disponible — vérifier",
        questionIds: ['consumption', 'power'],
        severity: 'warning',
      });
    }
  }

  return dedupeAndSort(out);
}
