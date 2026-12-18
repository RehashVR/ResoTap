import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import type { LiveTelemetryState } from '../audio/useAcousticCapture';
import type { TapReading } from '../types/inspection';

interface LiveTelemetryPanelProps {
  mode: 'mic' | 'demo';
  micArmed: boolean;
  onToggleMicArm: () => void;
  demoAudible: boolean;
  onToggleDemoAudible: () => void;
  thresholdDb: number;
  onThresholdDbChange: (val: number) => void;
  telemetry: LiveTelemetryState;
  lastTap: TapReading | null;
}

export function LiveTelemetryPanel({
  mode,
  micArmed,
  onToggleMicArm,
  demoAudible,
  onToggleDemoAudible,
  thresholdDb,
  onThresholdDbChange,
  telemetry,
  lastTap,
}: LiveTelemetryPanelProps) {
  const activeSpectrum =
    mode === 'demo' && lastTap ? lastTap.spectrumBins : telemetry.liveSpectrum;
  const activeWaveform =
    mode === 'demo' && lastTap
      ? lastTap.waveformSnippet.slice(0, 48)
      : telemetry.liveWaveform;

  const isListening = mode === 'mic' && telemetry.micStatus === 'active';
  const gateStateText =
    mode === 'demo'
      ? 'Synthetic DSP Active'
      : telemetry.micStatus === 'active'
        ? telemetry.gateOpen
          ? 'Impulse Triggered'
          : 'Gate Armed'
        : telemetry.micStatus === 'requesting'
          ? 'Requesting Mic'
          : telemetry.micStatus === 'denied'
            ? 'Mic Denied'
            : 'Mic Standby';

  // Build polyline points for live waveform SVG
  const wavePoints = activeWaveform
    .map((amp, i) => {
      const x = (i / Math.max(1, activeWaveform.length - 1)) * 240;
      const yOffset = amp * 20;
      return `${x.toFixed(1)},${(24 - (i % 2 === 0 ? yOffset : -yOffset)).toFixed(1)}`;
    })
    .join(' ');

  return (
    <section
      aria-label="Live Acoustic Telemetry"
      className="no-print bg-[#0F141F] border border-slate-800 rounded-xl p-4 flex flex-col gap-4"
    >
      {/* Header row */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-slate-100">
            Acoustic Telemetry
          </h2>
          <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
            {mode === 'demo' ? 'Web Audio Modal Synth' : '48 kHz Raw PCM Gate'}
            {' · '}
            <span
              className={
                telemetry.gateOpen
                  ? 'text-cyan-400'
                  : isListening || mode === 'demo'
                    ? 'text-emerald-400'
                    : 'text-slate-400'
              }
            >
              {gateStateText}
            </span>
          </p>
        </div>

        {mode === 'mic' ? (
          <button
            type="button"
            onClick={onToggleMicArm}
            className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              micArmed
                ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700'
            }`}
          >
            {micArmed ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            {micArmed ? 'Mic Armed' : 'Arm Mic'}
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleDemoAudible}
            className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {demoAudible ? (
              <Volume2 className="w-4 h-4 text-cyan-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
            {demoAudible ? 'Audio On' : 'Muted'}
          </button>
        )}
      </div>

      {telemetry.micError && mode === 'mic' && (
        <div className="bg-rose-950/50 border border-rose-800/70 rounded-lg px-3 py-2 text-xs text-rose-200">
          {telemetry.micError}
        </div>
      )}

      {/* Waveform + Mini-FFT Spectrum Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
        {/* Live Oscilloscope */}
        <div className="bg-[#07090E] border border-slate-800/90 rounded-lg p-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1.5 tabular-nums">
            <span>150ms Impulse Envelope</span>
            <span>
              Floor {telemetry.ambientDbfs.toFixed(0)} dBFS
            </span>
          </div>
          <svg
            viewBox="0 0 240 48"
            className="w-full h-12 overflow-visible"
            aria-hidden="true"
          >
            <line
              x1="0"
              y1="24"
              x2="240"
              y2="24"
              stroke="#1E293B"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <polyline
              fill="none"
              stroke="#06B6D4"
              strokeWidth="1.75"
              strokeLinejoin="round"
              points={wavePoints}
            />
          </svg>
        </div>

        {/* Live Mini-FFT Spectrum */}
        <div className="bg-[#07090E] border border-slate-800/90 rounded-lg p-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1.5 tabular-nums">
            <span>FFT Spectrum (150 Hz – 8 kHz)</span>
            <span>{lastTap ? `SNR ${lastTap.snrDb.toFixed(0)} dB` : 'Ready'}</span>
          </div>
          <div className="h-12 flex items-end gap-[3px]" aria-hidden="true">
            {activeSpectrum.map((val, idx) => {
              const heightPct = Math.max(8, Math.round(val * 100));
              const isHighBand = idx >= 12;
              return (
                <div
                  key={idx}
                  className={`flex-1 rounded-t-[2px] transition-all duration-150 ${
                    isHighBand ? 'bg-cyan-400/90' : 'bg-slate-400/75'
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Numeric Readout Strip */}
      <div className="grid grid-cols-4 gap-2 pt-1 border-t border-slate-800/80">
        <div>
          <div className="text-[11px] text-slate-400">Peak</div>
          <div className="text-sm font-mono font-semibold text-slate-100 tabular-nums">
            {lastTap ? `${lastTap.peakHz}` : '—'}
            <span className="text-[10px] text-slate-400 ml-0.5">Hz</span>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">Centroid</div>
          <div className="text-sm font-mono font-semibold text-slate-100 tabular-nums">
            {lastTap ? `${lastTap.centroidHz}` : '—'}
            <span className="text-[10px] text-slate-400 ml-0.5">Hz</span>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">Hi/Lo</div>
          <div className="text-sm font-mono font-semibold text-slate-100 tabular-nums">
            {lastTap ? lastTap.bandRatio.toFixed(2) : '—'}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">Decay</div>
          <div className="text-sm font-mono font-semibold text-slate-100 tabular-nums">
            {lastTap ? `${lastTap.decayMs.toFixed(0)}` : '—'}
            <span className="text-[10px] text-slate-400 ml-0.5">ms</span>
          </div>
        </div>
      </div>

      {/* Ambient Gate Threshold Slider (visible in mic mode) */}
      {mode === 'mic' && (
        <div className="pt-2 border-t border-slate-800/80">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="gate-threshold" className="text-slate-300">
              Noise Gate Trigger Margin
            </label>
            <span className="font-mono text-cyan-400 tabular-nums">
              +{thresholdDb} dB ({telemetry.gateThresholdDbfs.toFixed(0)} dBFS)
            </span>
          </div>
          <input
            id="gate-threshold"
            type="range"
            min={10}
            max={34}
            step={1}
            value={thresholdDb}
            onChange={(e) => onThresholdDbChange(Number(e.target.value))}
            className="instrument-slider w-full"
          />
        </div>
      )}
    </section>
  );
}
