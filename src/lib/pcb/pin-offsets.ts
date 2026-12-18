// E.1 - offsets statiques de broches pour les 8 empreintes du projet.
// OFFSETS APPROXIMATIFS DÉRIVÉS DES DIMENSIONS KiCad/IPC, à raffiner si les
// empreintes exactes diffèrent. Aucune bibliothèque .pretty n'est installée
// (pcb_pins ne contient pas de coordonnées) : cette table est la source
// déterministe utilisée par les règles électriques broche-à-broche.

import type { Design1 } from './design/types';

export interface PinOffset {
  dx: number;
  dy: number;
}

const DIP8: Record<string, PinOffset> = {
  '1': { dx: -3.81, dy: -3.81 },
  '2': { dx: -3.81, dy: -1.27 },
  '3': { dx: -3.81, dy: 1.27 },
  '4': { dx: -3.81, dy: 3.81 },
  '5': { dx: 3.81, dy: 3.81 },
  '6': { dx: 3.81, dy: 1.27 },
  '7': { dx: 3.81, dy: -1.27 },
  '8': { dx: 3.81, dy: -3.81 },
};
const AXIAL: Record<string, PinOffset> = {
  '1': { dx: -3.81, dy: 0 },
  '2': { dx: 3.81, dy: 0 },
};
const C_DISC: Record<string, PinOffset> = {
  '1': { dx: -2.5, dy: 0 },
  '2': { dx: 2.5, dy: 0 },
};
const LED_D5: Record<string, PinOffset> = {
  '1': { dx: -2.54, dy: 0 },
  '2': { dx: 2.54, dy: 0 },
  K: { dx: -2.54, dy: 0 },
  A: { dx: 2.54, dy: 0 },
};
const PIN_HEADER_1X02: Record<string, PinOffset> = {
  '1': { dx: 0, dy: -1.27 },
  '2': { dx: 0, dy: 1.27 },
};

function tableForFootprint(footprint: string): Record<string, PinOffset> | null {
  const fp = footprint.toLowerCase();
  if (/dip.?8/.test(fp)) return DIP8;
  if (/axial/.test(fp)) return AXIAL;
  if (/c_disc|capacitor_tht:c_disc/.test(fp)) return C_DISC;
  if (/led_d5|led_d/.test(fp)) return LED_D5;
  if (/pinheader_1x02|pin_header_1x02/.test(fp)) return PIN_HEADER_1X02;
  return null;
}

/** Offset (dx, dy) d'une broche par rapport au centre du composant, ou null. */
export function pinOffset(footprint: string | undefined | null, pin: string | number): PinOffset | null {
  if (!footprint) return null;
  const table = tableForFootprint(footprint);
  if (!table) return null;
  const key = String(pin).trim().toUpperCase();
  return table[key] ?? null;
}

/** Offset résolu depuis DESIGN1 pour une référence donnée. */
export function pinOffsetFromDesign(
  design: Design1,
  ref: string,
  pin: string | number,
): PinOffset | null {
  const component = design.netlist.components.find(
    (c) => c.ref.trim().toUpperCase() === ref.trim().toUpperCase(),
  );
  return pinOffset(component?.footprint, pin);
}

/** Applique la rotation du composant à un offset (0/90/180/270 degrés). */
export function rotateOffset(offset: PinOffset, rotationDeg: number): PinOffset {
  switch (((Math.round(rotationDeg) % 360) + 360) % 360) {
    case 90:
      return { dx: -offset.dy, dy: offset.dx };
    case 180:
      return { dx: -offset.dx, dy: -offset.dy };
    case 270:
      return { dx: offset.dy, dy: -offset.dx };
    default:
      return offset;
  }
}
