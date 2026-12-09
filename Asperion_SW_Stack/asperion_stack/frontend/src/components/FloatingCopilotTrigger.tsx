import React, { useEffect, useRef, useState } from 'react';

interface FloatingCopilotTriggerProps {
  onOpen: () => void;
}

const STORAGE_KEY = 'asperion_copilot_pos_v2';

export const FloatingCopilotTrigger: React.FC<FloatingCopilotTriggerProps> = ({ onOpen }) => {
  const [expanded, setExpanded] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return {
            x: Math.min(Math.max(12, parsed.x), Math.max(12, w - 68)),
            y: Math.min(Math.max(12, parsed.y), Math.max(12, h - 68)),
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return {
      x: Math.max(12, w - 72),
      y: Math.max(12, h - 72),
    };
  });

  const dragRef = useRef<{
    dragging: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    latestX: number;
    latestY: number;
  }>({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    latestX: 0,
    latestY: 0,
  });

  useEffect(() => {
    const handleResize = () => {
      setPos((prev) => ({
        x: Math.min(Math.max(12, prev.x), Math.max(12, window.innerWidth - 68)),
        y: Math.min(Math.max(12, prev.y), Math.max(12, window.innerHeight - 68)),
      }));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.dragging) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        dragRef.current.moved = true;
      }
      const widthEstimate = expanded ? 252 : 60;
      const maxX = Math.max(12, window.innerWidth - widthEstimate);
      const maxY = Math.max(12, window.innerHeight - 60);
      const nextX = Math.min(Math.max(12, dragRef.current.origX + dx), maxX);
      const nextY = Math.min(Math.max(12, dragRef.current.origY + dy), maxY);
      dragRef.current.latestX = nextX;
      dragRef.current.latestY = nextY;
      setPos({ x: nextX, y: nextY });
    };

    const onUp = () => {
      if (!dragRef.current.dragging) return;
      const wasMoved = dragRef.current.moved;
      dragRef.current.dragging = false;
      if (wasMoved) {
        try {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ x: dragRef.current.latestX, y: dragRef.current.latestY }),
          );
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [expanded]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-no-drag="true"]')) return;
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      latestX: pos.x,
      latestY: pos.y,
    };
  };

  const handleCollapsedClick = () => {
    if (dragRef.current.moved) return;
    setExpanded(true);
  };

  const renderX =
    typeof window !== 'undefined' && expanded
      ? Math.min(pos.x, Math.max(12, window.innerWidth - 252))
      : pos.x;

  return (
    <div
      style={{ left: `${renderX}px`, top: `${pos.y}px` }}
      onPointerDown={handlePointerDown}
      className="fixed z-50 select-none touch-none cursor-grab active:cursor-grabbing"
      title={expanded ? 'Drag to move' : 'Click to expand AI Copilot or drag to move'}
    >
      {!expanded ? (
        <button
          type="button"
          onClick={handleCollapsedClick}
          aria-label="Expand Asperion Swarm Copilot"
          className="relative w-12 h-12 rounded-full bg-gradient-to-br from-purple-700 via-indigo-700 to-purple-800 hover:from-purple-600 hover:to-indigo-600 text-white shadow-xl border-2 border-purple-300/40 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
        >
          <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-slate-900 animate-pulse" />
          <i className="fa-solid fa-robot text-lg text-purple-100" />
        </button>
      ) : (
        <div className="flex items-center gap-1.5 px-3 py-2 bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 text-white font-bold rounded-full shadow-2xl border-2 border-purple-300/40 whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <button
            type="button"
            data-no-drag="true"
            onClick={onOpen}
            className="flex items-center gap-2 text-xs tracking-wide hover:text-purple-100 transition-colors cursor-pointer"
          >
            <i className="fa-solid fa-robot text-sm text-purple-200" />
            <span>Asperion Swarm Copilot</span>
            <span className="px-1.5 py-0.5 rounded text-[9px] bg-purple-950/60 font-mono text-purple-200 border border-purple-400/30">
              AI
            </span>
          </button>
          <button
            type="button"
            data-no-drag="true"
            onClick={() => setExpanded(false)}
            aria-label="Collapse AI Copilot"
            className="ml-1 w-5 h-5 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-[10px] cursor-pointer"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
      )}
    </div>
  );
};
