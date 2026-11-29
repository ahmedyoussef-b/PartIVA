// Repère partagé entre le plateau GLB, les marqueurs et la caméra 3D.
// Pur, testable : une seule origine (celle du .kicad_pcb) et une seule échelle.

export interface BoardFrame {
  widthMm: number;
  heightMm: number;
  originX: number;
  originY: number;
}

export const SCENE_SCALE_MM = 5;

/** Coordonnées KiCad absolues -> coordonnées scène centrées sur le plateau. */
export function toScene(x: number, y: number, board: BoardFrame): [number, number, number] {
  return [
    (x - board.originX - board.widthMm / 2) / SCENE_SCALE_MM,
    0,
    (y - board.originY - board.heightMm / 2) / SCENE_SCALE_MM,
  ];
}

export interface ViewFrame {
  center: [number, number, number];
  target: [number, number, number];
  camera: [number, number, number];
  radius: number;
}

/** Boîte englobante plateau + composants, puis caméra sur une diagonale. */
export function computeViewFrame(
  board: BoardFrame,
  components: Array<{ x: number; y: number }>,
  exploded = false,
): ViewFrame {
  const corners: Array<[number, number, number]> = [
    toScene(board.originX, board.originY, board),
    toScene(board.originX + board.widthMm, board.originY, board),
    toScene(board.originX, board.originY + board.heightMm, board),
    toScene(board.originX + board.widthMm, board.originY + board.heightMm, board),
    ...components.map((c) => toScene(c.x, c.y, board)),
  ];
  const xs = corners.map((p) => p[0]);
  const zs = corners.map((p) => p[2]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const radius = Math.max(maxX - minX, maxZ - minZ, 4) / 2;
  const centerY = exploded ? 1 : 0;
  const direction = [1, 0.8, 1.2] as const;
  const length = Math.hypot(...direction);
  const distance = Math.max(12, radius * 3.2);

  return {
    center: [centerX, centerY, centerZ],
    target: [centerX, centerY, centerZ],
    camera: [
      centerX + (direction[0] / length) * distance,
      centerY + (direction[1] / length) * distance,
      centerZ + (direction[2] / length) * distance,
    ],
    radius,
  };
}
