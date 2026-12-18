import { Camera, Info, Play, Upload } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { DEMO_SCENARIOS, MATERIAL_PRESETS } from '../data/presets';
import type {
  DemoScenarioId,
  GridSize,
  MaterialPreset,
  MaterialPresetId,
} from '../types/inspection';
import { compressImageFile } from '../utils/storage';

interface StepSetupProps {
  mode: 'mic' | 'demo';
  onModeChange: (mode: 'mic' | 'demo') => void;
  activeDemoId: DemoScenarioId;
  onLoadDemoScenario: (id: DemoScenarioId) => void;
  inspectionTitle: string;
  onTitleChange: (title: string) => void;
  materialId: MaterialPresetId;
  onMaterialChange: (id: MaterialPresetId) => void;
  gridSize: GridSize;
  onGridSizeChange: (size: GridSize) => void;
  imageUrl: string | null;
  onImageChange: (dataUrl: string | null) => void;
  onNext: () => void;
}

export function StepSetup({
  mode,
  onModeChange,
  activeDemoId,
  onLoadDemoScenario,
  inspectionTitle,
  onTitleChange,
  materialId,
  onMaterialChange,
  gridSize,
  onGridSizeChange,
  imageUrl,
  onImageChange,
  onNext,
}: StepSetupProps) {
  const [uploadError, setUploadError] = useState<string | null>(null);
  const selectedPreset: MaterialPreset =
    MATERIAL_PRESETS.find((p) => p.id === materialId) ?? MATERIAL_PRESETS[0];

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const compressed = await compressImageFile(file);
      onImageChange(compressed);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load photo.');
    }
    e.target.value = '';
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Mode & Demo Scenario Strip */}
      <div className="bg-[#0F141F] border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-semibold text-slate-100">
              1. Surface &amp; Acoustic Preset
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Select your target material and capture a photo, or launch Demo Mode for instant synthetic tap testing.
            </p>
          </div>

          <div className="inline-flex p-1 rounded-lg bg-[#07090E] border border-slate-800 self-start shrink-0">
            <button
              type="button"
              onClick={() => onModeChange('mic')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'mic'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              Live Mic
            </button>
            <button
              type="button"
              onClick={() => onModeChange('demo')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'demo'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              Demo Mode
            </button>
          </div>
        </div>

        {/* Built-in Demo Scenarios */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {DEMO_SCENARIOS.map((scenario) => {
            const isSelected = mode === 'demo' && activeDemoId === scenario.id;
            return (
              <button
                key={scenario.id}
                type="button"
                onClick={() => onLoadDemoScenario(scenario.id)}
                className={`min-h-[44px] text-left p-3 rounded-lg border transition-colors flex items-center gap-3 cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-950/35 border-cyan-500/80'
                    : 'bg-[#0B0F17] border-slate-800 hover:border-slate-700'
                }`}
              >
                <img
                  src={scenario.imageUrl}
                  alt={scenario.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-md object-cover border border-slate-700 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-medium text-slate-100">
                    <Play className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span className="truncate">{scenario.name}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                    {scenario.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Material Presets + Physical Limits */}
      <div className="bg-[#0F141F] border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col gap-4">
        <div>
          <label
            htmlFor="inspection-title"
            className="block text-xs font-medium text-slate-300 mb-1.5"
          >
            Inspection Label
          </label>
          <input
            id="inspection-title"
            type="text"
            value={inspectionTitle}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="e.g., Foyer Porcelain Tile Section B"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[#07090E] border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div>
          <div className="text-xs font-medium text-slate-300 mb-2">
            Material Preset (Tuned Band Weighting)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {MATERIAL_PRESETS.map((preset) => {
              const active = preset.id === materialId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onMaterialChange(preset.id)}
                  className={`min-h-[44px] p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-950/35 border-cyan-500/80'
                      : 'bg-[#07090E] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="text-sm font-medium text-slate-100">
                    {preset.name}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 truncate">
                    {preset.subtitle}
                  </div>
                  <div className="text-[11px] font-mono text-cyan-400/90 mt-1.5 tabular-nums">
                    Lo {preset.lowBandHz[0]}–{preset.lowBandHz[1]} Hz · Hi {preset.highBandHz[0]}–{preset.highBandHz[1]} Hz
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Physical Limits Guidance */}
        <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3.5 flex items-start gap-3">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-300 leading-relaxed space-y-1">
            <p>
              <span className="font-medium text-slate-100">Tap Technique: </span>
              {selectedPreset.tapGuidance}
            </p>
            <p className="text-slate-400">
              <span className="font-medium text-amber-300">Physical Limits: </span>
              {selectedPreset.physicalLimitsNote}
            </p>
          </div>
        </div>
      </div>

      {/* Surface Photo + Grid Resolution */}
      <div className="bg-[#0F141F] border border-slate-800 rounded-xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        <div className="flex flex-col gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Target Surface Photo
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Optional but recommended for spatial grid alignment and AI visual review.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <label className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap">
              <Camera className="w-4 h-4 text-cyan-400" />
              Take Photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileSelect}
                className="sr-only"
              />
            </label>

            <label className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap">
              <Upload className="w-4 h-4 text-slate-300" />
              Upload Image
              <input
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="sr-only"
              />
            </label>

            {imageUrl && (
              <button
                type="button"
                onClick={() => onImageChange(null)}
                className="min-h-[44px] px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>

          {uploadError && (
            <p className="text-xs text-rose-400">{uploadError}</p>
          )}

          <div>
            <div className="text-xs font-medium text-slate-300 mb-2">
              Grid Resolution
            </div>
            <div className="grid grid-cols-4 gap-2">
              {([2, 3, 4, 5] as GridSize[]).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => onGridSizeChange(size)}
                  className={`min-h-[44px] rounded-lg font-mono text-xs font-semibold border transition-colors cursor-pointer ${
                    gridSize === size
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                      : 'bg-[#07090E] text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {size}×{size}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Surface Photo Preview */}
        <div className="aspect-square w-full max-w-[260px] mx-auto md:ml-auto md:mr-0 rounded-lg overflow-hidden border border-slate-800 bg-[#07090E] relative">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt="Target inspection surface"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
              <span className="font-mono text-xs text-slate-400">
                {gridSize}×{gridSize} Grid Canvas
              </span>
              <span className="text-[11px] text-slate-500 mt-1">
                Using neutral coordinate grid (no photo attached)
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Primary Action */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onNext}
          className="min-h-[48px] w-full sm:w-auto px-6 py-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
        >
          Continue to Baseline Calibration
        </button>
      </div>
    </div>
  );
}
