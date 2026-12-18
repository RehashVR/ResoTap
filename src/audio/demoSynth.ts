import { analyzeTapWindow } from './dsp';
import type {
  CellFaultProfile,
  MaterialPreset,
  MaterialPresetId,
  TapReading,
} from '../types/inspection';

let sharedDemoAudioCtx: AudioContext | null = null;

function getDemoAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedDemoAudioCtx) {
    sharedDemoAudioCtx = new Ctor();
  }
  if (sharedDemoAudioCtx.state === 'suspended') {
    void sharedDemoAudioCtx.resume();
  }
  return sharedDemoAudioCtx;
}

interface ModalParams {
  modes: { freq: number; amp: number; tauSec: number }[];
  noiseAmp: number;
}

function getModalParams(materialId: MaterialPresetId, profile: CellFaultProfile): ModalParams {
  // Subtle natural variation per strike so repeated taps feel physically alive
  const jitter = () => 0.96 + Math.random() * 0.08;

  if (materialId === 'aerospace-composite') {
    if (profile === 'solid') {
      return {
        modes: [
          { freq: 3420 * jitter(), amp: 0.44, tauSec: 0.026 },
          { freq: 2180 * jitter(), amp: 0.34, tauSec: 0.032 },
          { freq: 4950 * jitter(), amp: 0.24, tauSec: 0.018 },
          { freq: 780 * jitter(), amp: 0.09, tauSec: 0.022 },
        ],
        noiseAmp: 0.008,
      };
    }
    if (profile === 'mild') {
      return {
        modes: [
          { freq: 1940 * jitter(), amp: 0.34, tauSec: 0.018 },
          { freq: 980 * jitter(), amp: 0.32, tauSec: 0.020 },
          { freq: 2950 * jitter(), amp: 0.14, tauSec: 0.011 },
        ],
        noiseAmp: 0.010,
      };
    }
    // hollow / disbond
    return {
      modes: [
        { freq: 540 * jitter(), amp: 0.48, tauSec: 0.011 },
        { freq: 890 * jitter(), amp: 0.28, tauSec: 0.010 },
        { freq: 1420 * jitter(), amp: 0.08, tauSec: 0.007 },
      ],
      noiseAmp: 0.012,
    };
  }

  // Default & tile-flooring / stone / plaster / auto / wood profiles
  if (profile === 'solid') {
    return {
      modes: [
        { freq: 2960 * jitter(), amp: 0.44, tauSec: 0.034 },
        { freq: 4120 * jitter(), amp: 0.30, tauSec: 0.024 },
        { freq: 1850 * jitter(), amp: 0.20, tauSec: 0.038 },
        { freq: 640 * jitter(), amp: 0.08, tauSec: 0.025 },
      ],
      noiseAmp: 0.007,
    };
  }
  if (profile === 'mild') {
    return {
      modes: [
        { freq: 1580 * jitter(), amp: 0.35, tauSec: 0.022 },
        { freq: 820 * jitter(), amp: 0.32, tauSec: 0.024 },
        { freq: 2480 * jitter(), amp: 0.16, tauSec: 0.014 },
      ],
      noiseAmp: 0.009,
    };
  }
  // hollow pocket
  return {
    modes: [
      { freq: 460 * jitter(), amp: 0.52, tauSec: 0.012 },
      { freq: 760 * jitter(), amp: 0.29, tauSec: 0.011 },
      { freq: 1210 * jitter(), amp: 0.07, tauSec: 0.008 },
    ],
    noiseAmp: 0.011,
  };
}

/**
 * Synthesizes an audible modal coin-tap sound AND generates the exact 150ms PCM buffer
 * analyzed by the real DSP engine (`analyzeTapWindow`).
 */
export function synthesizeAndAnalyzeDemoTap(
  preset: MaterialPreset,
  profile: CellFaultProfile,
  audible = true
): TapReading {
  const sampleRate = 48000;
  const durationSec = 0.15;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = new Float32Array(length);
  const params = getModalParams(preset.id, profile);

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    // Fast 0.4ms mechanical impact transient attack
    const attack = 1 - Math.exp(-t / 0.00035);
    let sample = 0;
    for (const mode of params.modes) {
      sample += mode.amp * Math.exp(-t / mode.tauSec) * Math.sin(2 * Math.PI * mode.freq * t);
    }
    // Brief initial contact transient click + subtle room noise floor
    const click = Math.exp(-t / 0.0012) * (Math.random() * 2 - 1) * 0.16;
    const room = (Math.random() * 2 - 1) * params.noiseAmp;
    buffer[i] = Math.max(-0.92, Math.min(0.92, attack * sample + click + room));
  }

  if (audible) {
    playPcmTap(buffer, sampleRate);
  }

  return analyzeTapWindow(buffer, sampleRate, -54.0, preset);
}

function playPcmTap(pcm: Float32Array, sampleRate: number): void {
  const ctx = getDemoAudioContext();
  if (!ctx) return;
  try {
    const audioBuf = ctx.createBuffer(1, pcm.length, sampleRate);
    audioBuf.getChannelData(0).set(pcm);
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = 0.65;
    src.buffer = audioBuf;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  } catch {
    // Ignore autoplay blocks gracefully
  }
}

/**
 * Subtle tactile audio + haptic confirmation cue when a real microphone tap is logged.
 */
export function playTapConfirmation(kind: 'solid' | 'mild' | 'critical' | 'retest'): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(kind === 'critical' ? [20, 30, 20] : 14);
    } catch {
      // Ignore vibration permission errors
    }
  }
}
