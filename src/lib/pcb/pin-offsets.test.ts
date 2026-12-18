import { describe, expect, it } from 'vitest';
import { pinOffset, pinOffsetFromDesign, rotateOffset } from './pin-offsets';
import type { Design1 } from './design/types';
import { promises as fs } from 'node:fs';
import path from 'node:path';

describe('pin-offsets (E.1 - table statique documentee)', () => {
  it('1. DIP-8 pin 8 = (+3.81, -3.81)', () => {
    expect(pinOffset('Package_DIP:DIP-8_W7.62mm', '8')).toEqual({ dx: 3.81, dy: -3.81 });
    expect(pinOffset('Package_DIP:DIP-8_W7.62mm', 1)).toEqual({ dx: -3.81, dy: -3.81 });
  });

  it('2. empreintes du projet : axial, C_Disc, LED, PinHeader', () => {
    expect(pinOffset('Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', '2')).toEqual({ dx: 3.81, dy: 0 });
    expect(pinOffset('Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm', '1')).toEqual({ dx: -2.5, dy: 0 });
    expect(pinOffset('LED_THT:LED_D5.0mm', 'A')).toEqual({ dx: 2.54, dy: 0 });
    expect(pinOffset('Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical', '2')).toEqual({ dx: 0, dy: 1.27 });
  });

  it('3. empreinte inconnue et broche inconnue -> null (pas de crash)', () => {
    expect(pinOffset('Inconnu:Truc', '1')).toBeNull();
    expect(pinOffset(undefined, '8')).toBeNull();
    expect(pinOffset('Package_DIP:DIP-8_W7.62mm', '99')).toBeNull();
  });

  it('4. rotation 90/180/270', () => {
    expect(rotateOffset({ dx: 3.81, dy: -3.81 }, 90)).toEqual({ dx: 3.81, dy: 3.81 });
    expect(rotateOffset({ dx: 3.81, dy: -3.81 }, 180)).toEqual({ dx: -3.81, dy: 3.81 });
    expect(rotateOffset({ dx: 3.81, dy: -3.81 }, 270)).toEqual({ dx: -3.81, dy: -3.81 });
  });

  it('5. resolution depuis DESIGN1 (U1.8)', async () => {
    const design = JSON.parse(
      await fs.readFile(
        path.join(process.cwd(), 'data', 'pcb-designs', 'cmxcgfelq00002ofc4sty18if.json'),
        'utf8',
      ),
    ) as Design1;
    expect(pinOffsetFromDesign(design, 'U1', '8')).toEqual({ dx: 3.81, dy: -3.81 });
    expect(pinOffsetFromDesign(design, 'ZZ9', '1')).toBeNull();
  });
});
