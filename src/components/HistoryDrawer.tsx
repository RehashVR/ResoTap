import { Trash2, X } from 'lucide-react';
import { getMaterialPreset } from '../data/presets';
import type { SavedInspection } from '../types/inspection';

interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  inspections: SavedInspection[];
  onLoadInspection: (inspection: SavedInspection) => void;
  onDeleteInspection: (id: string) => void;
}

export function HistoryDrawer({
  open,
  onClose,
  inspections,
  onLoadInspection,
  onDeleteInspection,
}: HistoryDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Saved Inspection History"
    >
      <div className="w-full max-w-md bg-[#0F141F] border-l border-slate-800 h-full flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Saved Inspections
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Stored locally in browser storage
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/80">
          {inspections.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-300 font-medium">
                No saved inspections yet
              </p>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Complete a grid scan or generate an inspection report to save records for later review and PDF export.
              </p>
            </div>
          ) : (
            inspections.map((item) => {
              const preset = getMaterialPreset(item.materialId);
              const criticalCount = item.cells.filter((c) => c.status === 'critical').length;
              const mildCount = item.cells.filter((c) => c.status === 'mild').length;
              const dateLabel = new Date(item.createdAt).toLocaleString([], {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={item.id}
                  className="p-4 flex items-start gap-3 hover:bg-slate-900/50 transition-colors"
                >
                  {item.imageDataUrl ? (
                    <img
                      src={item.imageDataUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-lg object-cover border border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-slate-800 border border-slate-700 shrink-0 flex items-center justify-center font-mono text-xs text-slate-400">
                      {item.gridSize}×{item.gridSize}
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadInspection(item);
                        onClose();
                      }}
                      className="text-left w-full group cursor-pointer"
                    >
                      <div className="text-sm font-medium text-slate-100 group-hover:text-cyan-400 truncate transition-colors">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">
                        {preset.name} · {item.gridSize}×{item.gridSize} · {dateLabel}
                      </div>
                      <div className="text-xs font-mono tabular-nums mt-1 text-slate-300">
                        {criticalCount > 0 ? (
                          <span className="text-rose-400">{criticalCount} dull shift</span>
                        ) : (
                          <span className="text-emerald-400">0 critical</span>
                        )}
                        {' · '}
                        <span>{mildCount} mild</span>
                        {item.report ? ' · Report ready' : ''}
                      </div>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteInspection(item.id)}
                    aria-label={`Delete ${item.title}`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
