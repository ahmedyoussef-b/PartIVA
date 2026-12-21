'use client';

import * as React from 'react';
import { PcbWizard } from './PcbWizard';
import { Pcb3DViewer } from './Pcb3DViewer';
import { usePcbLiveState } from './PcbLiveStateProvider';
import { buildMoveReportDetail, computeDraggedPosition, resolveMoveMode, shouldRollbackOnDecision } from '@/lib/pcb/canvas-move-helpers';
import { readPlacementLocked, readProposalParam } from '@/lib/pcb/canvas-lock-helpers';
type Pad = {
  number: string;
  type: string;
  shape: string;
  x: number;
  y: number;
  w: number;
  h: number;
  drill?: number;
  rotation: number;
  layers: string[];
};
type Graphic = {
  type: 'line' | 'rect' | 'circle' | 'arc';
  layer: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  x3?: number;
  y3?: number;
  width?: number;
};
type BoardComponent = {
  reference: string;
  value: string;
  x: number;
  y: number;
  rotation: number;
  layer: string;
  footprint: string;
  libName?: string;
  status?: string;
  stock?: number | null;
  pads: Pad[];
  graphics: Graphic[];
};
type BoardTrack = {
  start: { x: number; y: number };
  end: { x: number; y: number };
  width: number;
  layer: string;
  net?: string;
};
type BoardVia = {
  x: number;
  y: number;
  size: number;
  drill?: number;
  layers: string[];
  net?: string;
};
type BoardZone = {
  layer: string;
  net?: string;
  points: Array<{ x: number; y: number }>;
};

type BoardNet = {
  name: string;
  pins: string[];
};

type BoardData = {
  board: {
    origin: { x: number; y: number };
    dimensions: { width: number; height: number };
    edges: Graphic[];
    tracks?: BoardTrack[];
    vias?: BoardVia[];
    zones?: BoardZone[];
  };
  components: BoardComponent[];
  nets?: BoardNet[];
};

function rotatePoint(x: number, y: number, deg: number) {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: x * c - y * s, y: x * s + y * c };
}
function toWorld(fpX: number, fpY: number, fpRot: number, lx: number, ly: number, lRot = 0) {
  const p = rotatePoint(lx, ly, fpRot + lRot);
  return { x: fpX + p.x, y: fpY + p.y };
}
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function drawGraphic(
  ctx: CanvasRenderingContext2D,
  g: Graphic,
  sx: (x: number) => number,
  sy: (y: number) => number,
  scale: number,
) {
  ctx.lineWidth = Math.max(0.75, (g.width || 0.12) * scale);
  if (g.type === 'line') {
    ctx.beginPath();
    ctx.moveTo(sx(g.x1), sy(g.y1));
    ctx.lineTo(sx(g.x2), sy(g.y2));
    ctx.stroke();
  } else if (g.type === 'rect') {
    const x = Math.min(g.x1, g.x2),
      y = Math.min(g.y1, g.y2);
    ctx.strokeRect(sx(x), sy(y), Math.abs(g.x2 - g.x1) * scale, Math.abs(g.y2 - g.y1) * scale);
  } else if (g.type === 'circle') {
    const r = Math.hypot(g.x2 - g.x1, g.y2 - g.y1);
    ctx.beginPath();
    ctx.arc(sx(g.x1), sy(g.y1), r * scale, 0, Math.PI * 2);
    ctx.stroke();
  } else if (g.type === 'arc') {
    ctx.beginPath();
    ctx.moveTo(sx(g.x1), sy(g.y1));
    ctx.lineTo(sx(g.x2), sy(g.y2));
    ctx.stroke();
  }
}
function drawGraphicLocal(
  ctx: CanvasRenderingContext2D,
  comp: BoardComponent,
  g: Graphic,
  sx: (x: number) => number,
  sy: (y: number) => number,
  scale: number,
) {
  const p1 = toWorld(comp.x, comp.y, comp.rotation, g.x1, g.y1);
  const p2 = toWorld(comp.x, comp.y, comp.rotation, g.x2, g.y2);
  drawGraphic(ctx, { ...g, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y }, sx, sy, scale);
}

function Btn({
  active,
  onClick,
  children,
  title,
  disabled,
  testId,
}: {
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  title?: string;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      className={`rounded px-2 py-1 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? 'bg-blue-600 text-white font-semibold shadow-sm ring-1 ring-blue-400'
          : 'bg-transparent text-gray-300 hover:bg-white/10 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

/** L'état détaillé du wizard est désormais fourni par PcbLiveStateProvider. */
export type PcbWizardState = {
  projectId: string;
};

export function PcbCanvas({ projectId, wizard }: { projectId?: string; wizard?: PcbWizardState }) {
  // F7 : ouverture manuelle uniquement, et seulement si un plateau existe déjà.
  const { state: liveState } = usePcbLiveState();
  const canOpenKicad = !!projectId && !!liveState.kicadFilePath && liveState.inDb;
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = React.useRef<HTMLDivElement | null>(null);
  const [data, setData] = React.useState<BoardData | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [showGrid, setShowGrid] = React.useState(true);
  const [showPads, setShowPads] = React.useState(true);
  const [showSilk, setShowSilk] = React.useState(true);
  const [showRefs, setShowRefs] = React.useState(true);
  const [showFab, setShowFab] = React.useState(false);
  const [showNets, setShowNets] = React.useState(true);
  const [showCopper, setShowCopper] = React.useState(true);
  const [view3d, setView3d] = React.useState(false);
  const [mode, setMode] = React.useState<'pan' | 'move'>('pan');
  const [toolbarOpen, setToolbarOpen] = React.useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem('pcb-canvas-toolbar') !== 'closed';
  });
  const toggleToolbar = () => {
    setToolbarOpen((v) => {
      const next = !v;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('pcb-canvas-toolbar', next ? 'open' : 'closed');
      }
      return next;
    });
  };
  const [dragComp, setDragComp] = React.useState<{
    ref: string;
    offsetX: number;
    offsetY: number;
    footprint: string;
    libName: string;
    value: string;
    rotation: number;
  } | null>(null);
  const [busyRef, setBusyRef] = React.useState<string | null>(null);
  const [moveError, setMoveError] = React.useState<string | null>(null);
  const [cursorMm, setCursorMm] = React.useState<{ x: number; y: number } | null>(null);
  const [regenerating, setRegenerating] = React.useState(false);
  const dragRef = React.useRef<{ sx: number; sy: number; px: number; py: number } | null>(null);
  const dragPosRef = React.useRef<{ x: number; y: number } | null>(null);
  const dragOriginRef = React.useRef<{ x: number; y: number } | null>(null);
  // Verrou post-placement (proxy client ; le serveur garde la verite via evaluate-move 409).
  const placementLocked = readPlacementLocked(projectId);

  const fetchBoard = React.useCallback(async () => {
    if (!projectId) return;
    try {
      let url = `/api/pcb/board/render?projectId=${encodeURIComponent(projectId)}`;
      const proposal = readProposalParam(projectId);
      if (proposal) url += `&proposal=${encodeURIComponent(proposal)}`;
      const res = await fetch(url, {
        cache: 'no-store',
      });
      const contentType = res.headers.get('content-type') || '';
      const bodyText = await res.text();
      let json: { ok?: boolean; error?: string; [k: string]: unknown } | null = null;
      if (contentType.includes('application/json')) {
        try {
          json = JSON.parse(bodyText);
        } catch {
          const excerpt = bodyText.slice(0, 160).replace(/\s+/g, ' ').trim();
          throw new Error(`HTTP ${res.status} — JSON invalide (${excerpt})`);
        }
      } else if (!res.ok) {
        const excerpt = bodyText.slice(0, 160).replace(/\s+/g, ' ').trim();
        throw new Error(`HTTP ${res.status} — réponse non-JSON (${contentType || 'sans content-type'}): ${excerpt}`);
      } else {
        const excerpt = bodyText.slice(0, 160).replace(/\s+/g, ' ').trim();
        throw new Error(`HTTP ${res.status} — réponse non-JSON inattendue (${contentType || 'sans content-type'}): ${excerpt}`);
      }
      if (!res.ok) throw new Error(json?.error || `Erreur ${res.status}`);
      setData(json as BoardData);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur chargement board');
    }
  }, [projectId]);

  React.useEffect(() => {
    const id = setTimeout(() => {
      void fetchBoard();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchBoard]);
  React.useEffect(() => {
    const handler = () => fetchBoard();
    window.addEventListener('pcb:board-refresh', handler);
    return () => window.removeEventListener('pcb:board-refresh', handler);
  }, [fetchBoard]);

  React.useEffect(() => {
    const onReset = () => {
      void fetchBoard();
    };
    window.addEventListener('pcb:mgf-reset', onReset);
    return () => window.removeEventListener('pcb:mgf-reset', onReset);
  }, [fetchBoard]);

  const getTransform = React.useCallback(() => {
    const wrapper = wrapperRef.current;
    const W = wrapper?.clientWidth || 800;
    const H = wrapper?.clientHeight || 600;
    const board = data?.board;
    const bw = board?.dimensions.width || 100;
    const bh = board?.dimensions.height || 100;
    const ox = board?.origin.x || 0;
    const oy = board?.origin.y || 0;
    const pad = 28;
    const baseScale = Math.min((W - pad * 2) / bw, (H - pad * 2) / bh);
    const scale = baseScale * zoom;
    const tx = pad - ox * scale + (W - pad * 2 - bw * baseScale) / 2 + pan.x;
    const ty = pad - oy * scale + (H - pad * 2 - bh * baseScale) / 2 + pan.y;
    return { W, H, bw, bh, ox, oy, scale, tx, ty };
  }, [data, zoom, pan]);

  const draw = React.useCallback(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const dpr = window.devicePixelRatio || 1;
    const W = wrapper.clientWidth;
    const H = wrapper.clientHeight;
    if (canvas.width !== Math.floor(W * dpr) || canvas.height !== Math.floor(H * dpr)) {
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, W, H);

    const { bw, bh, ox, oy, scale, tx, ty } = getTransform();
    const sx = (x: number) => tx + x * scale;
    const sy = (y: number) => ty + y * scale;
    const comps = data?.components ?? [];

    ctx.fillStyle = 'var(--color-tech-navy, #0a0a0a)';
    ctx.fillRect(sx(ox), sy(oy), bw * scale, bh * scale);

    if (showGrid) {
      const step = scale > 10 ? 1 : scale > 4 ? 5 : 10;
      const major = step * 5;
      const startX = Math.floor(ox / step) * step;
      const startY = Math.floor(oy / step) * step;
      for (let x = startX; x <= ox + bw; x += step) {
        for (let y = startY; y <= oy + bh; y += step) {
          const isMajor = x % major === 0 && y % major === 0;
          ctx.fillStyle = isMajor
            ? 'rgba(var(--color-tech-text-body, 255), 0.2)'
            : 'rgba(var(--color-tech-text-body, 255), 0.07)';
          ctx.beginPath();
          ctx.arc(sx(x), sy(y), isMajor ? 1.1 : 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.strokeStyle = 'var(--color-signal, #e8f842)';
    ctx.lineWidth = Math.max(1.5, 0.18 * scale);
    for (const e of data?.board?.edges ?? []) drawGraphic(ctx, e, sx, sy, scale);
    if ((data?.board?.edges ?? []).length === 0)
      ctx.strokeRect(sx(ox), sy(oy), bw * scale, bh * scale);

    // Cuivre : zones, pistes et vias.
    if (showCopper) {
      // Zones (pleines, sous les pistes)
      for (const zone of data?.board?.zones ?? []) {
        if ((zone.points ?? []).length < 3) continue;
        ctx.beginPath();
        ctx.moveTo(sx(zone.points[0]!.x), sy(zone.points[0]!.y));
        for (let i = 1; i < zone.points.length; i++) {
          ctx.lineTo(sx(zone.points[i]!.x), sy(zone.points[i]!.y));
        }
        ctx.closePath();
        const isBack = zone.layer === 'B.Cu';
        ctx.fillStyle = isBack
          ? 'rgba(var(--color-tech-primary, 27, 55, 75), 0.18)'
          : 'rgba(var(--color-signal, 232, 248, 66), 0.18)';
        ctx.fill();
        ctx.strokeStyle = isBack
          ? 'rgba(var(--color-tech-primary, 27, 55, 75), 0.55)'
          : 'rgba(var(--color-signal, 232, 248, 66), 0.55)';
        ctx.lineWidth = Math.max(0.6, 0.05 * scale);
        ctx.stroke();
      }
      // Pistes
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const track of data?.board?.tracks ?? []) {
        ctx.strokeStyle =
          track.layer === 'F.Cu'
            ? 'var(--color-signal, #e8f842)'
            : track.layer === 'B.Cu'
              ? 'var(--color-tech-primary, #275f4b)'
              : 'var(--color-tech-navy, #0a0a0a)';
        ctx.lineWidth = Math.max(0.8, track.width * scale);
        ctx.beginPath();
        ctx.moveTo(sx(track.start.x), sy(track.start.y));
        ctx.lineTo(sx(track.end.x), sy(track.end.y));
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
      // Vias
      for (const via of data?.board?.vias ?? []) {
        const r = Math.max(1.5, (via.size * scale) / 2);
        ctx.fillStyle = 'var(--color-signal, #e8f842)';
        ctx.beginPath();
        ctx.arc(sx(via.x), sy(via.y), r, 0, Math.PI * 2);
        ctx.fill();
        const drill = via.drill ?? via.size / 2;
        ctx.fillStyle = '#0a0a0a';
        ctx.beginPath();
        ctx.arc(sx(via.x), sy(via.y), Math.max(0.6, (drill * scale) / 2), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Ratsnest : lignes pointillées entre composants connectés par un net.
    if (showNets) {
      const byRef = new Map(comps.map((c) => [c.reference, c]));
      const palette = [
        'var(--color-tech-primary, #275f4b)',
        'var(--color-signal, #e8f842)',
        'var(--color-tech-navy, #0a0a0a)',
        'var(--color-sand, #cdcac6)',
        'var(--color-ink, #0a0a0a)',
        'var(--color-forest, #275f4b)',
        'var(--color-signal, #e8f842)',
        'var(--color-kpi-blue, #e9f2ff)',
      ];
      let colorIdx = 0;
      for (const net of data?.nets ?? []) {
        const refs = [...new Set(net.pins.map((pin) => pin.split('.')[0] ?? pin))];
        const pts = refs.map((r) => byRef.get(r)).filter(Boolean) as BoardComponent[];
        if (pts.length < 2) continue;
        ctx.strokeStyle = palette[colorIdx % palette.length] ?? '#ffffff';
        ctx.lineWidth = Math.max(0.8, 0.08 * scale);
        ctx.setLineDash([Math.max(3, 3 * scale), Math.max(2, 2 * scale)]);
        ctx.beginPath();
        ctx.moveTo(sx(pts[0]!.x), sy(pts[0]!.y));
        for (let i = 1; i < pts.length; i++) ctx.lineTo(sx(pts[i]!.x), sy(pts[i]!.y));
        ctx.stroke();
        ctx.setLineDash([]);
        // Nom du net au centre du premier segment
        if (scale > 3) {
          const mx = (pts[0]!.x + pts[1]!.x) / 2;
          const my = (pts[0]!.y + pts[1]!.y) / 2;
          ctx.font = `${Math.max(8, 0.9 * scale)}px ui-monospace, monospace`;
          ctx.fillStyle = palette[colorIdx % palette.length] ?? '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(net.name, sx(mx), sy(my));
        }
        colorIdx++;
      }
      ctx.setLineDash([]);
    }

    for (const comp of comps) {
      for (const g of comp.graphics ?? []) {
        const isSilk = g.layer.includes('SilkS');
        const isFab = g.layer.includes('Fab');
        const isCrt = g.layer.includes('CrtYd');
        if (isSilk && !showSilk) continue;
        if (isFab && !showFab) continue;
        if (!isSilk && !isFab && !isCrt) continue;
        ctx.strokeStyle = isSilk ? '#ffffff' : isFab ? '#8b8b8b' : '#d46ba0';
        drawGraphicLocal(ctx, comp, g, sx, sy, scale);
      }
      if (showPads) {
        for (const p of comp.pads ?? []) {
          const w = toWorld(comp.x, comp.y, comp.rotation, p.x, p.y, p.rotation);
          const pw = Math.max(1, p.w * scale);
          const ph = Math.max(1, p.h * scale);
          ctx.save();
          ctx.translate(sx(w.x), sy(w.y));
          ctx.rotate(((comp.rotation + p.rotation) * Math.PI) / 180);
          ctx.fillStyle = p.type === 'thru_hole' ? '#d4a520' : '#c97a30';
          ctx.strokeStyle =
            p.type === 'thru_hole' ? 'rgba(255,235,150,0.55)' : 'rgba(255,180,100,0.45)';
          ctx.lineWidth = Math.max(0.6, 0.06 * scale);
          if (p.shape.includes('circle') || (p.shape === 'oval' && Math.abs(p.w - p.h) < 0.01)) {
            ctx.beginPath();
            ctx.ellipse(0, 0, pw / 2, ph / 2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (p.shape.includes('oval') || p.shape.includes('roundrect')) {
            roundRect(ctx, -pw / 2, -ph / 2, pw, ph, Math.min(pw, ph) * 0.25);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
            ctx.strokeRect(-pw / 2, -ph / 2, pw, ph);
          }
          if (p.drill) {
            ctx.fillStyle = '#0a0a0a';
            ctx.beginPath();
            ctx.arc(0, 0, Math.max(0.6, (p.drill * scale) / 2), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
      if (showRefs && comp.reference) {
        ctx.font = `600 ${Math.max(9, 1.25 * scale)}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const text = comp.reference;
        const m = ctx.measureText(text);
        const px = sx(comp.x),
          py = sy(comp.y);
        const bw2 = m.width + 6,
          bh2 = Math.max(10, 1.25 * scale + 4);
        // Couleur litterale : les var() CSS ne sont pas resolues par canvas.
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(px - bw2 / 2, py - bh2 / 2, bw2, bh2);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(text, px, py);
      }
      // E3.3 : statut du composant (vert=validated, rouge=rejected, jaune=proposed/absent).
      const statusColor =
        comp.status === 'validated'
          ? '#22c55e'
          : comp.status === 'rejected'
            ? '#ef4444'
            : '#eab308';
      ctx.save();
      ctx.strokeStyle = statusColor;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx(comp.x), sy(comp.y), Math.max(6, 1.8 * scale), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = statusColor;
      ctx.beginPath();
      ctx.arc(sx(comp.x) + 8, sy(comp.y) - 8, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // E4.1 : indicateur de stock (vert>0, rouge=0/null, gris=non transmis).
      if (comp.stock !== undefined) {
        const stockColor =
          comp.stock !== null && comp.stock > 0
            ? '#22c55e'
            : comp.stock === null || comp.stock === 0
              ? '#ef4444'
              : '#9ca3af';
        ctx.save();
        ctx.fillStyle = stockColor;
        ctx.fillRect(sx(comp.x) + 12, sy(comp.y) - 10, 4, 4);
        ctx.restore();
      }
      if (dragComp?.ref === comp.reference || busyRef === comp.reference) {
        ctx.strokeStyle =
          dragComp?.ref === comp.reference
            ? 'var(--color-tech-primary, #275f4b)'
            : 'var(--color-signal, #e8f842)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx(comp.x), sy(comp.y), Math.max(10, 3 * scale), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }, [
    data,
    getTransform,
    showGrid,
    showPads,
    showSilk,
    showRefs,
    showFab,
    showNets,
    showCopper,
    dragComp,
    busyRef,
  ]);

  React.useEffect(() => {
    draw();
  }, [draw]);
  React.useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const ro = new ResizeObserver(() => draw());
    ro.observe(wrapper);
    return () => ro.disconnect();
  }, [draw]);

  const screenToMm = React.useCallback(
    (clientX: number, clientY: number) => {
      const rect = wrapperRef.current?.getBoundingClientRect();
      if (!rect) return null;
      const { scale, tx, ty } = getTransform();
      return { x: (clientX - rect.left - tx) / scale, y: (clientY - rect.top - ty) / scale };
    },
    [getTransform],
  );

  const findCompAt = React.useCallback(
    (mmX: number, mmY: number) => {
      const comps = data?.components ?? [];
      let best: BoardComponent | null = null;
      let bestD = Infinity;
      for (const c of comps) {
        const d = Math.hypot(c.x - mmX, c.y - mmY);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      return bestD <= 8 ? best : null;
    },
    [data],
  );

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setZoom((z) => Math.min(20, Math.max(0.2, z * (e.deltaY < 0 ? 1.1 : 1 / 1.1))));
  };
  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const mm = screenToMm(e.clientX, e.clientY);
    if (mode === 'move' && mm && !placementLocked) {
      const comp = findCompAt(mm.x, mm.y);
      if (comp) {
        dragOriginRef.current = { x: comp.x, y: comp.y };
        setMoveError(null);
        setDragComp({
          ref: comp.reference,
          offsetX: comp.x - mm.x,
          offsetY: comp.y - mm.y,
          footprint: comp.footprint,
          libName: comp.libName ?? '',
          value: comp.value,
          rotation: comp.rotation,
        });
        dragPosRef.current = { x: comp.x, y: comp.y };
        return;
      }
    }
    dragRef.current = { sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
  };
  const onMouseMove = (e: React.MouseEvent) => {
    const mm = screenToMm(e.clientX, e.clientY);
    if (mm) setCursorMm(mm);
    if (dragComp && mm) {
      const nextPos = computeDraggedPosition({ x: mm.x, y: mm.y }, { x: dragComp.offsetX, y: dragComp.offsetY });
      dragPosRef.current = nextPos;
      setData((prev) =>
        prev
          ? {
              ...prev,
              components: prev.components.map((c) =>
                c.reference === dragComp.ref
                  ? { ...c, x: nextPos.x, y: nextPos.y }
                  : c,
              ),
            }
          : prev,
      );
      return;
    }
    const d = dragRef.current;
    if (d) setPan({ x: d.px + (e.clientX - d.sx), y: d.py + (e.clientY - d.sy) });
  };
  const finishDragComp = React.useCallback(
    async (
      ref: string,
      xMm: number,
      yMm: number,
      footprint: string,
      value: string,
      rotation: number,
      fallbackLibName: string,
      mode: 'manual' | 'auto-adjust' = 'manual',
    ) => {
      if (!projectId) return;
      const [libFromFootprint, footprintName] = footprint.includes(':')
        ? footprint.split(':', 2)
        : ['', footprint];
      const libName = libFromFootprint || fallbackLibName;
      setBusyRef(ref);
      const origin = dragOriginRef.current;
      try {
        // Phase C : jugement MGF avant toute ecriture du plateau.
        const evalRes = await fetch('/api/pcb/flux/evaluate-move', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId,
            componentRef: ref,
            newPosition: { x: xMm, y: yMm },
            mode,
          }),
        });
        const evaluation = await evalRes.json().catch(() => ({}));
        if (evalRes.status === 409) {
          throw new Error(
            evaluation.error || 'Déplacement bloqué (placement verrouillé ou plateau modifié)',
          );
        }
        if (!evalRes.ok) throw new Error(evaluation.error || `Évaluation impossible (${evalRes.status})`);

        if (shouldRollbackOnDecision(evaluation.decision)) {
          await fetchBoard(); // rollback visuel a la position precedente
          window.dispatchEvent(
            new CustomEvent('pcb:move-report', {
              detail: buildMoveReportDetail({
                ref,
                from: origin,
                to: { x: xMm, y: yMm },
                score: evaluation.score ?? null,
                criteria: evaluation.criteria ?? [],
                decision: evaluation.decision,
                suggestion: evaluation.suggestion,
                ai: evaluation.ai ?? null,
                mode: resolveMoveMode(mode),
              }),
            }),
          );
          return;
        }

        const res = await fetch('/api/pcb/place/batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId,
            dryRun: false,
            force: true,
            components: [{ libName, footprintName, reference: ref, value, xMm, yMm, rotation }],
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Erreur ' + res.status);
        await fetchBoard();
        window.dispatchEvent(
          new CustomEvent('pcb:move-report', {
            detail: buildMoveReportDetail({
              ref,
              from: origin,
              to: { x: xMm, y: yMm },
              score: evaluation.score ?? null,
              criteria: evaluation.criteria ?? [],
              decision: 'validated',
              ai: evaluation.ai ?? null,
              mode: resolveMoveMode(mode),
            }),
          }),
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erreur déplacement';
        // fetchBoard() remet `error` à null : le refus de déplacement est un
        // message distinct (ne pas afficher « Board non chargé »).
        await fetchBoard();
        setMoveError(message);
      } finally {
        setBusyRef(null);
      }
    },
    [projectId, fetchBoard],
  );

  // Application d'une suggestion de deplacement emise par le rapport (volet gauche).
  React.useEffect(() => {
    const handler = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          componentRef: string;
          suggestion: { x: number; y: number };
        }>
      ).detail;
      if (!detail?.componentRef || !detail.suggestion) return;
      const comp = (data?.components ?? []).find(
        (c) => c.reference.toUpperCase() === detail.componentRef.toUpperCase(),
      );
      if (!comp) return;
      void finishDragComp(
        comp.reference,
        detail.suggestion.x,
        detail.suggestion.y,
        comp.footprint,
        comp.value,
        comp.rotation,
        comp.libName ?? '',
      );
    };
    window.addEventListener('pcb:apply-move-suggestion', handler);

    // C-bis : application / rejet d'un ajustement automatique (flag ON cote serveur).
    const onApplyAuto = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          componentRef: string;
          to: { x: number; y: number };
        }>
      ).detail;
      if (!detail?.componentRef || !detail.to) return;
      const comp = (data?.components ?? []).find(
        (c) => c.reference.toUpperCase() === detail.componentRef.toUpperCase(),
      );
      if (!comp) return;
      void finishDragComp(
        comp.reference,
        detail.to.x,
        detail.to.y,
        comp.footprint,
        comp.value,
        comp.rotation,
        comp.libName ?? '',
        'auto-adjust',
      );
    };
    const onRejectAuto = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          componentRef: string;
          from: { x: number; y: number };
          runId?: string;
        }>
      ).detail;
      if (!detail?.componentRef || !detail.from) return;
      const comp = (data?.components ?? []).find(
        (c) => c.reference.toUpperCase() === detail.componentRef.toUpperCase(),
      );
      if (!comp) return;
      void (async () => {
        // Rollback via le meme chemin (jugement auto-adjust puis batch).
        await finishDragComp(
          comp.reference,
          detail.from.x,
          detail.from.y,
          comp.footprint,
          comp.value,
          comp.rotation,
          comp.libName ?? '',
          'auto-adjust',
        );
        if (detail.runId) {
          await fetch('/api/pcb/flux/audit-move', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              projectId,
              runId: detail.runId,
              entry: {
                componentRef: detail.componentRef,
                from: detail.from,
                to: detail.from,
                mode: 'auto-adjust',
                appliedBy: 'user-reject',
              },
            }),
          }).catch(() => {});
        }
      })();
    };
    window.addEventListener('pcb:apply-auto-adjust', onApplyAuto);
    window.addEventListener('pcb:reject-auto-adjust', onRejectAuto);

    return () => {
      window.removeEventListener('pcb:apply-move-suggestion', handler);
      window.removeEventListener('pcb:apply-auto-adjust', onApplyAuto);
      window.removeEventListener('pcb:reject-auto-adjust', onRejectAuto);
    };
  }, [data, finishDragComp, projectId]);

  const onMouseUp = () => {
    if (dragComp) {
      const pos = dragPosRef.current;
      const d = dragComp;
      setDragComp(null);
      dragPosRef.current = null;
      if (pos)
        void finishDragComp(d.ref, pos.x, pos.y, d.footprint, d.value, d.rotation, d.libName);
      return;
    }
    dragRef.current = null;
  };
  const onMouseLeave = () => {
    if (dragComp) {
      const pos = dragPosRef.current;
      const d = dragComp;
      setDragComp(null);
      dragPosRef.current = null;
      if (pos)
        void finishDragComp(d.ref, pos.x, pos.y, d.footprint, d.value, d.rotation, d.libName);
    }
    dragRef.current = null;
    setCursorMm(null);
  };
  const fit = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const openInKicad = async () => {
    if (!projectId) return;
    await fetch('/api/pcb/projects/' + projectId + '/board', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'launch', source: 'manual' }),
    }).catch(() => {});
  };

  return (
    <div className="flex h-full w-full flex-col">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          data-testid="pcb-toolbar-toggle"
          onClick={toggleToolbar}
          title={toolbarOpen ? 'Réduire la barre de contrôle' : 'Afficher la barre de contrôle'}
          className="rounded border border-gray-700 bg-[#1a1d21] px-2 py-1 text-gray-200"
          aria-expanded={toolbarOpen}
        >
          {toolbarOpen ? '▾' : '▸'} Contrôles
        </button>
        {toolbarOpen && (
        <div className="flex flex-wrap items-center gap-1 rounded border border-gray-700 bg-[#1a1d21] p-1 text-gray-200">
          <Btn onClick={() => setZoom((z) => Math.min(20, z * 1.2))} title="Zoom +">
            +
          </Btn>
          <Btn onClick={() => setZoom((z) => Math.max(0.2, z / 1.2))} title="Zoom -">
            −
          </Btn>
          <Btn onClick={() => setZoom(1)} title="Zoom 100%">
            100%
          </Btn>
          <Btn onClick={fit} title="Ajuster">
            Fit
          </Btn>
          <Btn onClick={fit} title="Recentrer">
            Reset vue
          </Btn>
          <Btn active={mode === 'pan'} onClick={() => setMode('pan')} title="Panoramique" testId="pcb-btn-pan">
            Pan
          </Btn>
          <Btn
            active={mode === 'move' && !placementLocked}
            disabled={placementLocked}
            onClick={() => {
              if (!placementLocked) setMode('move');
            }}
            title={
              placementLocked
                ? 'Placement verrouillé - déplacement manuel désactivé'
                : 'Déplacer un composant'
            }
          >
            Déplacer
          </Btn>
          <Btn active={showGrid} onClick={() => setShowGrid((v) => !v)} title="Grille">
            Grille
          </Btn>
          <Btn active={showPads} onClick={() => setShowPads((v) => !v)} title="Pads">
            Pads
          </Btn>
          <Btn active={showSilk} onClick={() => setShowSilk((v) => !v)} title="Sérigraphie">
            Soie
          </Btn>
          <Btn active={showRefs} onClick={() => setShowRefs((v) => !v)} title="Références">
            Refs
          </Btn>
          <Btn active={showFab} onClick={() => setShowFab((v) => !v)} title="Fab">
            Fab
          </Btn>
          <Btn active={showNets} onClick={() => setShowNets((v) => !v)} title="Ratsnest (nets)" testId="pcb-btn-nets">
            Nets
          </Btn>
          <Btn active={showCopper} onClick={() => setShowCopper((v) => !v)} title="Pistes et zones">
            Cuivre
          </Btn>
          <Btn onClick={fetchBoard} title="Rafraîchir">
            Rafraîchir
          </Btn>
          <Btn active={view3d} onClick={() => setView3d((v) => !v)} title="Vue 3D du PCB" testId="pcb-btn-3d">
            Vue 3D
          </Btn>
          <Btn
            onClick={openInKicad}
            disabled={!canOpenKicad}
            title={
              canOpenKicad
                ? 'Ouvrir dans KiCad (inspection manuelle, après le traitement)'
                : 'Aucun plateau KiCad disponible'
            }
          >
            KiCad
          </Btn>
        </div>
        )}
        <span className="text-gray-500">
          {data ? `${data.components.length} composants` : 'Chargement…'} · {Math.round(zoom * 100)}
          %
        </span>
      </div>
      {(busyRef || error || moveError) && (
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          {busyRef && <span className="text-blue-500">Déplacement {busyRef}…</span>}
          {error && <span className="text-red-500">{error}</span>}
          {moveError && <span className="text-amber-600">{moveError}</span>}
        </div>
      )}
      {Boolean(error || (data && data.components.length === 0)) && (
        <div
          className="mb-2 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
          data-testid="pcb-board-diagnostic"
        >
          <div className="font-semibold">{error ? 'Board non chargé' : 'Board vide'}</div>
          <div>
            {error
              ? error.includes('Projet sans fichier KiCad')
                ? "Aucun board chargé : le projet n'a pas de fichier KiCad associé."
                : error.includes('Fichier KiCad introuvable')
                  ? 'Board introuvable sur le disque : le chemin KiCad pointe vers un fichier absent.'
                  : `Erreur de chargement du board : ${error}`
              : 'Le board est chargé mais ne contient aucun composant affichable. Validez des composantes (bouton Valider) pour les voir apparaître ici.'}
          </div>
          {error &&
            (error.includes('Projet sans fichier KiCad') || error.includes('Fichier KiCad introuvable')) && (
            <button
              type="button"
              disabled={regenerating}
              onClick={async () => {
                if (!projectId) return;
                setRegenerating(true);
                try {
                  const res = await fetch('/api/pcb/design', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ projectId }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
                  window.dispatchEvent(new Event('pcb:board-refresh'));
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Erreur régénération board');
                } finally {
                  setRegenerating(false);
                }
              }}
              className="mt-2 rounded-full bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {regenerating ? 'Régénération…' : 'Régénérer le board depuis DESIGN1'}
            </button>
          )}
        </div>
      )}
      {view3d ? (
        projectId ? (
          <Pcb3DViewer projectId={projectId} />
        ) : (
          <div className="flex-1 text-sm text-gray-400">Projet requis pour la vue 3D.</div>
        )
      ) : (
        <div
          ref={wrapperRef}
          className="relative min-h-[300px] w-full flex-1 overflow-hidden rounded border border-gray-700 bg-[#111315]"
          onWheel={onWheel}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseLeave}
        >
          <canvas
            ref={canvasRef}
            style={{ backgroundColor: '#0a0a0a' }}
            className={`absolute inset-0 block h-full w-full ${mode === 'move' ? (dragComp ? 'cursor-grabbing' : 'cursor-crosshair') : 'cursor-grab active:cursor-grabbing'}`}
          />
        </div>
      )}
      <div className="mt-1 flex items-center justify-between gap-3 text-xs text-gray-500">
        <span className="shrink-0">
          {cursorMm
            ? `Curseur : X ${cursorMm.x.toFixed(2)} mm · Y ${cursorMm.y.toFixed(2)} mm`
            : 'Curseur hors plateau'}
        </span>
      </div>
      {wizard && (
        <div className="mt-2">
          <PcbWizard {...wizard} />
        </div>
      )}
    </div>
  );
}
