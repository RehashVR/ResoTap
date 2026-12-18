import { AlertTriangle, Check, HelpCircle, RotateCcw } from 'lucide-react';
import type { GridCell, GridSize } from '../types/inspection';

interface SurfaceGridProps {
  imageUrl: string | null;
  gridSize: GridSize;
  cells: GridCell[];
  selectedIndex: number;
  onSelectCell: (index: number) => void;
  interactive?: boolean;
  materialName: string;
}

export function SurfaceGrid({
  imageUrl,
  gridSize,
  cells,
  selectedIndex,
  onSelectCell,
  interactive = true,
  materialName,
}: SurfaceGridProps) {
  const gridColsClass =
    gridSize === 2
      ? 'grid-cols-2'
      : gridSize === 3
        ? 'grid-cols-3'
        : gridSize === 4
          ? 'grid-cols-4'
          : 'grid-cols-5';

  return (
    <div className="flex flex-col gap-3">
      {/* Heatmap container */}
      <div className="relative aspect-square w-full max-w-[560px] mx-auto rounded-xl overflow-hidden border border-slate-700 bg-[#0B0F17]">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={`${materialName} surface inspection grid`}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover select-none"
          />
        ) : (
          <div
            className="absolute inset-0 w-full h-full bg-[#111827]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, rgba(148,163,184,0.16) 1px, transparent 0)',
              backgroundSize: '20px 20px',
            }}
          />
        )}

        {/* Scrim for guaranteed legibility over bright tiles or dark carbon weave */}
        <div className="absolute inset-0 bg-slate-950/20 pointer-events-none" />

        {/* Interactive Overlay Matrix */}
        <div className={`relative z-10 grid ${gridColsClass} w-full h-full`}>
          {cells.map((cell) => {
            const isSelected = interactive && cell.index === selectedIndex;

            let bgOverlay = 'bg-slate-950/20 hover:bg-slate-900/35';
            let borderStyle = 'border-slate-400/30';
            let statusText = 'Pending';
            let statusBadgeColor = 'text-slate-300';

            if (cell.status === 'nominal') {
              bgOverlay = 'bg-emerald-500/25 hover:bg-emerald-500/35';
              borderStyle = 'border-emerald-400/60';
              statusText = 'Nominal';
              statusBadgeColor = 'text-emerald-200';
            } else if (cell.status === 'mild') {
              bgOverlay = 'bg-amber-500/35 hover:bg-amber-500/45';
              borderStyle = 'border-amber-400/80';
              statusText = 'Mild Shift';
              statusBadgeColor = 'text-amber-100';
            } else if (cell.status === 'critical') {
              bgOverlay = 'bg-rose-500/45 hover:bg-rose-500/55';
              borderStyle = 'border-rose-400/90';
              statusText = 'Dull Shift';
              statusBadgeColor = 'text-rose-100';
            } else if (cell.status === 'retest') {
              bgOverlay = 'bg-slate-800/65 hover:bg-slate-800/75';
              borderStyle = 'border-amber-300/70';
              statusText = 'Re-tap';
              statusBadgeColor = 'text-amber-200';
            }

            return (
              <button
                key={cell.label}
                type="button"
                disabled={!interactive}
                onClick={() => onSelectCell(cell.index)}
                aria-label={`Cell ${cell.label}: ${statusText}${
                  cell.reading ? `, anomaly score ${cell.anomalyScore}` : ''
                }`}
                className={`relative border ${borderStyle} ${bgOverlay} transition-colors flex flex-col justify-between p-1.5 sm:p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  interactive ? 'cursor-pointer' : 'cursor-default'
                } ${
                  isSelected
                    ? 'ring-2 ring-inset ring-cyan-400 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.65)]'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between w-full gap-1">
                  <span className="font-mono text-[11px] sm:text-xs font-semibold px-1.5 py-0.5 rounded bg-slate-950/80 text-slate-100 tabular-nums">
                    {cell.label}
                  </span>
                  {cell.status === 'nominal' && (
                    <Check className="w-3.5 h-3.5 text-emerald-200 drop-shadow" />
                  )}
                  {cell.status === 'mild' && (
                    <HelpCircle className="w-3.5 h-3.5 text-amber-200 drop-shadow" />
                  )}
                  {cell.status === 'critical' && (
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-100 drop-shadow" />
                  )}
                  {cell.status === 'retest' && (
                    <RotateCcw className="w-3.5 h-3.5 text-amber-200 drop-shadow" />
                  )}
                </div>

                {cell.reading && cell.status !== 'retest' ? (
                  <div className="bg-slate-950/80 rounded px-1.5 py-0.5 self-start">
                    <div className={`text-[10px] font-medium leading-tight ${statusBadgeColor}`}>
                      {statusText}
                    </div>
                    <div className="font-mono text-[10px] text-slate-200 tabular-nums">
                      {cell.anomalyScore}/100
                    </div>
                  </div>
                ) : cell.status === 'retest' ? (
                  <div className="bg-slate-950/85 rounded px-1.5 py-0.5 self-start text-[10px] font-medium text-amber-200">
                    Re-record
                  </div>
                ) : isSelected ? (
                  <div className="bg-cyan-500/90 text-slate-950 rounded px-1.5 py-0.5 self-start text-[10px] font-semibold">
                    Target
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Explicit non-hue-only Legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-emerald-500/60 border border-emerald-400" />
          Nominal (&lt;24)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-amber-500/65 border border-amber-400" />
          Mild Shift (24–53)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-rose-500/75 border border-rose-400" />
          Dull Shift / Void (54+)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-slate-700 border border-amber-300/70" />
          Flagged Re-tap
        </span>
      </div>
    </div>
  );
}
