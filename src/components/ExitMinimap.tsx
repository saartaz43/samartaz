import { ChevronDown, ChevronUp, Compass, DoorOpen } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MinimapSnapshot } from '../game/types';

interface ExitMinimapProps {
  minimap: MinimapSnapshot;
}

export function ExitMinimap({ minimap }: ExitMinimapProps) {
  const [collapsed, setCollapsed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (collapsed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 148;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Clear dark radar slate
    ctx.fillStyle = '#090b08';
    ctx.fillRect(0, 0, size, size);

    const pad = 6;
    const inner = size - pad * 2;
    const cellW = inner / minimap.width;
    const cellH = inner / minimap.height;
    const explored = new Set(minimap.exploredIndices);

    // Draw cells (walls vs explored open paths)
    for (let z = 0; z < minimap.height; z++) {
      const row = minimap.grid[z];
      if (!row) continue;
      for (let x = 0; x < minimap.width; x++) {
        const idx = z * minimap.width + x;
        const isWall = row[x] === 1;
        const isExplored = explored.has(idx);

        if (isExplored) {
          ctx.fillStyle = isWall ? '#473e28' : '#232b20';
        } else {
          ctx.fillStyle = isWall ? '#13120c' : '#10120e';
        }
        ctx.fillRect(
          pad + x * cellW,
          pad + z * cellH,
          Math.ceil(cellW),
          Math.ceil(cellH)
        );
      }
    }

    // Draw shortest corridor path to Exit Door
    if (minimap.pathToExit.length >= 2) {
      ctx.save();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = Math.max(1.8, cellW * 0.36);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      minimap.pathToExit.forEach((pt, i) => {
        const px = pad + (pt.gx + 0.5) * cellW;
        const pz = pad + (pt.gz + 0.5) * cellH;
        if (i === 0) ctx.moveTo(px, pz);
        else ctx.lineTo(px, pz);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Draw Exit Door marker
    const ex = pad + (minimap.exitGx + 0.5) * cellW;
    const ez = pad + (minimap.exitGz + 0.5) * cellH;
    ctx.fillStyle = 'rgba(34, 197, 94, 0.32)';
    ctx.beginPath();
    ctx.arc(ex, ez, Math.max(5.5, cellW * 0.9), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#dcfce7';
    ctx.lineWidth = 1.4;
    const doorHalf = Math.max(3, cellW * 0.45);
    ctx.fillRect(ex - doorHalf, ez - doorHalf, doorHalf * 2, doorHalf * 2);
    ctx.strokeRect(ex - doorHalf, ez - doorHalf, doorHalf * 2, doorHalf * 2);

    // Draw teammates (in multiplayer)
    for (const pl of minimap.players) {
      if (pl.isLocal || pl.status === 'eliminated') continue;
      const mx = pad + (pl.gx + 0.5) * cellW;
      const mz = pad + (pl.gz + 0.5) * cellH;
      if (pl.status === 'downed') {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(mx, mz, Math.max(4.5, cellW * 0.68), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#f87171';
        ctx.beginPath();
        ctx.arc(mx, mz, Math.max(2.3, cellW * 0.32), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(mx, mz, Math.max(2.6, cellW * 0.36), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw Local Player directional arrow
    const px = pad + (minimap.playerGx + 0.5) * cellW;
    const pz = pad + (minimap.playerGz + 0.5) * cellH;
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-minimap.playerYaw);
    const arrowR = Math.max(4.5, cellW * 0.65);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#14120b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -arrowR);
    ctx.lineTo(arrowR * 0.72, arrowR * 0.72);
    ctx.lineTo(0, arrowR * 0.32);
    ctx.lineTo(-arrowR * 0.72, arrowR * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [minimap, collapsed]);

  return (
    <div
      dir="rtl"
      className="pointer-events-auto bg-[#0c130d]/95 border border-[#22c55e]/55 rounded-md shadow-[0_10px_28px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col items-stretch min-w-[168px]"
    >
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#101c13] border-b border-[#22c55e]/30 text-[11px] font-bold text-[#86efac] hover:bg-[#152619] transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-1.5">
          <DoorOpen className="w-3.5 h-3.5 text-[#22c55e]" />
          <span>خريطة المخرج</span>
        </span>
        <span className="flex items-center gap-1 font-mono-tabular text-[#bbf7d0]" dir="ltr">
          {minimap.distanceMeters}m
          {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </span>
      </button>

      {!collapsed && (
        <div className="p-2 flex flex-col items-center gap-1.5">
          <canvas
            ref={canvasRef}
            className="w-[148px] h-[148px] rounded border border-[#22c55e]/25 block"
          />
          <div className="w-full flex items-center justify-between gap-2 px-0.5 text-[11px] text-[#d1fae5]">
            <span className="flex items-center gap-1 font-semibold truncate">
              <Compass className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
              <span className="truncate">{minimap.directionHintAr}</span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
