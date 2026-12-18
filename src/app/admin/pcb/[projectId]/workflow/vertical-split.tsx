'use client';

import { useRef, useState, type ReactNode } from 'react';

/**
 * Split vertical redimensionnable par glisser-déposer du séparateur central.
 * `top` et `bottom` sont rendus par le parent (serveur ou client).
 */
export function VerticalSplit({ top, bottom }: { top: ReactNode; bottom: ReactNode }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);
  const [ratio, setRatio] = useState(0.5);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.height <= 0) return;
    const next = (e.clientY - rect.top) / rect.height;
    setRatio(Math.min(0.85, Math.max(0.15, next)));
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div ref={containerRef} className="flex min-h-0 flex-1 flex-col">
      <div
        className="flex min-h-0 items-stretch overflow-hidden rounded border border-gray-700 bg-[#111315]"
        style={{ flexGrow: ratio, flexBasis: 0 }}
      >
        {top}
      </div>
      <div
        role="separator"
        aria-orientation="horizontal"
        data-testid="workflow-left-splitter"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        className="my-1 h-2 shrink-0 cursor-row-resize rounded bg-border hover:bg-primary/40"
        title="Glisser pour redimensionner"
      />
      <div
        className="flex min-h-0 items-stretch overflow-auto rounded border border-dashed bg-muted/20 p-3 text-xs text-muted-foreground"
        style={{ flexGrow: 1 - ratio, flexBasis: 0 }}
      >
        {bottom}
      </div>
    </div>
  );
}

export default VerticalSplit;
