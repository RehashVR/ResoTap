import { AlertTriangle, FastForward, RotateCcw } from 'lucide-react';
import { SurfaceGrid } from './SurfaceGrid';
import type {
  BaselineStats,
  GridCell,
  GridSize,
  MaterialPreset,
  TapReading,
} from '../types/inspection';

interface StepScanProps {
  mode: 'mic' | 'demo';
  micArmed: boolean;
  onArmMic: () => void;
  preset: MaterialPreset;
  imageUrl: string | null;
  gridSize: GridSize;
  cells: GridCell[];
  selectedCellIndex: number;
  onSelectCell: (index: number) => void;
  baseline: BaselineStats;
  lastRejectedTap: TapReading | null;
  autoScanning: boolean;
  onDemoTapCell: (index: number) => void;
  onAutoScanRemaining: () => void;
  onClearCell: (index: number) => void;
  onBack: () => void;
  onNext: () => void;
}

export function StepScan({
  mode,
  micArmed,
  onArmMic,
  preset,
  imageUrl,
  gridSize,
  cells,
  selectedCellIndex,
  onSelectCell,
  baseline,
  lastRejectedTap,
  autoScanning,
  onDemoTapCell,
  onAutoScanRemaining,
  onClearCell,
  onBack,
  onNext,
}: StepScanProps) {
  const selectedCell = cells[selectedCellIndex] ?? cells[0];
  const validTappedCount = cells.filter(
    (c) => c.status === 'nominal' || c.status === 'mild' || c.status === 'critical'
  ).length;
  const pendingCount = cells.filter((c) => c.status === 'pending' || c.status === 'retest').length;

  return (
    <div className="flex flex-col gap-5">
      <div className="bg-[#0F141F] border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-slate-100">
              3. Interactive Surface Grid Scan
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Tap cell <span className="font-mono text-cyan-400 font-semibold">{selectedCell.label}</span> on your surface, or select any cell to inspect or re-record.
            </p>
          </div>
          <div className="font-mono text-xs text-slate-300 tabular-nums shrink-0">
            {validTappedCount}/{cells.length} Cells Verified
          </div>
        </div>

        {/* Action Strip for Mic or Demo */}
        <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {mode === 'demo' ? (
            <>
              <div className="text-xs text-slate-300">
                Target cell <span className="font-mono text-cyan-400 font-semibold">{selectedCell.label}</span> ready. Tap once to synthesize acoustic response or auto-scan remaining cells.
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  disabled={autoScanning}
                  onClick={() => onDemoTapCell(selectedCellIndex)}
                  className="min-h-[44px] flex-1 sm:flex-initial px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  Tap Cell {selectedCell.label}
                </button>
                {pendingCount > 0 && (
                  <button
                    type="button"
                    disabled={autoScanning}
                    onClick={onAutoScanRemaining}
                    className="min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FastForward className="w-3.5 h-3.5 text-cyan-400" />
                    {autoScanning ? 'Scanning Grid...' : 'Auto-Scan Grid'}
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-slate-300">
                {micArmed ? (
                  <span>
                    <span className="text-emerald-400 font-medium">Armed for Cell {selectedCell.label}: </span>
                    Tap the physical spot corresponding to {selectedCell.label}. Valid taps advance automatically.
                  </span>
                ) : (
                  <span>
                    Arm the microphone to record live acoustic impulses onto cell {selectedCell.label}.
                  </span>
                )}
              </div>
              {!micArmed && (
                <button
                  type="button"
                  onClick={onArmMic}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
                >
                  Arm Microphone
                </button>
              )}
            </>
          )}
        </div>

        {lastRejectedTap && (
          <div className="bg-amber-950/40 border border-amber-700/70 rounded-lg p-3 flex items-start gap-2.5 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Flagged for Re-tap: </span>
              {lastRejectedTap.qualityReason}
            </div>
          </div>
        )}

        {/* Main Grid + Selected Cell Inspector Split */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_290px] gap-5 items-start">
          <SurfaceGrid
            imageUrl={imageUrl}
            gridSize={gridSize}
            cells={cells}
            selectedIndex={selectedCellIndex}
            onSelectCell={onSelectCell}
            materialName={preset.name}
          />

          {/* Selected Cell Telemetry Card */}
          <div className="bg-[#07090E] border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div>
                <div className="text-xs text-slate-400">Selected Cell</div>
                <div className="text-lg font-mono font-bold text-slate-100">
                  {selectedCell.label}
                </div>
              </div>
              {selectedCell.reading && (
                <button
                  type="button"
                  onClick={() => onClearCell(selectedCellIndex)}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear
                </button>
              )}
            </div>

            {selectedCell.reading && selectedCell.deltas ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-400">Anomaly Index</span>
                  <span
                    className={`text-xl font-mono font-bold tabular-nums ${
                      selectedCell.status === 'critical'
                        ? 'text-rose-400'
                        : selectedCell.status === 'mild'
                          ? 'text-amber-400'
                          : selectedCell.status === 'retest'
                            ? 'text-slate-300'
                            : 'text-emerald-400'
                    }`}
                  >
                    {selectedCell.status === 'retest'
                      ? 'Re-tap'
                      : `${selectedCell.anomalyScore}/100`}
                  </span>
                </div>

                <div className="space-y-2 text-xs font-mono tabular-nums pt-1 border-t border-slate-800/80">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Centroid Shift</span>
                    <span className="text-slate-100">
                      {selectedCell.deltas.centroidShiftPct > 0 ? '+' : ''}
                      {selectedCell.deltas.centroidShiftPct}% ({selectedCell.reading.centroidHz} Hz)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Peak Shift</span>
                    <span className="text-slate-100">
                      {selectedCell.deltas.peakShiftPct > 0 ? '+' : ''}
                      {selectedCell.deltas.peakShiftPct}% ({selectedCell.reading.peakHz} Hz)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Hi/Lo Band Δ</span>
                    <span className="text-slate-100">
                      {selectedCell.deltas.bandRatioDeltaPct > 0 ? '+' : ''}
                      {selectedCell.deltas.bandRatioDeltaPct}% ({selectedCell.reading.bandRatio.toFixed(2)})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Decay Δ</span>
                    <span className="text-slate-100">
                      {selectedCell.deltas.decayDeltaPct > 0 ? '+' : ''}
                      {selectedCell.deltas.decayDeltaPct}% ({selectedCell.reading.decayMs.toFixed(1)} ms)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Signal SNR</span>
                    <span className="text-slate-100">{selectedCell.reading.snrDb} dB</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-slate-400 leading-relaxed">
                No tap recorded for <span className="font-mono text-slate-200">{selectedCell.label}</span> yet. Baseline centroid is{' '}
                <span className="font-mono text-slate-200">{baseline.meanCentroidHz} Hz</span>.
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm text-slate-200 transition-colors cursor-pointer"
        >
          Back to Calibration
        </button>
        <button
          type="button"
          disabled={validTappedCount === 0}
          onClick={onNext}
          className="min-h-[48px] px-6 py-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
        >
          Review &amp; Generate Report ({validTappedCount} Cells)
        </button>
      </div>
    </div>
  );
}
