'use client';

export type ConsoleEntryType =
  | 'CDC'
  | 'GÉNÉRATION'
  | 'PLACEMENT'
  | 'RE-OPT'
  | 'VERDICT'
  | 'RAG'
  | 'ERREUR'
  | 'ACTION'
  | 'API';

export type ConsoleEntry = {
  id: string;
  ts: string;
  type: ConsoleEntryType;
  summary: string;
  detail?: unknown;
  impact?: string;
};

const EVENT = 'pcb:console-entry';
const STORAGE_KEY = 'pcb-workflow-console-v1';
const MAX = 300;

function nowIso() {
  return new Date().toISOString();
}
function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getConsoleEntries(): ConsoleEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const arr = raw ? (JSON.parse(raw) as ConsoleEntry[]) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function save(entries: ConsoleEntry[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-MAX)));
  } catch {}
}

export function emitConsoleEntry(
  entry: Omit<ConsoleEntry, 'id' | 'ts'> & { id?: string; ts?: string },
) {
  if (typeof window === 'undefined') return;
  const full: ConsoleEntry = { id: entry.id ?? uid(), ts: entry.ts ?? nowIso(), ...entry };
  const next = [...getConsoleEntries(), full].slice(-MAX);
  save(next);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: full }));
}

export function clearConsoleEntries() {
  if (typeof window === 'undefined') return;
  save([]);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { __clear: true } }));
}

export function subscribeConsole(onChange: (entries: ConsoleEntry[]) => void) {
  const handler = () => onChange(getConsoleEntries());
  window.addEventListener(EVENT, handler as EventListener);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(EVENT, handler as EventListener);
    window.removeEventListener('storage', handler);
  };
}

function truncate(value: unknown, max = 6000): unknown {
  try {
    const s = JSON.stringify(value);
    if (!s) return value;
    if (s.length <= max) return value;
    return { __truncated: true, preview: s.slice(0, max) };
  } catch {
    return String(value);
  }
}

export async function loggedFetch(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  meta: { type: ConsoleEntryType; summary: string; impact?: string; detail?: unknown },
): Promise<Response> {
  const method = (init?.method || 'GET').toUpperCase();
  const url =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : (input as Request).url;
  emitConsoleEntry({
    type: meta.type,
    summary: `${meta.summary} — requête ${method}`,
    detail: { url, method, request: meta.detail ?? null },
    impact: meta.impact,
  });
  try {
    const res = await fetch(input, init);
    let body: unknown = null;
    try {
      body = await res.clone().json();
    } catch {
      try {
        body = await res.clone().text();
      } catch {
        body = null;
      }
    }
    emitConsoleEntry({
      type: res.ok ? meta.type : 'ERREUR',
      summary: `${meta.summary} — réponse ${res.status}`,
      detail: { url, method, status: res.status, ok: res.ok, body: truncate(body) },
      impact: meta.impact,
    });
    return res;
  } catch (e) {
    emitConsoleEntry({
      type: 'ERREUR',
      summary: `${meta.summary} — exception`,
      detail: { url, method, error: e instanceof Error ? e.message : String(e) },
      impact: meta.impact,
    });
    throw e;
  }
}
