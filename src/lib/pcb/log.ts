type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface PcbLogPayload {
  event: string;
  projectId?: string;
  status?: 'ok' | 'warn' | 'error' | 'start';
  details?: Record<string, unknown>;
  error?: unknown;
  level?: LogLevel;
  durationMs?: number;
}

/**
 * Minimal structured logger for PCB routes (restored stub for build compatibility).
 */
export function pcbLog(_module: string, _action: string, payload: PcbLogPayload): void {
  const level =
    payload.level ??
    (payload.status === 'error' ? 'error' : payload.status === 'warn' ? 'warn' : 'info');
  const line = `[pcb:${_module}:${_action}] ${payload.event}${payload.projectId ? ` project=${payload.projectId}` : ''}${payload.status ? ` status=${payload.status}` : ''}${typeof payload.durationMs === 'number' ? ` ${payload.durationMs}ms` : ''}`;
  if (level === 'error') console.error(line, payload.details ?? '', payload.error ?? '');
  else if (level === 'warn') console.warn(line, payload.details ?? '');
  else console.log(line, payload.details ?? '');
}
