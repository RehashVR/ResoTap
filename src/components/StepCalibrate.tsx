import { AlertCircle, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import type { BaselineStats, MaterialPreset, TapReading } from '../types/inspection';

interface StepCalibrateProps {
  mode: 'mic' | 'demo';
  micArmed: boolean;
  onArmMic: () => void;
  preset: MaterialPreset;
  calibrationTaps: TapReading[];
  lastRejectedTap: TapReading | null;
  baseline: BaselineStats | null;
  onSimulateSolidTap: () => void;
  onSimulateAllThreeDemo: () => void;
  onRetrySlot: (slotIndex: number) => void;
  onClearCalibration: () => void;
  onBack: () => void;
  onNext: () => void;
}

export function StepCalibrate({
  mode,
  micArmed,
  onArmMic,
  preset,
  calibrationTaps,
  lastRejectedTap,
  baseline,
  onSimulateSolidTap,
  onSimulateAllThreeDemo,
  onRetrySlot,
  onClearCalibration,
  onBack,
  onNext,
}: StepCalibrateProps) {
  const highSpread = baseline ? baseline.spreadPct > 18 : false;

  return (
    <div className="flex flex-col gap-5">
      <div className="bg-[#0F141F] border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-slate-100">
              2. Calibrate Good Baseline
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Record 3 consistent taps on a known-solid spot of your {preset.name} surface to lock the acoustic reference.
            </p>
          </div>

          {calibrationTaps.length > 0 && (
            <button
              type="button"
              onClick={onClearCalibration}
              className="min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 self-start shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Baseline
            </button>
          )}
        </div>

        {/* Capture Trigger Box */}
        <div className="bg-[#07090E] border border-slate-800 rounded-lg p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          {mode === 'demo' ? (
            <>
              <div className="text-xs text-slate-300 leading-relaxed">
                <span className="font-medium text-slate-100">Demo Calibration Ready: </span>
                Synthesize 3 solid reference taps to hear the crisp bonded ring and compute the real FFT baseline.
              </div>
              <div className="flex flex-wrap gap-2 shrink-0 w-full sm:w-auto">
                <button
                  type="button"
                  disabled={calibrationTaps.length >= 3}
                  onClick={onSimulateSolidTap}
                  className="min-h-[44px] flex-1 sm:flex-initial px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  Tap Solid Spot ({Math.min(3, calibrationTaps.length)}/3)
                </button>
                {calibrationTaps.length < 3 && (
                  <button
                    type="button"
                    onClick={onSimulateAllThreeDemo}
                    className="min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                    Auto-Calibrate 3×
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-slate-300 leading-relaxed">
                {micArmed ? (
                  <span>
                    <span className="font-medium text-emerald-400">Listening for solid reference taps ({calibrationTaps.length}/3). </span>
                    Tap cleanly 5–10 cm from your device mic and wait ~0.5s between strikes.
                  </span>
                ) : (
                  <span>
                    Arm the microphone to automatically capture your 3 baseline strikes through the ambient noise gate.
                  </span>
                )}
              </div>
              {!micArmed && (
                <button
                  type="button"
                  onClick={onArmMic}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs shrink-0 cursor-pointer whitespace-nowrap"
                >
                  Arm Microphone
                </button>
              )}
            </>
          )}
        </div>

        {/* Rejected / Inconsistent Tap Alert */}
        {lastRejectedTap && (
          <div className="bg-amber-950/40 border border-amber-700/70 rounded-lg p-3 flex items-start gap-2.5 text-xs text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Tap Rejected ({lastRejectedTap.qualityStatus.replace('_', ' ')}): </span>
              {lastRejectedTap.qualityReason} Tap again cleanly.
            </div>
          </div>
        )}

        {/* 3 Calibration Slots */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[0, 1, 2].map((idx) => {
            const tap = calibrationTaps[idx];
            return (
              <div
                key={idx}
                className={`p-3.5 rounded-lg border ${
                  tap
                    ? 'bg-[#07090E] border-emerald-700/60'
                    : 'bg-[#07090E]/60 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-slate-200">
                    Reference Tap {idx + 1}
                  </span>
                  {tap ? (
                    <button
                      type="button"
                      onClick={() => onRetrySlot(idx)}
                      className="text-[11px] text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
                    >
                      Retake
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-500">Waiting</span>
                  )}
                </div>

                {tap ? (
                  <div className="grid grid-cols-2 gap-y-1.5 gap-x-2 text-xs font-mono tabular-nums">
                    <div>
                      <span className="text-slate-400 text-[10px] block">Peak</span>
                      <span className="text-slate-100">{tap.peakHz} Hz</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] block">Centroid</span>
                      <span className="text-slate-100">{tap.centroidHz} Hz</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] block">Hi/Lo Ratio</span>
                      <span className="text-slate-100">{tap.bandRatio.toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] block">Decay</span>
                      <span className="text-slate-100">{tap.decayMs.toFixed(1)} ms</span>
                    </div>
                  </div>
                ) : (
                  <div className="h-14 flex items-center justify-center text-xs text-slate-500 font-mono">
                    —
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Locked Baseline Summary */}
        {baseline && (
          <div
            className={`rounded-lg border p-4 ${
              highSpread
                ? 'bg-amber-950/25 border-amber-700/70'
                : 'bg-emerald-950/25 border-emerald-700/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                <CheckCircle2
                  className={`w-4 h-4 ${highSpread ? 'text-amber-400' : 'text-emerald-400'}`}
                />
                <span>
                  {highSpread
                    ? 'Baseline Locked (High Tap Spread — Consider Retaking)'
                    : 'Baseline Reference Calibrated'}
                </span>
              </div>
              <span className="font-mono text-xs text-slate-300 tabular-nums">
                Spread {baseline.spreadPct}%
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
              <div>
                <div className="text-[11px] text-slate-400">Mean Peak</div>
                <div className="text-base font-semibold text-slate-100">
                  {baseline.meanPeakHz} <span className="text-xs text-slate-400">Hz</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Mean Centroid</div>
                <div className="text-base font-semibold text-slate-100">
                  {baseline.meanCentroidHz} <span className="text-xs text-slate-400">Hz</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Hi/Lo Ratio</div>
                <div className="text-base font-semibold text-slate-100">
                  {baseline.meanBandRatio.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Mean Decay</div>
                <div className="text-base font-semibold text-slate-100">
                  {baseline.meanDecayMs.toFixed(1)} <span className="text-xs text-slate-400">ms</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm text-slate-200 transition-colors cursor-pointer"
        >
          Back to Setup
        </button>
        <button
          type="button"
          disabled={!baseline}
          onClick={onNext}
          className="min-h-[48px] px-6 py-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
        >
          Continue to Grid Scan
        </button>
      </div>
    </div>
  );
}
