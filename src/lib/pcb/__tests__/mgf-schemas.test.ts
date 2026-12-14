import { describe, expect, it } from 'vitest';
import {
  parseComponentPlacement,
  parseCrossReview,
  parseMoveVerdict,
  parseNetsProposal,
  parsePlacementProposal,
  parseSingleNetCorrection,
} from '../mgf-schemas';

const VALID = {
  placement: [
    { ref: 'U1', xMm: 10, yMm: 20, rotationDeg: 0 },
    { ref: 'R1', xMm: 15.5, yMm: 25.5, rotationDeg: 90 },
  ],
  rationale: 'regroupement autour de U1',
};

const VALID_COMPONENT = { ref: 'U1', xMm: 10, yMm: 20, rotationDeg: 45, rationale: 'proche du connecteur' };

describe('parsePlacementProposal', () => {
  it('1. JSON valide -> objet retourne', () => {
    expect(parsePlacementProposal(JSON.stringify(VALID))).toEqual(VALID);
  });

  it('2. fence ```json -> parse OK', () => {
    expect(parsePlacementProposal('```json\n' + JSON.stringify(VALID) + '\n```')).toEqual(VALID);
  });

  it('3. fence ``` -> parse OK', () => {
    expect(parsePlacementProposal('```\n' + JSON.stringify(VALID) + '\n```')).toEqual(VALID);
  });

  it('4. texte avant/apres -> parse OK', () => {
    expect(
      parsePlacementProposal('Voici la proposition:\n' + JSON.stringify(VALID) + '\nFin du rapport.'),
    ).toEqual(VALID);
  });

  it('5. JSON syntaxiquement invalide -> throw JSON invalide', () => {
    expect(() => parsePlacementProposal('{ placement: [')).toThrow(/JSON invalide/);
  });

  it('6. champ manquant -> throw Schema invalide', () => {
    expect(() =>
      parsePlacementProposal(JSON.stringify({ placement: VALID.placement })),
    ).toThrow(/Schéma invalide/);
  });

  it('7. xMm infini -> throw (finite)', () => {
    const raw = JSON.stringify(VALID).replace('"xMm":10', '"xMm":1e999');
    expect(() => parsePlacementProposal(raw)).toThrow(/Schéma invalide/);
  });

  it('8. rotationDeg 400 -> throw (max 360)', () => {
    const bad = { ...VALID, placement: [{ ...VALID.placement[0], rotationDeg: 400 }] };
    expect(() => parsePlacementProposal(JSON.stringify(bad))).toThrow(/Schéma invalide/);
  });

  it('9. placement vide -> throw (min 1)', () => {
    expect(() => parsePlacementProposal(JSON.stringify({ placement: [], rationale: 'x' }))).toThrow(
      /Schéma invalide/,
    );
  });

  it('10. rationale vide -> throw (min 1)', () => {
    expect(() =>
      parsePlacementProposal(JSON.stringify({ placement: VALID.placement, rationale: '' })),
    ).toThrow(/Schéma invalide/);
  });
});

describe('parseComponentPlacement', () => {
  it('11. JSON valide -> parse OK', () => {
    expect(parseComponentPlacement(JSON.stringify(VALID_COMPONENT))).toEqual(VALID_COMPONENT);
  });

  it('12. JSON invalide -> throw', () => {
    expect(() => parseComponentPlacement('{"ref":"U1"}')).toThrow(/Schéma invalide/);
    expect(() => parseComponentPlacement('pas du json')).toThrow(/JSON invalide/);
  });
});

describe('parseCrossReview', () => {
  const VALID = JSON.stringify({
    scores: [
      { source: 'assembled', score: 8, rationale: 'ok' },
      { source: 'gemini', score: 7, rationale: 'ok' },
    ],
    selectedSource: 'assembled',
    overallRationale: 'meilleur',
  });

  it('13. JSON valide -> parse OK', () => {
    expect(parseCrossReview(VALID)).toMatchObject({ selectedSource: 'assembled' });
  });

  it('14. JSON invalide -> throw', () => {
    expect(() => parseCrossReview('pas du json')).toThrow(/JSON invalide/);
  });

  it('15. score hors 1-10 -> throw', () => {
    const bad = JSON.stringify({
      ...JSON.parse(VALID),
      scores: [
        { source: 'assembled', score: 11, rationale: 'x' },
        { source: 'gemini', score: 7, rationale: 'y' },
      ],
    });
    expect(() => parseCrossReview(bad)).toThrow(/Schéma invalide/);
  });
});

describe('parseNetsProposal (P2)', () => {
  const VALID_NETS = JSON.stringify({
    nets: [{ name: 'GND', pins: ['U1.1', 'C1.2'] }],
    rationale: 'plan de masse',
  });

  it('16. JSON valide -> parse OK', () => {
    expect(parseNetsProposal(VALID_NETS)).toMatchObject({ nets: [{ name: 'GND' }] });
  });

  it('17. fences markdown -> parse OK', () => {
    expect(parseNetsProposal('```json\n' + VALID_NETS + '\n```')).toMatchObject({
      nets: [{ name: 'GND', pins: ['U1.1', 'C1.2'] }],
    });
  });

  it('18. format de broche invalide -> throw', () => {
    expect(() =>
      parseNetsProposal(
        JSON.stringify({ nets: [{ name: 'N', pins: ['U1-1', 'U1-2'] }], rationale: 'x' }),
      ),
    ).toThrow(/Schéma invalide/);
  });

  it('19. moins de 2 broches -> throw', () => {
    expect(() =>
      parseNetsProposal(JSON.stringify({ nets: [{ name: 'N', pins: ['U1.1'] }], rationale: 'x' })),
    ).toThrow(/Schéma invalide/);
  });

  it('20. liste de nets vide -> throw', () => {
    expect(() => parseNetsProposal(JSON.stringify({ nets: [], rationale: 'x' }))).toThrow(
      /Schéma invalide/,
    );
  });
});

describe('parseMoveVerdict (Phase C MGF)', () => {
  it('24. verdict valide -> parse OK', () => {
    expect(
      parseMoveVerdict(JSON.stringify({ decision: 'validated', score: 88, rationale: 'ok' })),
    ).toMatchObject({ decision: 'validated', score: 88 });
  });

  it('25. decision invalide ou score hors bornes -> throw', () => {
    expect(() =>
      parseMoveVerdict(JSON.stringify({ decision: 'peut-etre', score: 50, rationale: 'x' })),
    ).toThrow(/Schéma invalide/);
    expect(() =>
      parseMoveVerdict(JSON.stringify({ decision: 'validated', score: 101, rationale: 'x' })),
    ).toThrow(/Schéma invalide/);
  });
});

describe('parseSingleNetCorrection (Phase B)', () => {
  const VALID = JSON.stringify({
    net: { name: 'RESET', pins: ['U1.4', 'R1.2'] },
    rationale: 'correction du pin',
  });

  it('21. 1 net accepte', () => {
    expect(parseSingleNetCorrection(VALID)).toMatchObject({ net: { name: 'RESET' } });
  });

  it('22. 0 net rejete', () => {
    expect(() =>
      parseSingleNetCorrection(JSON.stringify({ net: { name: 'X', pins: [] }, rationale: 'x' })),
    ).toThrow(/Schéma invalide/);
  });

  it('23. plusieurs nets rejetes (objet strict)', () => {
    expect(() =>
      parseSingleNetCorrection(
        JSON.stringify({
          net: { name: 'RESET', pins: ['U1.4', 'R1.2'] },
          nets: [{ name: 'GND', pins: ['U1.1', 'C1.2'] }],
          rationale: 'x',
        }),
      ),
    ).toThrow(/Schéma invalide/);
  });
});
