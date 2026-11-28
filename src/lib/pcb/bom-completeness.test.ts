import { describe, expect, it } from 'vitest';
import { evaluateBomCompleteness, type BomComponentView } from './bom-completeness';

const mcu = (): BomComponentView => ({
  reference: 'U1',
  type: 'Microcontrôleur ATMega328P',
  value: '3,3V',
  libName: 'Package_DIP',
  footprintName: 'DIP-28_W7.62mm',
  rationale: 'cerveau de la carte',
});

const usb = (): BomComponentView => ({
  reference: 'J1',
  type: 'Connecteur USB',
  value: '5V',
  libName: 'Connector_USB',
  footprintName: 'USB_C_Receptacle_USB2.0',
});

const sensor = (): BomComponentView => ({
  reference: 'U3',
  type: 'Capteur humidité I2C',
  value: 'SHT31',
  libName: 'Sensor_Humidity',
  footprintName: 'DFN-8',
});

describe('evaluateBomCompleteness', () => {
  it('ajoute LDO, découplage, condo de masse et pull-up pour un MCU 3V3 alimenté en 5V', () => {
    const missing = evaluateBomCompleteness([mcu(), usb(), sensor()]).missing;
    const kinds = missing.map((m) => m.kind);
    expect(kinds).toContain('LDO');
    expect(kinds).toContain('DECOUPLING');
    expect(kinds).toContain('BULK');
    expect(kinds).toContain('I2C_PULLUP');
    const ldo = missing.find((m) => m.kind === 'LDO')!;
    expect(ldo).toMatchObject({
      reference: 'U4',
      value: 'AMS1117-3.3',
      libName: 'Package_TO_SOT_SMD',
      footprintName: 'SOT-223-3_TabPin2',
    });
    expect(ldo.rationale).toContain('U1');
  });

  it('ne propose rien si les composants de support existent déjà', () => {
    const complete: BomComponentView[] = [
      mcu(),
      usb(),
      sensor(),
      {
        reference: 'U2',
        type: 'Régulateur LDO 3V3',
        value: 'AMS1117-3.3',
        libName: 'Package_TO_SOT_SMD',
        footprintName: 'SOT-223-3_TabPin2',
      },
      { reference: 'C1', type: 'Condensateur 100nF', value: '100nF' },
      { reference: 'C2', type: 'Condensateur 10uF', value: '10uF' },
      { reference: 'C3', type: 'Condensateur 100nF', value: '100nF' },
      { reference: 'C4', type: 'Condensateur 100nF', value: '100nF' },
      { reference: 'R1', type: 'Pull-up I2C', value: '4.7k' },
      { reference: 'R2', type: 'Pull-up I2C', value: '4.7k' },
    ];
    expect(evaluateBomCompleteness(complete).missing).toEqual([]);
  });

  it('ajoute une résistance série LED et les condensateurs de quartz', () => {
    const missing = evaluateBomCompleteness([
      { reference: 'D1', type: 'LED rouge', value: 'LED' },
      { reference: 'Y1', type: 'Quartz 16MHz', value: '16MHz' },
    ]).missing;
    expect(missing.some((m) => m.kind === 'LED_RESISTOR')).toBe(true);
    expect(missing.filter((m) => m.kind === 'CRYSTAL_LOAD')).toHaveLength(2);
  });

  it('n’ajoute pas de batterie ni de LDO sans besoin 3V3', () => {
    const missing = evaluateBomCompleteness([
      { reference: 'U1', type: 'NE555', value: '5V' },
    ]).missing;
    expect(missing.some((m) => m.kind === 'LDO')).toBe(false);
    expect(missing.some((m) => /batter/i.test(m.type))).toBe(false);
  });

  it('alloue des références uniques même avec des lacunes', () => {
    const missing = evaluateBomCompleteness([
      mcu(),
      usb(),
      sensor(),
      { reference: 'C7', type: 'Condensateur 100nF', value: '100nF' },
    ]).missing;
    const capRefs = missing.filter((m) => m.kind === 'DECOUPLING').map((m) => m.reference);
    expect(new Set(capRefs).size).toBe(capRefs.length);
    expect(capRefs.every((r) => r.startsWith('C'))).toBe(true);
  });
});
