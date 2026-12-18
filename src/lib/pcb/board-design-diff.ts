import type { Design1 } from './design/types';

export interface BoardDesignMismatch {
  ref: string;
  field: 'name' | 'value' | 'footprint';
  designValue: string;
  boardValue: string;
}

export interface BoardDesignDiff {
  missing: string[];
  extra: string[];
  mismatches: BoardDesignMismatch[];
}

type BoardComponentLite = {
  reference: string;
  value?: string;
  footprint?: string;
  libName?: string;
};

function normalizeRef(ref: unknown): string {
  return String(ref ?? '')
    .trim()
    .toUpperCase();
}

function text(value: unknown): string {
  return String(value ?? '').trim();
}

/**
 * Le board stocke le libellé du composant dans `value` (ex. "Resistor 1k")
 * alors que DESIGN1 sépare `name` et `value` (ex. "Resistor 1k" / "1k").
 * Un `value` de DESIGN1 est donc considéré compatible s'il est contenu dans
 * le libellé du board (ou inversement) : évite les faux positifs sur les
 * composants réels générés par `generateKicadPcb`.
 */
function valuesCompatible(designValue: string | undefined, boardValue: string | undefined): boolean {
  const d = text(designValue);
  const b = text(boardValue);
  if (!d || !b) return true;
  const dl = d.toLowerCase();
  const bl = b.toLowerCase();
  return dl === bl || bl.includes(dl) || dl.includes(bl);
}

export function diffBoardVsDesign(
  design: Design1,
  board: { components: BoardComponentLite[] },
): BoardDesignDiff {
  const designComponents = Array.isArray(design?.netlist?.components) ? design.netlist.components : [];
  const boardComponents = Array.isArray(board?.components) ? board.components : [];

  const designByRef = new Map<string, (typeof designComponents)[number]>();
  for (const component of designComponents) {
    const ref = normalizeRef(component.ref);
    if (ref && !designByRef.has(ref)) designByRef.set(ref, component);
  }

  const boardByRef = new Map<string, BoardComponentLite>();
  for (const component of boardComponents) {
    const ref = normalizeRef(component.reference);
    if (ref && !boardByRef.has(ref)) boardByRef.set(ref, component);
  }

  const missing: string[] = [];
  const extra: string[] = [];
  const mismatches: BoardDesignMismatch[] = [];

  for (const ref of designByRef.keys()) {
    if (!boardByRef.has(ref)) missing.push(ref);
  }
  for (const ref of boardByRef.keys()) {
    if (!designByRef.has(ref)) extra.push(ref);
  }

  for (const [ref, designComponent] of designByRef) {
    const boardComponent = boardByRef.get(ref);
    if (!boardComponent) continue;

    const designName = text(designComponent.name);
    const boardLabel = text(boardComponent.value);
    if (designName !== boardLabel) {
      mismatches.push({ ref, field: 'name', designValue: designName, boardValue: boardLabel });
    }

    const designFootprint = text(designComponent.footprint);
    const boardFootprint = text(boardComponent.footprint);
    if (designFootprint && boardFootprint && designFootprint !== boardFootprint) {
      mismatches.push({
        ref,
        field: 'footprint',
        designValue: designFootprint,
        boardValue: boardFootprint,
      });
    }

    if (!valuesCompatible(designComponent.value, boardComponent.value)) {
      mismatches.push({
        ref,
        field: 'value',
        designValue: text(designComponent.value),
        boardValue: boardLabel,
      });
    }
  }

  missing.sort((a, b) => a.localeCompare(b));
  extra.sort((a, b) => a.localeCompare(b));
  mismatches.sort(
    (a, b) => a.ref.localeCompare(b.ref) || a.field.localeCompare(b.field),
  );

  return { missing, extra, mismatches };
}
