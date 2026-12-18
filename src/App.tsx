import { History } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playTapConfirmation, synthesizeAndAnalyzeDemoTap } from './audio/demoSynth';
import { computeBaselineStats, scoreTapAgainstBaseline } from './audio/dsp';
import { useAcousticCapture } from './audio/useAcousticCapture';
import { HistoryDrawer } from './components/HistoryDrawer';
import { LiveTelemetryPanel } from './components/LiveTelemetryPanel';
import { StepCalibrate } from './components/StepCalibrate';
import { StepReport } from './components/StepReport';
import { StepScan } from './components/StepScan';
import { StepSetup } from './components/StepSetup';
import { DEMO_SCENARIOS, getMaterialPreset } from './data/presets';
import type {
  BaselineStats,
  CellFaultProfile,
  DemoScenarioId,
  GeminiInspectionReport,
  GridCell,
  GridSize,
  MaterialPresetId,
  SavedInspection,
  TapReading,
  WorkflowStep,
} from './types/inspection';
import {
  deleteSavedInspection,
  loadSavedInspections,
  renderAnnotatedGridSnapshot,
  upsertSavedInspection,
} from './utils/storage';

const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E'];

function buildInitialCells(gridSize: GridSize): GridCell[] {
  const cells: GridCell[] = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      cells.push({
        index: r * gridSize + c,
        row: r,
        col: c,
        label: `${ROW_LETTERS[r]}${c + 1}`,
        status: 'pending',
        anomalyScore: 0,
        reading: null,
        deltas: null,
      });
    }
  }
  return cells;
}

export default function App() {
  const [step, setStep] = useState<WorkflowStep>(1);
  const [mode, setMode] = useState<'mic' | 'demo'>('demo');
  const [activeDemoId, setActiveDemoId] = useState<DemoScenarioId>('hollow-tile');
  const [demoAudible, setDemoAudible] = useState<boolean>(true);

  const initialScenario = DEMO_SCENARIOS[0];
  const [inspectionId, setInspectionId] = useState<string>(() => `insp_${Date.now()}`);
  const [inspectionTitle, setInspectionTitle] = useState<string>(initialScenario.name);
  const [materialId, setMaterialId] = useState<MaterialPresetId>(initialScenario.materialId);
  const [gridSize, setGridSize] = useState<GridSize>(initialScenario.gridSize);
  const [imageUrl, setImageUrl] = useState<string | null>(initialScenario.imageUrl);
  const [notes, setNotes] = useState<string>(initialScenario.inspectorNote);

  const [micArmed, setMicArmed] = useState<boolean>(false);
  const [thresholdDb, setThresholdDb] = useState<number>(18);

  const [calibrationTaps, setCalibrationTaps] = useState<TapReading[]>([]);
  const [lastTap, setLastTap] = useState<TapReading | null>(null);
  const [lastRejectedTap, setLastRejectedTap] = useState<TapReading | null>(null);

  const [cells, setCells] = useState<GridCell[]>(() =>
    buildInitialCells(initialScenario.gridSize)
  );
  const [selectedCellIndex, setSelectedCellIndex] = useState<number>(0);
  const [autoScanning, setAutoScanning] = useState<boolean>(false);

  const [report, setReport] = useState<GeminiInspectionReport | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [savedInspections, setSavedInspections] = useState<SavedInspection[]>(() =>
    loadSavedInspections()
  );

  const preset = useMemo(() => getMaterialPreset(materialId), [materialId]);

  const baseline: BaselineStats | null = useMemo(() => {
    if (calibrationTaps.length < 3) return null;
    return computeBaselineStats(calibrationTaps.slice(0, 3));
  }, [calibrationTaps]);

  const timersRef = useRef<number[]>([]);
  const clearScheduledTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setAutoScanning(false);
  }, []);

  useEffect(() => {
    return () => clearScheduledTimers();
  }, [clearScheduledTimers]);

  // Ref for reading latest state inside mic callback cleanly
  const captureContextRef = useRef({
    step,
    calibrationTaps,
    baseline,
    cells,
    selectedCellIndex,
    preset,
  });
  captureContextRef.current = {
    step,
    calibrationTaps,
    baseline,
    cells,
    selectedCellIndex,
    preset,
  };

  const applyTapToCell = useCallback(
    (cellIdx: number, reading: TapReading, activeBaseline: BaselineStats) => {
      setLastTap(reading);
      const scored = scoreTapAgainstBaseline(
        reading,
        activeBaseline,
        captureContextRef.current.preset
      );

      if (scored.status === 'retest') {
        setLastRejectedTap(reading);
        playTapConfirmation('retest');
      } else {
        setLastRejectedTap(null);
        playTapConfirmation(scored.status === 'critical' ? 'critical' : scored.status === 'mild' ? 'mild' : 'solid');
      }

      setCells((prev) => {
        const next = prev.map((cell) =>
          cell.index === cellIdx
            ? {
                ...cell,
                status: scored.status,
                anomalyScore: scored.anomalyScore,
                reading,
                deltas: scored.deltas,
              }
            : cell
        );

        if (scored.status !== 'retest') {
          const nextPending =
            next.find((c) => c.index > cellIdx && (c.status === 'pending' || c.status === 'retest')) ??
            next.find((c) => c.status === 'pending' || c.status === 'retest');
          if (nextPending) {
            setSelectedCellIndex(nextPending.index);
          }
        }
        return next;
      });
    },
    []
  );

  const handleMicTapCaptured = useCallback(
    (reading: TapReading) => {
      const ctx = captureContextRef.current;
      setLastTap(reading);

      if (ctx.step === 2) {
        if (reading.qualityStatus !== 'valid') {
          setLastRejectedTap(reading);
          playTapConfirmation('retest');
          return;
        }
        setLastRejectedTap(null);
        playTapConfirmation('solid');
        setCalibrationTaps((prev) => {
          if (prev.length >= 3) return prev;
          return [...prev, reading];
        });
      } else if (ctx.step === 3 && ctx.baseline) {
        applyTapToCell(ctx.selectedCellIndex, reading, ctx.baseline);
      }
    },
    [applyTapToCell]
  );

  const micShouldBeActive = mode === 'mic' && micArmed && (step === 2 || step === 3);
  const { telemetry, pushSimulatedVisualPulse } = useAcousticCapture({
    preset,
    thresholdDb,
    enabled: micShouldBeActive,
    onTapCaptured: handleMicTapCaptured,
  });

  const handleModeChange = (nextMode: 'mic' | 'demo') => {
    clearScheduledTimers();
    setMode(nextMode);
    if (nextMode === 'demo') {
      setMicArmed(false);
    } else {
      // Clear demo taps when switching to live mic so user starts clean
      setCalibrationTaps([]);
      setCells(buildInitialCells(gridSize));
      setSelectedCellIndex(0);
      setLastTap(null);
      setLastRejectedTap(null);
      setReport(null);
    }
  };

  const handleLoadDemoScenario = (id: DemoScenarioId) => {
    clearScheduledTimers();
    const scenario = DEMO_SCENARIOS.find((s) => s.id === id) ?? DEMO_SCENARIOS[0];
    setMode('demo');
    setMicArmed(false);
    setActiveDemoId(scenario.id);
    setInspectionId(`insp_${Date.now()}`);
    setInspectionTitle(scenario.name);
    setMaterialId(scenario.materialId);
    setGridSize(scenario.gridSize);
    setImageUrl(scenario.imageUrl);
    setNotes(scenario.inspectorNote);
    setCalibrationTaps([]);
    setCells(buildInitialCells(scenario.gridSize));
    setSelectedCellIndex(0);
    setLastTap(null);
    setLastRejectedTap(null);
    setReport(null);
    setReportError(null);
    setSavedNotice(null);
  };

  const handleMaterialChange = (nextId: MaterialPresetId) => {
    setMaterialId(nextId);
    setCalibrationTaps([]);
    setCells(buildInitialCells(gridSize));
    setSelectedCellIndex(0);
    setReport(null);
  };

  const handleGridSizeChange = (nextSize: GridSize) => {
    clearScheduledTimers();
    setGridSize(nextSize);
    setCells(buildInitialCells(nextSize));
    setSelectedCellIndex(0);
    setReport(null);
  };

  const getDemoProfileForCell = useCallback(
    (cellIdx: number): CellFaultProfile => {
      const scenario = DEMO_SCENARIOS.find((s) => s.id === activeDemoId);
      if (scenario && scenario.gridSize === gridSize && scenario.cellProfiles[cellIdx]) {
        return scenario.cellProfiles[cellIdx];
      }
      // Fallback pattern if user resized grid in Demo Mode
      if (cellIdx === Math.floor((gridSize * gridSize) / 2)) return 'hollow';
      if (cellIdx === Math.floor((gridSize * gridSize) / 2) - 1) return 'mild';
      return 'solid';
    },
    [activeDemoId, gridSize]
  );

  const handleSimulateSolidTap = useCallback(() => {
    const reading = synthesizeAndAnalyzeDemoTap(preset, 'solid', demoAudible);
    setLastTap(reading);
    setLastRejectedTap(null);
    pushSimulatedVisualPulse(reading);
    setCalibrationTaps((prev) => (prev.length >= 3 ? prev : [...prev, reading]));
  }, [demoAudible, preset, pushSimulatedVisualPulse]);

  const handleSimulateAllThreeDemo = useCallback(() => {
    clearScheduledTimers();
    const currentCount = calibrationTaps.length;
    const remaining = Math.max(0, 3 - currentCount);
    for (let i = 0; i < remaining; i++) {
      const tId = window.setTimeout(() => {
        const reading = synthesizeAndAnalyzeDemoTap(preset, 'solid', demoAudible);
        setLastTap(reading);
        setLastRejectedTap(null);
        pushSimulatedVisualPulse(reading);
        setCalibrationTaps((prev) => (prev.length >= 3 ? prev : [...prev, reading]));
      }, i * 240);
      timersRef.current.push(tId);
    }
  }, [calibrationTaps.length, clearScheduledTimers, demoAudible, preset, pushSimulatedVisualPulse]);

  const handleDemoTapCell = useCallback(
    (cellIdx: number) => {
      if (!baseline) return;
      const profile = getDemoProfileForCell(cellIdx);
      const reading = synthesizeAndAnalyzeDemoTap(preset, profile, demoAudible);
      pushSimulatedVisualPulse(reading);
      applyTapToCell(cellIdx, reading, baseline);
    },
    [applyTapToCell, baseline, demoAudible, getDemoProfileForCell, preset, pushSimulatedVisualPulse]
  );

  const handleAutoScanRemaining = useCallback(() => {
    if (!baseline) return;
    clearScheduledTimers();
    const targets = cells
      .filter((c) => c.status === 'pending' || c.status === 'retest')
      .map((c) => c.index);
    if (targets.length === 0) return;

    setAutoScanning(true);
    targets.forEach((cellIdx, orderIdx) => {
      const tId = window.setTimeout(() => {
        const profile = getDemoProfileForCell(cellIdx);
        const reading = synthesizeAndAnalyzeDemoTap(preset, profile, demoAudible);
        pushSimulatedVisualPulse(reading);
        applyTapToCell(cellIdx, reading, baseline);
        if (orderIdx === targets.length - 1) {
          setAutoScanning(false);
        }
      }, orderIdx * 230);
      timersRef.current.push(tId);
    });
  }, [
    applyTapToCell,
    baseline,
    cells,
    clearScheduledTimers,
    demoAudible,
    getDemoProfileForCell,
    preset,
    pushSimulatedVisualPulse,
  ]);

  const persistCurrentInspection = useCallback(
    (reportToSave: GeminiInspectionReport | null) => {
      if (!baseline) return;
      const tapped = cells.filter((c) => c.reading);
      const meanSnr =
        tapped.reduce((acc, c) => acc + (c.reading?.snrDb ?? 0), 0) /
        Math.max(1, tapped.length);

      const record: SavedInspection = {
        id: inspectionId,
        title: inspectionTitle.trim() || `${preset.name} Inspection`,
        createdAt: new Date().toISOString(),
        mode,
        demoScenarioId: mode === 'demo' ? activeDemoId : undefined,
        materialId,
        gridSize,
        imageDataUrl: imageUrl,
        ambientSnrDb: Number(meanSnr.toFixed(1)),
        baseline,
        cells,
        notes,
        report: reportToSave,
      };
      const updated = upsertSavedInspection(record);
      setSavedInspections(updated);
      setSavedNotice('Inspection saved to local browser history.');
    },
    [
      activeDemoId,
      baseline,
      cells,
      gridSize,
      imageUrl,
      inspectionId,
      inspectionTitle,
      materialId,
      mode,
      notes,
      preset.name,
    ]
  );

  const handleGenerateReport = async () => {
    if (!baseline) return;
    setIsGenerating(true);
    setReportError(null);
    setSavedNotice(null);

    try {
      const snapshot = await renderAnnotatedGridSnapshot(imageUrl, gridSize, cells);
      const tappedCells = cells.filter((c) => c.reading && c.deltas);
      const meanSnr =
        tappedCells.reduce((acc, c) => acc + (c.reading?.snrDb ?? 0), 0) /
        Math.max(1, tappedCells.length);

      const payload = {
        inspectionTitle: inspectionTitle.trim() || `${preset.name} Screening`,
        mode,
        material: {
          id: preset.id,
          name: preset.name,
          subtitle: preset.subtitle,
          lowBandHz: preset.lowBandHz,
          highBandHz: preset.highBandHz,
          physicalLimitsNote: preset.physicalLimitsNote,
        },
        gridSize,
        ambientSnrDb: Number(meanSnr.toFixed(1)),
        baseline: {
          meanPeakHz: baseline.meanPeakHz,
          meanCentroidHz: baseline.meanCentroidHz,
          meanBandRatio: baseline.meanBandRatio,
          meanDecayMs: baseline.meanDecayMs,
          spreadPct: baseline.spreadPct,
        },
        cells: cells.map((c) => ({
          label: c.label,
          row: c.row,
          col: c.col,
          status: c.status,
          anomalyScore: c.anomalyScore,
          metrics: c.reading
            ? {
                peakHz: c.reading.peakHz,
                centroidHz: c.reading.centroidHz,
                bandRatio: c.reading.bandRatio,
                decayMs: c.reading.decayMs,
                snrDb: c.reading.snrDb,
              }
            : null,
          deltas: c.deltas,
        })),
        notes,
        gridImage: snapshot,
      };

      const res = await fetch('/api/inspect/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Server returned ${res.status}`);
      }

      setReport(data.report);
      persistCurrentInspection(data.report);
    } catch (err) {
      setReportError(
        err instanceof Error
          ? err.message
          : 'Failed to generate AI inspection report.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportJson = () => {
    if (!baseline) return;
    const bundle = {
      app: 'ResoTap',
      exportedAt: new Date().toISOString(),
      title: inspectionTitle,
      mode,
      material: preset,
      gridSize,
      baseline,
      cells,
      notes,
      report,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resotap-${inspectionId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadSaved = (saved: SavedInspection) => {
    clearScheduledTimers();
    setMicArmed(false);
    setInspectionId(saved.id);
    setInspectionTitle(saved.title);
    setMode(saved.mode);
    if (saved.demoScenarioId) setActiveDemoId(saved.demoScenarioId);
    setMaterialId(saved.materialId);
    setGridSize(saved.gridSize);
    setImageUrl(saved.imageDataUrl);
    setCalibrationTaps(saved.baseline.taps);
    setCells(saved.cells);
    setNotes(saved.notes);
    setReport(saved.report);
    setReportError(null);
    setSavedNotice(null);
    setStep(4);
  };

  const validScanCount = cells.filter(
    (c) => c.status === 'nominal' || c.status === 'mild' || c.status === 'critical'
  ).length;

  const canAccessStep = (target: WorkflowStep): boolean => {
    if (target === 1 || target === 2) return true;
    if (target === 3) return Boolean(baseline);
    if (target === 4) return Boolean(baseline) && validScanCount > 0;
    return false;
  };

  const stepItems: { num: WorkflowStep; label: string }[] = [
    { num: 1, label: 'Setup' },
    { num: 2, label: 'Calibrate' },
    { num: 3, label: 'Grid Scan' },
    { num: 4, label: 'Report' },
  ];

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 h-13 bg-[#07090E]/90 backdrop-blur-md border-b border-slate-800/90">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setStep(1)}
            className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            ResoTap
          </button>

          {/* Zone 2: 4 Single-line Navigation Step Links */}
          <nav
            aria-label="Workflow steps"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {stepItems.map((item) => {
              const allowed = canAccessStep(item.num);
              const active = step === item.num;
              return (
                <button
                  key={item.num}
                  type="button"
                  disabled={!allowed}
                  onClick={() => setStep(item.num)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-cyan-400 text-slate-100'
                      : allowed
                        ? 'border-transparent text-slate-400 hover:text-slate-100 cursor-pointer'
                        : 'border-transparent text-slate-600 cursor-not-allowed'
                  }`}
                >
                  {item.num}. {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-cyan-400" />
              History ({savedInspections.length})
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col gap-4">
        {/* Mobile Step Switcher (Inline, non-sticky so sticky chrome stays <= 15%) */}
        <div
          aria-label="Mobile step navigation"
          className="no-print grid grid-cols-4 gap-1.5 md:hidden bg-[#0F141F] border border-slate-800 p-1 rounded-xl"
        >
          {stepItems.map((item) => {
            const allowed = canAccessStep(item.num);
            const active = step === item.num;
            return (
              <button
                key={item.num}
                type="button"
                disabled={!allowed}
                onClick={() => setStep(item.num)}
                className={`min-h-[40px] px-1.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors truncate ${
                  active
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : allowed
                      ? 'text-slate-300 hover:bg-slate-800 cursor-pointer'
                      : 'text-slate-600 cursor-not-allowed'
                }`}
              >
                {item.num}. {item.label}
              </button>
            );
          })}
        </div>

        {/* Desktop Asymmetric Split Console / Mobile Stacked Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
          {/* Left Instrumentation Telemetry Column */}
          <aside className="no-print lg:sticky lg:top-18 flex flex-col gap-4">
            <LiveTelemetryPanel
              mode={mode}
              micArmed={micArmed}
              onToggleMicArm={() => setMicArmed((v) => !v)}
              demoAudible={demoAudible}
              onToggleDemoAudible={() => setDemoAudible((v) => !v)}
              thresholdDb={thresholdDb}
              onThresholdDbChange={setThresholdDb}
              telemetry={telemetry}
              lastTap={lastTap}
            />

            {/* Compact Session Summary */}
            <div className="hidden lg:flex bg-[#0F141F] border border-slate-800 rounded-xl p-4 flex-col gap-2 text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span>Active Preset</span>
                <span className="text-slate-200 font-medium">{preset.name}</span>
              </div>
              <div className="flex items-center justify-between text-slate-400 font-mono tabular-nums">
                <span>Matrix</span>
                <span className="text-slate-200">
                  {gridSize}×{gridSize} ({validScanCount}/{cells.length})
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-400 font-mono tabular-nums">
                <span>Baseline</span>
                <span className={baseline ? 'text-emerald-400' : 'text-slate-500'}>
                  {baseline ? `${baseline.meanCentroidHz} Hz` : 'Uncalibrated'}
                </span>
              </div>
            </div>
          </aside>

          {/* Active Guided Step Stage */}
          <div className="min-w-0">
            {step === 1 && (
              <StepSetup
                mode={mode}
                onModeChange={handleModeChange}
                activeDemoId={activeDemoId}
                onLoadDemoScenario={handleLoadDemoScenario}
                inspectionTitle={inspectionTitle}
                onTitleChange={setInspectionTitle}
                materialId={materialId}
                onMaterialChange={handleMaterialChange}
                gridSize={gridSize}
                onGridSizeChange={handleGridSizeChange}
                imageUrl={imageUrl}
                onImageChange={setImageUrl}
                onNext={() => setStep(2)}
              />
            )}

            {step === 2 && (
              <StepCalibrate
                mode={mode}
                micArmed={micArmed}
                onArmMic={() => setMicArmed(true)}
                preset={preset}
                calibrationTaps={calibrationTaps}
                lastRejectedTap={lastRejectedTap}
                baseline={baseline}
                onSimulateSolidTap={handleSimulateSolidTap}
                onSimulateAllThreeDemo={handleSimulateAllThreeDemo}
                onRetrySlot={(slotIdx) => {
                  setCalibrationTaps((prev) => prev.filter((_, i) => i !== slotIdx));
                  setLastRejectedTap(null);
                }}
                onClearCalibration={() => {
                  clearScheduledTimers();
                  setCalibrationTaps([]);
                  setLastRejectedTap(null);
                  setCells(buildInitialCells(gridSize));
                  setReport(null);
                }}
                onBack={() => setStep(1)}
                onNext={() => setStep(3)}
              />
            )}

            {step === 3 && baseline && (
              <StepScan
                mode={mode}
                micArmed={micArmed}
                onArmMic={() => setMicArmed(true)}
                preset={preset}
                imageUrl={imageUrl}
                gridSize={gridSize}
                cells={cells}
                selectedCellIndex={selectedCellIndex}
                onSelectCell={setSelectedCellIndex}
                baseline={baseline}
                lastRejectedTap={lastRejectedTap}
                autoScanning={autoScanning}
                onDemoTapCell={handleDemoTapCell}
                onAutoScanRemaining={handleAutoScanRemaining}
                onClearCell={(idx) => {
                  setCells((prev) =>
                    prev.map((c) =>
                      c.index === idx
                        ? {
                            ...c,
                            status: 'pending',
                            anomalyScore: 0,
                            reading: null,
                            deltas: null,
                          }
                        : c
                    )
                  );
                  setSelectedCellIndex(idx);
                }}
                onBack={() => setStep(2)}
                onNext={() => setStep(4)}
              />
            )}

            {step === 4 && baseline && (
              <StepReport
                inspectionTitle={inspectionTitle}
                preset={preset}
                imageUrl={imageUrl}
                gridSize={gridSize}
                cells={cells}
                baseline={baseline}
                notes={notes}
                onNotesChange={setNotes}
                report={report}
                isGenerating={isGenerating}
                reportError={reportError}
                savedNotice={savedNotice}
                onGenerateReport={handleGenerateReport}
                onSaveLocal={() => persistCurrentInspection(report)}
                onExportJson={handleExportJson}
                onBack={() => setStep(3)}
              />
            )}
          </div>
        </div>
      </main>

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        inspections={savedInspections}
        onLoadInspection={handleLoadSaved}
        onDeleteInspection={(id) => setSavedInspections(deleteSavedInspection(id))}
      />
    </div>
  );
}
