// F8 — complétude électrique de la BOM. Pur, sans I/O ni LLM.
// Le LLM propose l'architecture ; on dérive mécaniquement les composants de
// support qu'elle rend nécessaires (alimentation, découplage, pull-up I2C).
// Aucune valeur n'est inventée au titre du cahier des charges : ce sont des
// conséquences d'ingénierie des composants choisis.

export type BomSupportKind =
  'LDO' | 'DECOUPLING' | 'BULK' | 'I2C_PULLUP' | 'LED_RESISTOR' | 'CRYSTAL_LOAD';

export interface BomComponentView {
  reference: string;
  type?: string;
  value?: string;
  libName?: string;
  footprintName?: string;
  rationale?: string;
}

export interface BomSuggestion {
  kind: BomSupportKind;
  forRef: string;
  reference: string;
  type: string;
  value: string;
  libName: string;
  footprintName: string;
  rationale: string;
}

function text(comp: BomComponentView): string {
  return [comp.type, comp.value, comp.rationale].filter(Boolean).join(' ').toLowerCase();
}

function nextRef(prefix: string, components: BomComponentView[]): string {
  let max = 0;
  for (const c of components) {
    const ref = c.reference.trim();
    if (!ref.startsWith(prefix)) continue;
    const n = Number.parseInt(ref.slice(prefix.length), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${prefix}${max + 1}`;
}

function hasValue(components: BomComponentView[], re: RegExp): boolean {
  return components.some((c) => re.test(text(c)));
}

export interface BomCompleteness {
  missing: BomSuggestion[];
}

export function evaluateBomCompleteness(components: BomComponentView[]): BomCompleteness {
  const missing: BomSuggestion[] = [];
  const refs = [...components];

  const mcu = components.find((c) => /(atmega|stm32|esp32|microcontr|mcu|\bu\d+\b)/.test(text(c)));
  const needs3v3 = components.some((c) => /3[.,]?3\s*v|3v3|3\.3v/.test(text(c)));
  const has5v = components.some((c) => /5\s*v|usb|usb\s*5/.test(text(c)));
  const hasRegulator = hasValue(components, /(ldo|r[eé]gulateur|regulator|7805|1117|buck|dc.?dc)/);

  if (mcu && needs3v3 && has5v && !hasRegulator) {
    const reference = nextRef('U', refs);
    refs.push({ reference });
    missing.push({
      kind: 'LDO',
      forRef: mcu.reference,
      reference,
      type: 'Régulateur 3,3 V (LDO)',
      value: 'AMS1117-3.3',
      libName: 'Package_TO_SOT_SMD',
      footprintName: 'SOT-223-3_TabPin2',
      rationale: `support: alimentation 3,3 V requise par ${mcu.reference} depuis 5 V USB`,
    });
  }

  const ics = components.filter(
    (c) =>
      /^(u|ic)\d+/i.test(c.reference.trim()) || /(mcu|microcontr|capteur|sensor)/.test(text(c)),
  );
  const decouplingCount = components.filter((c) => /100\s*n|0[.,]1\s*u|0\.1u/.test(text(c))).length;
  for (const ic of ics) {
    if (decouplingCount >= ics.length) break;
    const reference = nextRef('C', refs);
    refs.push({ reference });
    missing.push({
      kind: 'DECOUPLING',
      forRef: ic.reference,
      reference,
      type: 'Condensateur de découplage',
      value: '100nF',
      libName: 'Capacitor_SMD',
      footprintName: 'C_0603_1608Metric',
      rationale: `support: découplage ${ic.reference} (100 nF au plus près de VCC/GND)`,
    });
  }

  const rail = needs3v3 || has5v;
  if (rail && !hasValue(components, /10\s*u|10u|22\s*u/)) {
    const reference = nextRef('C', refs);
    refs.push({ reference });
    missing.push({
      kind: 'BULK',
      forRef: mcu?.reference ?? 'VCC',
      reference,
      type: 'Condensateur de découplage global',
      value: '10uF',
      libName: 'Capacitor_SMD',
      footprintName: 'C_0805_2012Metric',
      rationale: 'support: condensation de masse sur le rail d’alimentation',
    });
  }

  const i2c = components.filter((c) => /i2c|i²c|sda|scl/.test(text(c)));
  const pullUpCount = components.filter((c) => /4[.,]?7\s*k|10\s*k/.test(text(c))).length;
  if (i2c.length > 0) {
    for (let i = pullUpCount; i < 2; i += 1) {
      const reference = nextRef('R', refs);
      refs.push({ reference });
      missing.push({
        kind: 'I2C_PULLUP',
        forRef: i2c[0]!.reference,
        reference,
        type: 'Résistance de pull-up I2C',
        value: '4.7kΩ',
        libName: 'Resistor_SMD',
        footprintName: 'R_0603_1608Metric',
        rationale: `support: pull-up SDA/SCL du bus I2C (${i2c[0]!.reference})`,
      });
    }
  }

  const led = components.find((c) => /^d\d+/i.test(c.reference.trim()) || /led/.test(text(c)));
  if (led && !hasValue(components, /(3[3-9]0|1k)\s*r|[0-9]+\s*ohm/)) {
    const reference = nextRef('R', refs);
    refs.push({ reference });
    missing.push({
      kind: 'LED_RESISTOR',
      forRef: led.reference,
      reference,
      type: 'Résistance série LED',
      value: '330Ω',
      libName: 'Resistor_SMD',
      footprintName: 'R_0603_1608Metric',
      rationale: `support: limitation de courant de ${led.reference}`,
    });
  }

  const crystal = components.find(
    (c) => /^y\d+/i.test(c.reference.trim()) || /cristal|quartz/.test(text(c)),
  );
  const loadCount = components.filter((c) => /(1[28-9]|20|22)\s*p/.test(text(c))).length;
  if (crystal && loadCount < 2) {
    for (let i = loadCount; i < 2; i += 1) {
      const reference = nextRef('C', refs);
      refs.push({ reference });
      missing.push({
        kind: 'CRYSTAL_LOAD',
        forRef: crystal.reference,
        reference,
        type: 'Condensateur de charge quartz',
        value: '22pF',
        libName: 'Capacitor_SMD',
        footprintName: 'C_0603_1608Metric',
        rationale: `support: condensateurs de charge de ${crystal.reference}`,
      });
    }
  }

  return { missing };
}
