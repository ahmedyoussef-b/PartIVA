export interface MovePoint {
  x: number;
  y: number;
}

export type MoveMode = 'manual' | 'auto-adjust';

export interface MoveReportParams {
  ref: string;
  from: MovePoint | null;
  to: MovePoint;
  score: number | null;
  criteria: unknown;
  decision: string;
  suggestion?: unknown;
  ai: unknown;
  mode: MoveMode;
}

export interface MoveReportDetail {
  ref: string;
  from: MovePoint | null;
  to: MovePoint;
  score: number | null;
  criteria: unknown;
  decision: string;
  suggestion?: unknown;
  ai: unknown;
  mode: MoveMode;
}

export function buildMoveReportDetail(params: MoveReportParams): MoveReportDetail {
  const detail: MoveReportDetail = {
    ref: params.ref,
    from: params.from,
    to: params.to,
    score: params.score,
    criteria: params.criteria,
    decision: params.decision,
    ai: params.ai,
    mode: params.mode,
  };
  if (params.suggestion !== undefined) {
    detail.suggestion = params.suggestion;
  }
  return detail;
}

export function resolveMoveMode(rawMode: string | undefined): MoveMode {
  return rawMode === 'auto-adjust' ? 'auto-adjust' : 'manual';
}

export function computeDraggedPosition(mouseMm: MovePoint, offset: MovePoint): MovePoint {
  return { x: mouseMm.x + offset.x, y: mouseMm.y + offset.y };
}

export function shouldRollbackOnDecision(decision: string): boolean {
  return decision !== 'validated';
}
