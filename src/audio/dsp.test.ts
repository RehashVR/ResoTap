import { describe, expect, it } from 'vitest';
import { analyzeTapWindow } from './dsp';
import type { MaterialPreset } from '../types/inspection';

const SAMPLE_RATE = 48000;
const DURATION_SEC = 0.15;

const PRESET: MaterialPreset = {
  id: 'aerospace-composite',
  name: 'Aerospace Composite',
  subtitle: 'CFRP / Honeycomb Sandwich Skin',
  lowBandHz: [220, 1300],
  highBandHz: [1800, 6800],
  weights: { centroid: 0.30, peak: 0.20, bandRatio: 0.30, decay: 0.20 },
  tapGuidance: '',
  physicalLimitsNote: '',
};

function decayingTone(
  freqHz: number,
  tauSec: number,
  amp = 0.5,
  sampleRate = SAMPLE_RATE,
  durationSec = DURATION_SEC,
): Float32Array {
  const length = Math.floor(sampleRate * durationSec);
  const buffer = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    buffer[i] = amp * Math.exp(-t / tauSec) * Math.sin(2 * Math.PI * freqHz * t);
  }
  return buffer;
}

function multiTone(modes: { freqHz: number; tauSec: number; amp: number }[]): Float32Array {
  const length = Math.floor(SAMPLE_RATE * DURATION_SEC);
  const buffer = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    let sample = 0;
    for (const mode of modes) {
      sample += mode.amp * Math.exp(-t / mode.tauSec) * Math.sin(2 * Math.PI * mode.freqHz * t);
    }
    buffer[i] = Math.max(-0.92, Math.min(0.92, sample));
  }
  return buffer;
}

function analyze(buffer: Float32Array) {
  return analyzeTapWindow(buffer, SAMPLE_RATE, -54, PRESET);
}

describe('analyzeTapWindow', () => {
  it('detects the peak frequency of a decaying tone', () => {
    const reading = analyze(decayingTone(3420, 0.026));
    expect(reading.qualityStatus).toBe('valid');
    expect(Math.abs(reading.peakHz - 3420)).toBeLessThan(150);
  });

  it('places the spectral centroid between the dominant modal frequencies', () => {
    const reading = analyze(multiTone([{ freqHz: 980, tauSec: 0.020, amp: 0.32 }, { freqHz: 3420, tauSec: 0.026, amp: 0.44 }]));
    expect(reading.qualityStatus).toBe('valid');
    expect(reading.centroidHz).toBeGreaterThan(2000);
    expect(reading.centroidHz).toBeLessThan(2800);
  });

  it('reports a high Hi/Lo band ratio for high-band energy and low for low-band energy', () => {
    const highBand = analyze(decayingTone(3420, 0.026)); // inside [1800, 6800]
    const lowBand = analyze(decayingTone(800, 0.026)); // inside [220, 1300]
    expect(highBand.bandRatio).toBeGreaterThan(10);
    expect(lowBand.bandRatio).toBeLessThan(1);
    expect(highBand.bandRatio).toBeGreaterThan(lowBand.bandRatio);
  });

  it('measures ring-down decay duration proportional to the modal decay time constant', () => {
    const fast = analyze(decayingTone(3000, 0.011)); // tau = 11 ms -> ~25 ms to -20 dB
    const slow = analyze(decayingTone(3000, 0.026)); // tau = 26 ms -> ~60 ms to -20 dB
    expect(fast.decayMs).toBeGreaterThan(0);
    expect(slow.decayMs).toBeGreaterThan(fast.decayMs);
    expect(slow.decayMs).toBeGreaterThan(40);
    expect(slow.decayMs).toBeLessThan(90);
  });
});
