import { Download, FileText, Loader2, Printer, Save } from 'lucide-react';
import { SurfaceGrid } from './SurfaceGrid';
import type {
  BaselineStats,
  GeminiInspectionReport,
  GridCell,
  GridSize,
  MaterialPreset,
} from '../types/inspection';

interface StepReportProps {
  inspectionTitle: string;
  preset: MaterialPreset;
  imageUrl: string | null;
  gridSize: GridSize;
  cells: GridCell[];
  baseline: BaselineStats;
  notes: string;
  onNotesChange: (val: string) => void;
  report: GeminiInspectionReport | null;
  isGenerating: boolean;
  reportError: string | null;
  savedNotice: string | null;
  onGenerateReport: () => void;
  onSaveLocal: () => void;
  onExportJson: () => void;
  onBack: () => void;
}

export function StepReport({
  inspectionTitle,
  preset,
  imageUrl,
  gridSize,
  cells,
  baseline,
  notes,
  onNotesChange,
  report,
  isGenerating,
  reportError,
  savedNotice,
  onGenerateReport,
  onSaveLocal,
  onExportJson,
  onBack,
}: StepReportProps) {
  const nominalCount = cells.filter((c) => c.status === 'nominal').length;
  const mildCount = cells.filter((c) => c.status === 'mild').length;
  const criticalCount = cells.filter((c) => c.status === 'critical').length;
  const avgSnr =
    cells.filter((c) => c.reading).reduce((acc, c) => acc + (c.reading?.snrDb ?? 0), 0) /
    Math.max(1, cells.filter((c) => c.reading).length);

  return (
    <div className="flex flex-col gap-5">
      {/* Controls & Inspector Notes (hidden on print) */}
      <div className="no-print bg-[#0F141F] border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-slate-100">
              4. Inspection Summary &amp; Export
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Generate an engineering screening report from your structured acoustic deltas and surface grid heatmap.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onSaveLocal}
              className="min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 text-cyan-400" />
              Save Local
            </button>
            <button
              type="button"
              onClick={onExportJson}
              className="min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="inspector-notes"
            className="block text-xs font-medium text-slate-300 mb-1.5"
          >
            Field Notes &amp; Surface Context
          </label>
          <textarea
            id="inspector-notes"
            rows={2}
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Record striker type, suspected impact history, moisture exposure, or boundary constraints..."
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#07090E] border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            Only structured acoustic metrics, field notes, and the annotated grid snapshot are sent to Gemini.
          </div>
          <button
            type="button"
            disabled={isGenerating}
            onClick={onGenerateReport}
            className="min-h-[48px] w-full sm:w-auto px-5 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing Telemetry...
              </>
            ) : (
              <>
                <FileText className="w-4 h-4" />
                {report ? 'Regenerate AI Report' : 'Generate AI Inspection Report'}
              </>
            )}
          </button>
        </div>

        {savedNotice && (
          <p className="text-xs text-emerald-400">{savedNotice}</p>
        )}

        {reportError && (
          <div className="bg-rose-950/40 border border-rose-800/70 rounded-lg p-3 text-xs text-rose-200">
            {reportError}
          </div>
        )}
      </div>

      {/* Printable Inspection Dossier */}
      <article className="print-dossier bg-[#0F141F] border border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col gap-6">
        {/* Dossier Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
              ResoTap Acoustic NDT Screening Dossier
            </div>
            <h2 className="text-xl font-semibold text-slate-100 mt-1">
              {inspectionTitle || 'Untitled Surface Inspection'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {preset.name} · {gridSize}×{gridSize} Matrix · {new Date().toLocaleDateString()}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-4 font-mono tabular-nums text-right">
            <div>
              <div className="text-[11px] text-slate-400">Nominal</div>
              <div className="text-base font-semibold text-emerald-400">{nominalCount}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Mild</div>
              <div className="text-base font-semibold text-amber-400">{mildCount}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Dull Shift</div>
              <div className="text-base font-semibold text-rose-400">{criticalCount}</div>
            </div>
          </div>
        </div>

        {/* Heatmap + Baseline Snapshot */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <SurfaceGrid
            imageUrl={imageUrl}
            gridSize={gridSize}
            cells={cells}
            selectedIndex={-1}
            onSelectCell={() => {}}
            interactive={false}
            materialName={preset.name}
          />

          <div className="flex flex-col gap-4">
            <div className="bg-[#07090E] border border-slate-800 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-slate-100 mb-3">
                Calibrated Reference &amp; Signal Quality
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                <div>
                  <span className="text-slate-400 block">Baseline Peak</span>
                  <span className="text-slate-100 font-semibold">{baseline.meanPeakHz} Hz</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Baseline Centroid</span>
                  <span className="text-slate-100 font-semibold">{baseline.meanCentroidHz} Hz</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Hi/Lo Ratio</span>
                  <span className="text-slate-100 font-semibold">{baseline.meanBandRatio.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Ring-Down Decay</span>
                  <span className="text-slate-100 font-semibold">{baseline.meanDecayMs.toFixed(1)} ms</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Baseline Spread</span>
                  <span className="text-slate-100 font-semibold">{baseline.spreadPct}% CV</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Mean Scan SNR</span>
                  <span className="text-slate-100 font-semibold">{avgSnr.toFixed(1)} dB</span>
                </div>
              </div>
            </div>

            {notes.trim() && (
              <div className="bg-[#07090E] border border-slate-800 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-slate-100 mb-1.5">
                  Inspector Notes
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {notes}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* AI Report Section */}
        {report ? (
          <div className="flex flex-col gap-5 border-t border-slate-800 pt-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-100">
                  {report.headline}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Condition: {report.overallCondition.replace('-', ' ')} · Signal Confidence:{' '}
                  <span className="text-cyan-400 font-medium capitalize">
                    {report.confidenceRating}
                  </span>
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed">
              {report.executiveSummary}
            </p>

            <div className="text-xs text-slate-300 bg-[#07090E] border border-slate-800 rounded-lg p-3.5">
              <span className="font-semibold text-slate-100">Confidence Basis: </span>
              {report.confidenceRationale}
            </div>

            {report.anomalyZones.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-slate-100 mb-2.5">
                  Identified Anomaly Zones
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {report.anomalyZones.map((zone, idx) => (
                    <div
                      key={idx}
                      className="bg-[#07090E] border border-slate-800 rounded-lg p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-100">
                          {zone.zoneLabel}
                        </span>
                        <span
                          className={`text-xs font-mono font-semibold ${
                            zone.severity === 'critical'
                              ? 'text-rose-400'
                              : 'text-amber-400'
                          }`}
                        >
                          {zone.severity === 'critical' ? 'Strong Dull Shift' : 'Mild Shift'}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-cyan-400">
                        Cells: {zone.cellLabels.join(', ')}
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {zone.acousticSignature}
                      </p>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {zone.likelyPhysicalCause}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-100 mb-2">
                  Risk &amp; Physical Ambiguity Notes
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                  {report.riskNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-100 mb-2">
                  Recommended Confirmatory NDT
                </h4>
                <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                  {report.confirmatoryTests.map((test, idx) => (
                    <li key={idx} className="bg-[#07090E] border border-slate-800 rounded-md p-2.5">
                      <span className="font-semibold text-slate-100 block">
                        {test.method}
                      </span>
                      <span className="text-slate-400">{test.purpose}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="text-xs text-slate-400 border-t border-slate-800 pt-3">
              {report.nonCertificationDisclaimer}
            </div>
          </div>
        ) : (
          <div className="no-print border-t border-slate-800 pt-6 pb-2 text-center text-xs text-slate-400">
            Click <span className="text-cyan-400 font-medium">Generate AI Inspection Report</span> above to synthesize anomaly zones, confidence scoring, and confirmatory NDT recommendations.
          </div>
        )}
      </article>

      <div className="no-print flex justify-start">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm text-slate-200 transition-colors cursor-pointer"
        >
          Back to Grid Scan
        </button>
      </div>
    </div>
  );
}
