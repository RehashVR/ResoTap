import type {
  BaselineStats,
  CellDeltas,
  CellStatus,
  MaterialPreset,
  TapQualityStatus,
  TapReading,
} from '../types/inspection';

const EPSILON = 1e-12;

/**
 * In-place iterative Radix-2 Cooley-Tukey FFT.
 * Requires `real.length === imag.length` to be a power of 2.
 */
function fftInPlace(real: Float32Array, imag: Float32Array): void {
  const n = real.length;
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
      const ti = imag[i];
      imag[i] = imag[j];
      imag[j] = ti;
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  for (let size = 2; size <= n; size <<= 1) {
    const halfSize = size >> 1;
    const angleStep = (-2 * Math.PI) / size;
    const wTempReal = Math.cos(angleStep);
    const wTempImag = Math.sin(angleStep);

    for (let i = 0; i < n; i += size) {
      let wReal = 1;
      let wImag = 0;
      for (let k = 0; k < halfSize; k++) {
        const evenIdx = i + k;
        const oddIdx = evenIdx + halfSize;
        const oddReal = real[oddIdx] * wReal - imag[oddIdx] * wImag;
        const oddImag = real[oddIdx] * wImag + imag[oddIdx] * wReal;

        real[oddIdx] = real[evenIdx] - oddReal;
        imag[oddIdx] = imag[evenIdx] - oddImag;
        real[evenIdx] += oddReal;
        imag[evenIdx] += oddImag;

        const nextWReal = wReal * wTempReal - wImag * wTempImag;
        wImag = wReal * wTempImag + wImag * wTempReal;
        wReal = nextWReal;
      }
    }
  }
}

function nextPowerOf2(value: number): number {
  let p = 1;
  while (p < value) p <<= 1;
  return p;
}

export function ampToDbfs(amp: number): number {
  return 20 * Math.log10(Math.max(amp, 1e-6));
}

/**
 * Extracts acoustic NDT telemetry from a 150ms post-impact PCM slice.
 */
export function analyzeTapWindow(
  samples: Float32Array,
  sampleRate: number,
  ambientDbfs: number,
  preset: MaterialPreset
): TapReading {
  const nSamples = samples.length;

  // Remove DC offset and measure peak amplitude + clipping
  let mean = 0;
  for (let i = 0; i < nSamples; i++) mean += samples[i];
  mean /= Math.max(1, nSamples);

  const centered = new Float32Array(nSamples);
  let peakAmp = 0;
  let peakIndex = 0;
  for (let i = 0; i < nSamples; i++) {
    const v = samples[i] - mean;
    centered[i] = v;
    const abs = Math.abs(v);
    if (abs > peakAmp) {
      peakAmp = abs;
      peakIndex = i;
    }
  }

  const peakDbfs = ampToDbfs(peakAmp);
  const snrDb = Math.max(0, peakDbfs - ambientDbfs);

  // Measure ring-down decay duration (-20 dB below peak RMS window, ~4ms steps)
  const stepSamples = Math.max(32, Math.floor(sampleRate * 0.004));
  const envFrames: number[] = [];
  for (let start = peakIndex; start < nSamples; start += stepSamples) {
    let sumSq = 0;
    const end = Math.min(nSamples, start + stepSamples);
    for (let k = start; k < end; k++) {
      sumSq += centered[k] * centered[k];
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    envFrames.push(rms);
  }

  const peakEnv = envFrames.length > 0 ? Math.max(...envFrames.slice(0, 3)) : peakAmp;
  const decayThreshold = peakEnv * 0.1; // -20 dB amplitude drop
  let decaySteps = envFrames.length;
  for (let i = 1; i < envFrames.length; i++) {
    if (envFrames[i] <= decayThreshold) {
      // Linear interpolation for smooth sub-frame ms precision
      const prev = envFrames[i - 1];
      const curr = envFrames[i];
      const frac = prev > curr ? (prev - decayThreshold) / (prev - curr) : 0;
      decaySteps = i - 1 + Math.max(0, Math.min(1, frac));
      break;
    }
  }
  const decayMs = Math.max(6, Math.min(160, (decaySteps * stepSamples * 1000) / sampleRate));

  // Detect double-strike: secondary spike > 60% of peak occurring > 24ms after primary impact
  const doubleStrikeMinStep = Math.floor((0.024 * sampleRate) / stepSamples);
  let hasDoubleStrike = false;
  if (envFrames.length > doubleStrikeMinStep + 2) {
    let localMin = peakEnv;
    for (let i = 1; i < envFrames.length; i++) {
      if (i < doubleStrikeMinStep) {
        if (envFrames[i] < localMin) localMin = envFrames[i];
      } else if (envFrames[i] > localMin * 2.4 && envFrames[i] > peakEnv * 0.58) {
        hasDoubleStrike = true;
        break;
      }
    }
  }

  // Downsample 64-point waveform envelope for crisp UI oscilloscope preview
  const waveformSnippet: number[] = [];
  const snippetPoints = 64;
  const chunk = Math.max(1, Math.floor(nSamples / snippetPoints));
  for (let i = 0; i < snippetPoints; i++) {
    const start = i * chunk;
    const end = Math.min(nSamples, start + chunk);
    let maxAbs = 0;
    for (let k = start; k < end; k++) {
      const a = Math.abs(centered[k]);
      if (a > maxAbs) maxAbs = a;
    }
    waveformSnippet.push(Math.min(1, peakAmp > 0 ? maxAbs / peakAmp : 0));
  }

  // Zero-padded Hann-windowed FFT
  const fftSize = Math.max(4096, nextPowerOf2(nSamples));
  const real = new Float32Array(fftSize);
  const imag = new Float32Array(fftSize);

  for (let i = 0; i < nSamples; i++) {
    const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / Math.max(1, nSamples - 1)));
    real[i] = centered[i] * hann;
  }

  fftInPlace(real, imag);

  const nyquistBins = fftSize >> 1;
  const binHz = sampleRate / fftSize;
  const magnitudes = new Float32Array(nyquistBins);

  const minAnalysisBin = Math.max(1, Math.floor(120 / binHz));
  const maxAnalysisBin = Math.min(nyquistBins - 1, Math.floor(10000 / binHz));

  let maxMag = 0;
  let maxMagBin = minAnalysisBin;
  let weightedFreqSum = 0;
  let magSum = 0;

  let lowBandEnergy = 0;
  let highBandEnergy = 0;

  for (let b = minAnalysisBin; b <= maxAnalysisBin; b++) {
    const mag = Math.hypot(real[b], imag[b]);
    magnitudes[b] = mag;
    const freq = b * binHz;

    if (mag > maxMag) {
      maxMag = mag;
      maxMagBin = b;
    }

    weightedFreqSum += freq * mag;
    magSum += mag;

    const power = mag * mag;
    if (freq >= preset.lowBandHz[0] && freq <= preset.lowBandHz[1]) {
      lowBandEnergy += power;
    }
    if (freq >= preset.highBandHz[0] && freq <= preset.highBandHz[1]) {
      highBandEnergy += power;
    }
  }

  // Parabolic interpolation around peak bin
  let peakHz = maxMagBin * binHz;
  if (maxMagBin > minAnalysisBin && maxMagBin < maxAnalysisBin) {
    const alpha = magnitudes[maxMagBin - 1];
    const beta = magnitudes[maxMagBin];
    const gamma = magnitudes[maxMagBin + 1];
    const denom = alpha - 2 * beta + gamma;
    if (Math.abs(denom) > EPSILON) {
      const p = (0.5 * (alpha - gamma)) / denom;
      peakHz = (maxMagBin + Math.max(-0.5, Math.min(0.5, p))) * binHz;
    }
  }

  const centroidHz = magSum > EPSILON ? weightedFreqSum / magSum : peakHz;
  const bandRatio = highBandEnergy / (lowBandEnergy + EPSILON);

  // Build 24 log-spaced spectrum bars from 150 Hz to 8,000 Hz
  const numBars = 24;
  const fMin = 150;
  const fMax = 8000;
  const spectrumBins: number[] = [];
  for (let i = 0; i < numBars; i++) {
    const f0 = fMin * Math.pow(fMax / fMin, i / numBars);
    const f1 = fMin * Math.pow(fMax / fMin, (i + 1) / numBars);
    const b0 = Math.max(minAnalysisBin, Math.floor(f0 / binHz));
    const b1 = Math.min(maxAnalysisBin, Math.ceil(f1 / binHz));
    let binPeak = 0;
    for (let b = b0; b <= b1; b++) {
      if (magnitudes[b] > binPeak) binPeak = magnitudes[b];
    }
    // Log compression for crisp visual dynamic range
    const norm = maxMag > EPSILON ? Math.log10(1 + (9 * binPeak) / maxMag) : 0;
    spectrumBins.push(Math.max(0.04, Math.min(1, norm)));
  }

  let qualityStatus: TapQualityStatus = 'valid';
  let qualityReason: string | undefined;

  if (peakAmp >= 0.985) {
    qualityStatus = 'clipped';
    qualityReason = 'Input clipped (> -0.1 dBFS). Tap slightly softer or move mic 5 cm back.';
  } else if (snrDb < 11) {
    qualityStatus = 'low_snr';
    qualityReason = `Low SNR (${snrDb.toFixed(1)} dB). Background noise is too close to tap impulse.`;
  } else if (hasDoubleStrike) {
    qualityStatus = 'double_strike';
    qualityReason = 'Double bounce detected. Use a single crisp tap and lift striker cleanly.';
  }

  return {
    id: `tap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    peakHz: Math.round(peakHz),
    centroidHz: Math.round(centroidHz),
    bandRatio: Number(Math.min(25, bandRatio).toFixed(2)),
    decayMs: Number(decayMs.toFixed(1)),
    peakDbfs: Number(peakDbfs.toFixed(1)),
    ambientDbfs: Number(ambientDbfs.toFixed(1)),
    snrDb: Number(snrDb.toFixed(1)),
    spectrumBins,
    waveformSnippet,
    qualityStatus,
    qualityReason,
  };
}

function coeffOfVariation(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (Math.abs(mean) < EPSILON) return 0;
  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return (Math.sqrt(variance) / Math.abs(mean)) * 100;
}

export function computeBaselineStats(taps: TapReading[]): BaselineStats {
  const count = Math.max(1, taps.length);
  const meanPeakHz = taps.reduce((s, t) => s + t.peakHz, 0) / count;
  const meanCentroidHz = taps.reduce((s, t) => s + t.centroidHz, 0) / count;
  const meanBandRatio = taps.reduce((s, t) => s + t.bandRatio, 0) / count;
  const meanDecayMs = taps.reduce((s, t) => s + t.decayMs, 0) / count;

  const cvCentroid = coeffOfVariation(taps.map((t) => t.centroidHz));
  const cvDecay = coeffOfVariation(taps.map((t) => t.decayMs));
  const spreadPct = Number(((cvCentroid + cvDecay) / 2).toFixed(1));

  return {
    taps,
    meanPeakHz: Math.round(meanPeakHz),
    meanCentroidHz: Math.round(meanCentroidHz),
    meanBandRatio: Number(meanBandRatio.toFixed(2)),
    meanDecayMs: Number(meanDecayMs.toFixed(1)),
    spreadPct,
    calibratedAt: Date.now(),
  };
}

/**
 * Scores a test tap against calibrated solid baseline using MaterialPreset weights.
 * Downward shifts in centroid, peak frequency, high-to-low band ratio, and ring-down
 * decay duration signify higher likelihood of subsurface void or delamination.
 */
export function scoreTapAgainstBaseline(
  reading: TapReading,
  baseline: BaselineStats,
  preset: MaterialPreset
): { status: CellStatus; anomalyScore: number; deltas: CellDeltas } {
  const centroidShiftPct =
    ((reading.centroidHz - baseline.meanCentroidHz) / Math.max(1, baseline.meanCentroidHz)) * 100;
  const peakShiftPct =
    ((reading.peakHz - baseline.meanPeakHz) / Math.max(1, baseline.meanPeakHz)) * 100;
  const bandRatioDeltaPct =
    ((reading.bandRatio - baseline.meanBandRatio) / Math.max(0.05, baseline.meanBandRatio)) * 100;
  const decayDeltaPct =
    ((reading.decayMs - baseline.meanDecayMs) / Math.max(1, baseline.meanDecayMs)) * 100;

  const deltas: CellDeltas = {
    centroidShiftPct: Number(centroidShiftPct.toFixed(1)),
    peakShiftPct: Number(peakShiftPct.toFixed(1)),
    bandRatioDeltaPct: Number(bandRatioDeltaPct.toFixed(1)),
    decayDeltaPct: Number(decayDeltaPct.toFixed(1)),
  };

  if (reading.qualityStatus !== 'valid') {
    return {
      status: 'retest',
      anomalyScore: 0,
      deltas,
    };
  }

  // Emphasize downward (dull / damped) shifts; moderate penalty for extreme upward stiffness shifts
  const centroidLoss = centroidShiftPct < 0 ? Math.min(100, (-centroidShiftPct / 45) * 100) : Math.min(30, (centroidShiftPct / 80) * 100);
  const peakLoss = peakShiftPct < 0 ? Math.min(100, (-peakShiftPct / 50) * 100) : Math.min(25, (peakShiftPct / 85) * 100);
  const bandLoss = bandRatioDeltaPct < 0 ? Math.min(100, (-bandRatioDeltaPct / 65) * 100) : 0;
  const decayLoss = decayDeltaPct < 0 ? Math.min(100, (-decayDeltaPct / 55) * 100) : Math.min(25, (decayDeltaPct / 90) * 100);

  const weighted =
    centroidLoss * preset.weights.centroid +
    peakLoss * preset.weights.peak +
    bandLoss * preset.weights.bandRatio +
    decayLoss * preset.weights.decay;

  const anomalyScore = Math.max(0, Math.min(100, Math.round(weighted)));

  let status: CellStatus = 'nominal';
  if (anomalyScore >= 54) {
    status = 'critical';
  } else if (anomalyScore >= 24) {
    status = 'mild';
  }

  return {
    status,
    anomalyScore,
    deltas,
  };
}
