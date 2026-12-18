import { useCallback, useEffect, useRef, useState } from 'react';
import { ampToDbfs, analyzeTapWindow } from './dsp';
import type { MaterialPreset, TapReading } from '../types/inspection';

interface UseAcousticCaptureOptions {
  preset: MaterialPreset;
  thresholdDb: number; // dB above tracked ambient floor (e.g. 12..32 dB)
  enabled: boolean; // true only when mic mode is active & armed
  onTapCaptured: (reading: TapReading) => void;
}

export interface LiveTelemetryState {
  micStatus: 'idle' | 'requesting' | 'active' | 'denied' | 'unsupported';
  micError: string | null;
  ambientDbfs: number;
  liveLevelDbfs: number;
  gateThresholdDbfs: number;
  gateOpen: boolean;
  liveWaveform: number[];
  liveSpectrum: number[];
}

const PRE_TRIGGER_MS = 12;
const POST_TRIGGER_MS = 150;
const REFRACTORY_MS = 360;

export function useAcousticCapture({
  preset,
  thresholdDb,
  enabled,
  onTapCaptured,
}: UseAcousticCaptureOptions) {
  const [telemetry, setTelemetry] = useState<LiveTelemetryState>({
    micStatus: 'idle',
    micError: null,
    ambientDbfs: -58,
    liveLevelDbfs: -58,
    gateThresholdDbfs: -40,
    gateOpen: false,
    liveWaveform: new Array(48).fill(0.05),
    liveSpectrum: new Array(24).fill(0.06),
  });

  const presetRef = useRef(preset);
  presetRef.current = preset;

  const thresholdDbRef = useRef(thresholdDb);
  thresholdDbRef.current = thresholdDb;

  const onTapRef = useRef(onTapCaptured);
  onTapRef.current = onTapCaptured;

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);

  const stopMic = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // noop
      }
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (ctxRef.current) {
      void ctxRef.current.close();
      ctxRef.current = null;
    }
    setTelemetry((prev) => ({
      ...prev,
      micStatus: 'idle',
      gateOpen: false,
    }));
  }, []);

  const pushSimulatedVisualPulse = useCallback((reading: TapReading) => {
    setTelemetry((prev) => ({
      ...prev,
      ambientDbfs: reading.ambientDbfs,
      liveLevelDbfs: reading.peakDbfs,
      gateThresholdDbfs: Number((reading.ambientDbfs + thresholdDbRef.current).toFixed(1)),
      gateOpen: true,
      liveWaveform: reading.waveformSnippet.slice(0, 48),
      liveSpectrum: reading.spectrumBins,
    }));
    window.setTimeout(() => {
      setTelemetry((prev) => ({
        ...prev,
        gateOpen: false,
        liveLevelDbfs: prev.ambientDbfs,
        liveWaveform: new Array(48).fill(0.05),
      }));
    }, 240);
  }, []);

  useEffect(() => {
    if (!enabled) {
      stopMic();
      return;
    }

    let cancelled = false;

    async function start() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setTelemetry((prev) => ({
          ...prev,
          micStatus: 'unsupported',
          micError: 'Browser microphone capture is unavailable in this context. Use Demo Mode or HTTPS.',
        }));
        return;
      }

      setTelemetry((prev) => ({ ...prev, micStatus: 'requesting', micError: null }));

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        ctxRef.current = ctx;

        if (ctx.state === 'suspended') {
          await ctx.resume();
        }

        const sampleRate = ctx.sampleRate;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.45;

        const processor = ctx.createScriptProcessor(1024, 1, 1);
        processorRef.current = processor;

        // Silent output sink so ScriptProcessorNode fires reliably without acoustic feedback
        const silentGain = ctx.createGain();
        silentGain.gain.value = 0;

        source.connect(analyser);
        source.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(ctx.destination);

        const preSamples = Math.floor((PRE_TRIGGER_MS / 1000) * sampleRate);
        const postSamples = Math.floor((POST_TRIGGER_MS / 1000) * sampleRate);
        const totalWindowSamples = preSamples + postSamples;
        const ringCapacity = Math.max(4096, preSamples * 3);
        const ringBuffer = new Float32Array(ringCapacity);
        let ringWriteIdx = 0;

        let captureBuffer: Float32Array | null = null;
        let captureWriteIdx = 0;
        let ambientDbfs = -56;
        let lastTriggerTime = 0;
        let lastLevelDbfs = -56;

        processor.onaudioprocess = (event) => {
          const input = event.inputBuffer.getChannelData(0);
          const now = performance.now();

          let blockPeak = 0;
          let sumSq = 0;
          for (let i = 0; i < input.length; i++) {
            const s = input[i];
            const abs = Math.abs(s);
            if (abs > blockPeak) blockPeak = abs;
            sumSq += s * s;

            // Update circular pre-trigger ring buffer
            ringBuffer[ringWriteIdx] = s;
            ringWriteIdx = (ringWriteIdx + 1) % ringCapacity;

            if (captureBuffer) {
              captureBuffer[captureWriteIdx++] = s;
              if (captureWriteIdx >= totalWindowSamples) {
                const finished = captureBuffer;
                captureBuffer = null;
                captureWriteIdx = 0;
                const reading = analyzeTapWindow(
                  finished,
                  sampleRate,
                  ambientDbfs,
                  presetRef.current
                );
                onTapRef.current(reading);
              }
            } else {
              // Check transient trigger if refractory elapsed
              const thresholdLinear = Math.pow(
                10,
                Math.max(-44, ambientDbfs + thresholdDbRef.current) / 20
              );
              if (
                abs >= thresholdLinear &&
                abs >= 0.015 &&
                now - lastTriggerTime >= REFRACTORY_MS
              ) {
                lastTriggerTime = now;
                captureBuffer = new Float32Array(totalWindowSamples);
                // Copy pre-trigger history
                let readStart = (ringWriteIdx - preSamples + ringCapacity) % ringCapacity;
                for (let p = 0; p < preSamples; p++) {
                  captureBuffer[p] = ringBuffer[(readStart + p) % ringCapacity];
                }
                captureWriteIdx = preSamples;
              }
            }
          }

          const blockRms = Math.sqrt(sumSq / Math.max(1, input.length));
          const blockRmsDb = Math.max(-85, ampToDbfs(blockRms));
          lastLevelDbfs = Math.max(-85, ampToDbfs(blockPeak));

          // Update running ambient noise floor only when not actively capturing an impulse
          if (!captureBuffer && now - lastTriggerTime > REFRACTORY_MS) {
            if (blockRmsDb < ambientDbfs + 8) {
              ambientDbfs = ambientDbfs * 0.92 + blockRmsDb * 0.08;
            }
          }
        };

        const timeData = new Float32Array(analyser.fftSize);
        const freqData = new Uint8Array(analyser.frequencyBinCount);
        let lastUiUpdate = 0;

        const renderLoop = (ts: number) => {
          if (cancelled) return;
          if (ts - lastUiUpdate >= 45) {
            lastUiUpdate = ts;
            analyser.getFloatTimeDomainData(timeData);
            analyser.getByteFrequencyData(freqData);

            // 48-point live waveform
            const wave: number[] = [];
            const step = Math.floor(timeData.length / 48);
            for (let i = 0; i < 48; i++) {
              let peak = 0;
              for (let k = 0; k < step; k++) {
                const v = Math.abs(timeData[i * step + k]);
                if (v > peak) peak = v;
              }
              wave.push(Math.min(1, peak * 3.5));
            }

            // 24-bar live spectrum (150 Hz - 8000 Hz)
            const binHz = sampleRate / analyser.fftSize;
            const spec: number[] = [];
            for (let i = 0; i < 24; i++) {
              const f0 = 150 * Math.pow(8000 / 150, i / 24);
              const f1 = 150 * Math.pow(8000 / 150, (i + 1) / 24);
              const b0 = Math.max(1, Math.floor(f0 / binHz));
              const b1 = Math.min(freqData.length - 1, Math.ceil(f1 / binHz));
              let m = 0;
              for (let b = b0; b <= b1; b++) {
                if (freqData[b] > m) m = freqData[b];
              }
              spec.push(Math.max(0.05, m / 255));
            }

            const gateThresholdDbfs = Math.max(-44, ambientDbfs + thresholdDbRef.current);
            setTelemetry({
              micStatus: 'active',
              micError: null,
              ambientDbfs: Number(ambientDbfs.toFixed(1)),
              liveLevelDbfs: Number(lastLevelDbfs.toFixed(1)),
              gateThresholdDbfs: Number(gateThresholdDbfs.toFixed(1)),
              gateOpen: lastLevelDbfs >= gateThresholdDbfs,
              liveWaveform: wave,
              liveSpectrum: spec,
            });
          }
          rafRef.current = requestAnimationFrame(renderLoop);
        };

        rafRef.current = requestAnimationFrame(renderLoop);
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Microphone permission was denied or unavailable.';
        setTelemetry((prev) => ({
          ...prev,
          micStatus: 'denied',
          micError: message,
        }));
      }
    }

    void start();

    return () => {
      cancelled = true;
      stopMic();
    };
  }, [enabled, stopMic]);

  return {
    telemetry,
    stopMic,
    pushSimulatedVisualPulse,
  };
}
