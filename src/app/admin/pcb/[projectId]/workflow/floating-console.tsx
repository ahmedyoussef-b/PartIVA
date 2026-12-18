'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  clearConsoleEntries,
  getConsoleEntries,
  subscribeConsole,
  type ConsoleEntry,
  type ConsoleEntryType,
} from './workflow-console';

type Pos = { x: number; y: number; w: number; h: number; open: boolean };
const POS_KEY = 'pcb-workflow-console-pos-v1';

function clampPos(p: Pos): Pos {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const w = Math.min(Math.max(320, p.w), Math.max(320, vw - 16));
  const h = Math.min(Math.max(200, p.h), Math.max(200, vh - 16));
  const x = Math.min(Math.max(8, p.x), Math.max(8, vw - w - 8));
  const y = Math.min(Math.max(8, p.y), Math.max(8, vh - h - 8));
  return { x, y, w, h, open: p.open };
}

function defaultPos(): Pos {
  if (typeof window === 'undefined') return { x: 20, y: 20, w: 560, h: 360, open: true };
  return clampPos({
    x: window.innerWidth - 600,
    y: window.innerHeight - 420,
    w: 560,
    h: 360,
    open: false,
  });
}

function loadPos(): Pos {
  if (typeof window === 'undefined') return defaultPos();
  try {
    const raw = window.localStorage.getItem(POS_KEY);
    if (!raw) return defaultPos();
    return clampPos({ ...defaultPos(), ...(JSON.parse(raw) as Partial<Pos>) });
  } catch {
    return defaultPos();
  }
}

function savePos(p: Pos) {
  try { window.localStorage.setItem(POS_KEY, JSON.stringify(p)); } catch {}
}

const TYPES: Array<'TOUT' | ConsoleEntryType> = ['TOUT', 'ACTION', 'API', 'GÉNÉRATION', 'PLACEMENT', 'RE-OPT', 'VERDICT', 'RAG', 'ERREUR', 'CDC'];

function badgeClass(type: ConsoleEntryType) {
  switch (type) {
    case 'ERREUR': return 'bg-red-100 text-red-700 border-red-200';
    case 'VERDICT': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
    case 'PLACEMENT': return 'bg-blue-100 text-blue-700 border-blue-200';
    case 'RE-OPT': return 'bg-cyan-100 text-cyan-700 border-cyan-200';
    case 'GÉNÉRATION': return 'bg-violet-100 text-violet-700 border-violet-200';
    case 'RAG': return 'bg-amber-100 text-amber-700 border-amber-200';
    case 'CDC': return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'ACTION': return 'bg-orange-100 text-orange-700 border-orange-200';
    default: return 'bg-gray-100 text-gray-700 border-gray-200';
  }
}

function fmtTs(ts: string) {
  try { return new Date(ts).toLocaleTimeString(); } catch { return ts; }
}

export function FloatingConsoleDock() {
  const [pos, setPos] = useState<Pos>(defaultPos);
  const [entries, setEntries] = useState<ConsoleEntry[]>([]);
  const [filter, setFilter] = useState<'TOUT' | ConsoleEntryType>('TOUT');
  const [expanded, setExpanded] = useState<string | null>(null);
  const dragRef = useRef<{ mode: 'drag' | 'resize'; sx: number; sy: number; origin: Pos } | null>(null);

  useEffect(() => { setPos(loadPos()); setEntries(getConsoleEntries()); }, []);
  useEffect(() => subscribeConsole(setEntries), []);
  useEffect(() => { if (typeof window !== 'undefined') savePos(pos); }, [pos]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = e.clientX - d.sx;
      const dy = e.clientY - d.sy;
      setPos(() => {
        if (d.mode === 'drag') return clampPos({ ...d.origin, x: d.origin.x + dx, y: d.origin.y + dy });
        return clampPos({ ...d.origin, w: d.origin.w + dx, h: d.origin.h + dy });
      });
    };
    const onUp = () => { dragRef.current = null; };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  }, []);

  const filtered = useMemo(() => filter === 'TOUT' ? entries : entries.filter((e) => e.type === filter), [entries, filter]);

  const startDrag = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = { mode: 'drag', sx: e.clientX, sy: e.clientY, origin: pos };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const startResize = (e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    dragRef.current = { mode: 'resize', sx: e.clientX, sy: e.clientY, origin: pos };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const copy = async () => {
    const payload = JSON.stringify({ entries: filtered }, null, 2);
    try { await navigator.clipboard.writeText(payload); }
    catch { /* fallback */ const ta = document.createElement('textarea'); ta.value = payload; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  };
  const download = () => {
    const blob = new Blob([JSON.stringify({ entries: filtered }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `console-log-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <button
        type="button"
        data-testid="workflow-console-toggle"
        onClick={() => setPos((p) => clampPos({ ...p, open: !p.open }))}
        className="rounded border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
        title="Ouvrir/fermer la console workflow"
      >
        {pos.open ? 'Masquer console' : 'Console'}
      </button>

      {pos.open && (
        <div
          data-testid="workflow-console"
          style={{ position: 'fixed', left: pos.x, top: pos.y, width: pos.w, height: pos.h, zIndex: 50 }}
          className="flex flex-col overflow-hidden rounded-lg border border-border bg-background shadow-2xl"
        >
          <div
            data-testid="workflow-console-header"
            onPointerDown={startDrag}
            className="flex cursor-move items-center justify-between gap-2 border-b bg-muted/40 px-2 py-1.5 text-xs"
          >
            <div className="font-semibold">Console workflow (CDC → netlist)</div>
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-muted-foreground">{filtered.length}/{entries.length}</span>
              <button type="button" data-testid="workflow-console-copy" onClick={copy} className="rounded border px-1.5 py-0.5 hover:bg-muted">Copier</button>
              <button type="button" data-testid="workflow-console-download" onClick={download} className="rounded border px-1.5 py-0.5 hover:bg-muted">JSON</button>
              <button type="button" data-testid="workflow-console-clear" onClick={() => { clearConsoleEntries(); setEntries([]); }} className="rounded border px-1.5 py-0.5 hover:bg-muted">Vider</button>
              <button type="button" data-testid="workflow-console-close" onClick={() => setPos((p) => ({ ...p, open: false }))} className="rounded border px-1.5 py-0.5 hover:bg-muted">×</button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1 border-b p-1">
            {TYPES.map((t) => (
              <button key={t} type="button" onClick={() => setFilter(t)}
                className={`rounded border px-1.5 py-0.5 text-[10px] ${filter === t ? 'bg-foreground text-background' : 'bg-background hover:bg-muted'}`}>
                {t}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-auto p-1 font-mono text-[10px]">
            {filtered.length === 0 && <div className="p-2 text-muted-foreground">Aucune entrée.</div>}
            {filtered.slice().reverse().map((e, i) => (
              <div key={e.id} data-testid={`workflow-console-entry-${i}`} className="mb-1 rounded border bg-background p-1">
                <div className="flex items-start gap-1">
                  <span className="shrink-0 text-muted-foreground">{fmtTs(e.ts)}</span>
                  <span className={`shrink-0 rounded border px-1 ${badgeClass(e.type)}`}>{e.type}</span>
                  <span className="min-w-0 flex-1 break-words">{e.summary}</span>
                  <button type="button" className="shrink-0 rounded border px-1 hover:bg-muted" onClick={() => setExpanded((x) => x === e.id ? null : e.id)}>{expanded === e.id ? '−' : '+'}</button>
                </div>
                {e.impact && <div className="mt-0.5 text-muted-foreground">impact: {e.impact}</div>}
                {expanded === e.id && <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded bg-muted/30 p-1">{JSON.stringify(e.detail, null, 2)}</pre>}
              </div>
            ))}
          </div>

          <div
            data-testid="workflow-console-resize"
            onPointerDown={startResize}
            className="absolute bottom-0 right-0 h-4 w-4 cursor-se-resize"
            style={{ touchAction: 'none' }}
            title="Redimensionner"
          >
            <svg viewBox="0 0 16 16" className="h-4 w-4 text-muted-foreground"><path fill="currentColor" d="M14 14H10v-1h3v-3h1v4zm-4 0H6v-1h4v1zm-6 0H2v-4h1v3h1v1zm10-6h-1V4h1v4z"/></svg>
          </div>
        </div>
      )}
    </>
  );
}

export default FloatingConsoleDock;
