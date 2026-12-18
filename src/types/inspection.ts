export type MaterialPresetId =
  | 'aerospace-composite'
  | 'tile-flooring'
  | 'auto-body'
  | 'plaster-concrete'
  | 'wood';

export interface MaterialPreset {
  id: MaterialPresetId;
  name: string;
  subtitle: string;
  lowBandHz: [number, number];
  highBandHz: [number, number];
  weights: {
    centroid: number;
    peak: number;
    bandRatio: number;
    decay: number;
  };
  tapGuidance: string;
  physicalLimitsNote: string;
}

export type GridSize = 2 | 3 | 4 | 5;

export type TapQualityStatus = 'valid' | 'low_snr' | 'clipped' | 'double_strike';

export interface TapReading {
  id: string;
  timestamp: number;
  peakHz: number;
  centroidHz: number;
  bandRatio: number;
  decayMs: number;
  peakDbfs: number;
  ambientDbfs: number;
  snrDb: number;
  spectrumBins: number[]; // 24 normalized bins (0..1)
  waveformSnippet: number[]; // 64 normalized envelope points (0..1)
  qualityStatus: TapQualityStatus;
  qualityReason?: string;
}

export interface BaselineStats {
  taps: TapReading[];
  meanPeakHz: number;
  meanCentroidHz: number;
  meanBandRatio: number;
  meanDecayMs: number;
  spreadPct: number; // Coefficient of variation across calibration taps
  calibratedAt: number;
}

export type CellStatus = 'pending' | 'nominal' | 'mild' | 'critical' | 'retest';

export interface CellDeltas {
  centroidShiftPct: number;
  peakShiftPct: number;
  bandRatioDeltaPct: number;
  decayDeltaPct: number;
}

export interface GridCell {
  index: number;
  row: number;
  col: number;
  label: string; // e.g., A1, B2
  status: CellStatus;
  anomalyScore: number; // 0-100
  reading: TapReading | null;
  deltas: CellDeltas | null;
}

export type DemoScenarioId = 'hollow-tile' | 'composite-wing';

export type CellFaultProfile = 'solid' | 'mild' | 'hollow';

export interface DemoScenario {
  id: DemoScenarioId;
  name: string;
  subtitle: string;
  materialId: MaterialPresetId;
  gridSize: GridSize;
  imageUrl: string;
  inspectorNote: string;
  cellProfiles: CellFaultProfile[]; // row-major length gridSize * gridSize
}

export interface AnomalyZoneSummary {
  zoneLabel: string;
  cellLabels: string[];
  severity: 'mild' | 'critical';
  acousticSignature: string;
  likelyPhysicalCause: string;
}

export interface GeminiInspectionReport {
  headline: string;
  overallCondition: 'nominal' | 'localized-anomaly' | 'significant-anomaly';
  confidenceRating: 'high' | 'moderate' | 'low';
  confidenceRationale: string;
  executiveSummary: string;
  anomalyZones: AnomalyZoneSummary[];
  riskNotes: string[];
  confirmatoryTests: {
    method: string;
    purpose: string;
  }[];
  nonCertificationDisclaimer: string;
  generatedAt: string;
}

export interface SavedInspection {
  id: string;
  title: string;
  createdAt: string;
  mode: 'mic' | 'demo';
  demoScenarioId?: DemoScenarioId;
  materialId: MaterialPresetId;
  gridSize: GridSize;
  imageDataUrl: string | null;
  ambientSnrDb: number;
  baseline: BaselineStats;
  cells: GridCell[];
  notes: string;
  report: GeminiInspectionReport | null;
}

export type WorkflowStep = 1 | 2 | 3 | 4;
