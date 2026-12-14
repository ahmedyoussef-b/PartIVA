import { describe, expect, it } from 'vitest';
import { validateNetlist, validateNetlistCompleteness, validateNetsAgainstFootprints } from './netlist-validation';

const components = [
  { reference: 'J1', name: '9V', footprint: 'Connector:TerminalBlock' },
  { reference: 'U1', name: 'NE555', footprint: 'Package_DIP:DIP-8' },
  { reference: 'C1', name: '10uF', footprint: 'Capacitor_THT:C_Disc' },
  { reference: 'Y1', name: '8MHz', footprint: 'Crystal:Crystal_HC49' },
];

describe('validateNetlist', () => {
  it('accepte une netlist cohérente', () => {
    const result = validateNetlist(components, [
      { name: 'VCC', pins: ['J1.1', 'U1.8'] },
      { name: 'GND', pins: ['J1.2', 'U1.1', 'C1.2'] },
    ]);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('bloque un composant actif sans GND', () => {
    const result = validateNetlist(components, [
      { name: 'VCC', pins: ['J1.1', 'U1.8'] },
      { name: 'SIG', pins: ['U1.3', 'C1.1'] },
    ]);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.code === 'NO_GND')).toBe(true);
    expect(result.errors.find((e) => e.code === 'NO_GND')?.message).toContain('U1');
  });

  it('détecte une broche inconnue', () => {
    const result = validateNetlist(components, [
      { name: 'GND', pins: ['J1.2', 'U9.1'] },
      { name: 'VCC', pins: ['J1.1', 'U1.8'] },
    ]);
    expect(result.errors.some((e) => e.code === 'UNKNOWN_PIN')).toBe(true);
  });

  it('détecte un net avec une seule broche', () => {
    const result = validateNetlist(components, [
      { name: 'GND', pins: ['J1.2', 'U1.1'] },
      { name: 'VCC', pins: ['J1.1'] },
    ]);
    expect(result.errors.some((e) => e.code === 'NET_TOO_SHORT')).toBe(true);
  });

  it('détecte une broche dupliquée sur deux nets', () => {
    const result = validateNetlist(components, [
      { name: 'GND', pins: ['J1.2', 'U1.1'] },
      { name: 'VCC', pins: ['J1.2', 'U1.8'] },
    ]);
    expect(result.errors.some((e) => e.code === 'DUPLICATE_PIN')).toBe(true);
  });

  it('vérifie qu’un net d’horloge connecte cristal et IC', () => {
    const result = validateNetlist(components, [
      { name: 'VCC', pins: ['J1.1', 'U1.8'] },
      { name: 'GND', pins: ['J1.2', 'U1.1'] },
      { name: 'OSC_IN', pins: ['U1.2', 'C1.1'] },
    ]);
    expect(result.errors.some((e) => e.code === 'CLOCK_NO_CRYSTAL')).toBe(true);
  });
});

describe('validateNetsAgainstFootprints', () => {
  const pads = new Map<string, string[]>([
    ['U2', ['1', '2', '3']],
    ['C1', ['1', '2']],
    ['U1', []],
  ]);
  const footprints = new Map<string, string>([
    ['U2', 'Package_TO_SOT_THT:TO-220-3_Vertical'],
    ['C1', 'Capacitor_SMD:C_0603_1608Metric'],
    ['U1', 'RF_Module:ESP32-WROOM-32'],
  ]);

  it('retire un pad inexistant sur une empreinte lisible, sans toVerify', () => {
    const result = validateNetsAgainstFootprints(
      [
        { name: 'VCC', pins: ['U2.4', 'C1.1'] },
        { name: 'GND', pins: ['U2.2', 'C1.2'] },
      ],
      pads,
      { footprintsByRef: footprints },
    );
    expect(result.nets).toEqual([{ name: 'GND', pins: ['U2.2', 'C1.2'] }]);
    expect(result.report.invalidPins).toEqual([
      {
        net: 'VCC',
        ref: 'U2',
        pin: 'U2.4',
        reason: 'PAD_NOT_FOUND',
        available: ['1', '2', '3'],
      },
    ]);
    expect(result.report.droppedPins).toEqual(['U2.4']);
    expect(result.report.droppedNets).toEqual([
      { name: 'VCC', pins: ['U2.4', 'C1.1'], reason: 'NET_TOO_SHORT' },
    ]);
    expect(result.report.toVerify).toEqual([]);
    expect(result.report.repaired).toBe(true);
  });

  it('retire une référence inventée', () => {
    const result = validateNetsAgainstFootprints(
      [
        { name: 'VCC', pins: ['RLY1.1', 'C1.1'] },
        { name: 'GND', pins: ['U2.2', 'C1.2'] },
      ],
      pads,
      { footprintsByRef: footprints },
    );
    expect(result.nets).toEqual([{ name: 'GND', pins: ['U2.2', 'C1.2'] }]);
    expect(result.report.invalidPins[0]).toMatchObject({
      ref: 'RLY1',
      pin: 'RLY1.1',
      reason: 'UNKNOWN_REFERENCE',
    });
  });

  it('conserve les pins d’une empreinte illisible et la marque toVerify', () => {
    const result = validateNetsAgainstFootprints(
      [
        { name: 'VCC', pins: ['U1.4', 'C1.1'] },
        { name: 'GND', pins: ['U1.1', 'C1.2'] },
      ],
      pads,
      { footprintsByRef: footprints },
    );
    expect(result.nets).toEqual([
      { name: 'VCC', pins: ['U1.4', 'C1.1'] },
      { name: 'GND', pins: ['U1.1', 'C1.2'] },
    ]);
    expect(result.report.invalidPins).toEqual([]);
    expect(result.report.droppedPins).toEqual([]);
    expect(result.report.toVerify).toEqual(['U1']);
    expect(result.report.unreadableFootprints).toEqual([
      { ref: 'U1', footprint: 'RF_Module:ESP32-WROOM-32' },
    ]);
  });

  it('ajoute les références résolues par fallback à toVerify', () => {
    const result = validateNetsAgainstFootprints([{ name: 'GND', pins: ['U2.2', 'C1.2'] }], pads, {
      footprintsByRef: footprints,
      fallbackRefs: new Set(['U2']),
    });
    expect(result.report.toVerify).toEqual(['U2']);
  });

  it('ne signale rien quand tout est valide', () => {
    const result = validateNetsAgainstFootprints([{ name: 'GND', pins: ['U2.2', 'C1.2'] }], pads, {
      footprintsByRef: footprints,
    });
    expect(result.nets).toEqual([{ name: 'GND', pins: ['U2.2', 'C1.2'] }]);
    expect(result.report.repaired).toBe(false);
    expect(result.report.invalidPins).toEqual([]);
  });
});

describe('validateNetlist - mode strict (P2)', () => {
  const COMPONENTS = [{ reference: 'R1' }, { reference: 'R2' }];

  it('strict: court-circuit intra-composant detecte', () => {
    const r = validateNetlist(
      COMPONENTS,
      [{ name: 'N1', pins: ['R1.1', 'R1.2', 'R2.1'] }],
      { strict: true },
    );
    // Warning seulement : liaisons legitimes possibles (pas de blocage).
    expect(r.warnings.some((e) => e.code === 'SHORT_SAME_COMPONENT')).toBe(true);
    expect(r.errors.some((e) => e.code === 'SHORT_SAME_COMPONENT')).toBe(false);
  });

  it('strict: composant orphelin detecte', () => {
    const r = validateNetlist(COMPONENTS, [{ name: 'N1', pins: ['R1.1', 'R1.2'] }], {
      strict: true,
    });
    expect(r.errors.some((e) => e.code === 'ORPHAN_COMPONENT' && e.message.includes('R2'))).toBe(
      true,
    );
  });

  it('strict: noms de nets dupliques', () => {
    const r = validateNetlist(
      COMPONENTS,
      [
        { name: 'N1', pins: ['R1.1', 'R2.1'] },
        { name: 'N1', pins: ['R1.2', 'R2.2'] },
      ],
      { strict: true },
    );
    expect(r.errors.some((e) => e.code === 'DUPLICATE_NET_NAME')).toBe(true);
  });

  it('strict: format de broche invalide', () => {
    const r = validateNetlist(
      [{ reference: 'U1-4' }, { reference: 'R2' }],
      [{ name: 'N1', pins: ['U1-4.1', 'R2.1'] }],
      { strict: true },
    );
    expect(r.errors.some((e) => e.code === 'BAD_PIN_FORMAT')).toBe(true);
  });

  it('defaut (non strict): aucune regle P2 ajoutee', () => {
    const r = validateNetlist(COMPONENTS, [{ name: 'N1', pins: ['R1.1', 'R1.2', 'R2.1'] }]);
    expect(r.errors.some((e) => e.code === 'SHORT_SAME_COMPONENT')).toBe(false);
    expect(r.errors.some((e) => e.code === 'ORPHAN_COMPONENT')).toBe(false);
    expect(r.errors.some((e) => e.code === 'DUPLICATE_NET_NAME')).toBe(false);
    expect(r.errors.some((e) => e.code === 'BAD_PIN_FORMAT')).toBe(false);
  });
});

describe('validateNetlistCompleteness (R1)', () => {
  const PADS = new Map([
    ['U1', ['1', '2', '3', '4', '5', '6', '7', '8']],
    ['R1', ['1', '2']],
  ]);
  const COMPLETE = [
    { name: 'GND', pins: ['U1.1', 'R1.2'] },
    { name: 'VCC', pins: ['U1.8', 'R1.1'] },
    { name: 'SIG', pins: ['U1.2', 'U1.3', 'U1.4', 'U1.5', 'U1.6', 'U1.7'] },
  ];

  it('netlist complete -> aucune erreur', () => {
    expect(validateNetlistCompleteness(COMPLETE, PADS)).toEqual([]);
  });

  it('broches orphelines (U1.2/U1.6 absents) -> PIN_ORPHELIN', () => {
    const nets = [
      { name: 'GND', pins: ['U1.1', 'R1.2'] },
      { name: 'VCC', pins: ['U1.8', 'R1.1'] },
      { name: 'SIG', pins: ['U1.3', 'U1.4', 'U1.5', 'U1.7'] },
    ];
    const issues = validateNetlistCompleteness(nets, PADS);
    expect(issues.filter((i) => i.code === 'PIN_ORPHELIN').map((i) => i.message)).toEqual([
      'PIN_ORPHELIN: U1.2',
      'PIN_ORPHELIN: U1.6',
    ]);
  });

  it('net singleton -> NET_SINGLETON', () => {
    const issues = validateNetlistCompleteness(
      [{ name: 'X', pins: ['U1.1'] }],
      new Map([['U1', ['1']]]),
    );
    expect(issues.some((i) => i.code === 'NET_SINGLETON')).toBe(true);
  });

  it('pin dans 2 nets -> PIN_MULTI_NET', () => {
    const issues = validateNetlistCompleteness(
      [
        { name: 'A', pins: ['R1.1', 'R1.2'] },
        { name: 'B', pins: ['R1.1'] },
      ],
      new Map([['R1', ['1', '2']]]),
    );
    expect(issues.some((i) => i.code === 'PIN_MULTI_NET')).toBe(true);
  });

  it('pin no-connect -> pas d erreur', () => {
    const issues = validateNetlistCompleteness(
      [{ name: 'A', pins: ['R1.1'] }],
      new Map([['R1', ['1', '2']]]),
      new Set(['R1.2']),
    );
    expect(issues.filter((i) => i.code === 'PIN_ORPHELIN')).toEqual([]);
  });
});
