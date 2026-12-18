# ResoTap — Acoustic Coin-Tap NDT Inspection Platform

ResoTap brings aerospace coin-tap Non-Destructive Testing (NDT) to everyday surfaces using a device microphone, real-time client-side Web Audio DSP, an interactive surface photo heatmap, and a server-side Gemini inspection summary. Users follow a guided 4-step workflow supported by a live acoustic telemetry bar, local browser inspection history, printable PDF/JSON exports, and an audible Demo Mode.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> All core product preferences were confirmed during discovery and are incorporated directly into this architecture.

- **Confirmed Decision — Local Persistence & Export**: Completed inspections are saved in local browser storage (`localStorage`) with full support for clean print-to-PDF dossiers and downloadable JSON telemetry bundles.
- **Confirmed Decision — Guided 4-Step Workflow**: The interface follows a 4-stage sequence (*1. Surface & Preset → 2. Baseline Calibration → 3. Grid Scan → 4. Inspection Report*) paired with a compact live acoustic telemetry bar and an accessible History drawer.
- **Confirmed Decision — Audible & Metric Demo Mode**: Built-in Demo Mode includes two pre-loaded scenarios (*Ceramic Tile Hollow Pocket* and *Composite Wing Disbond*) that synthesize realistic crisp vs. dull/hollow tap audio via Web Audio alongside authentic FFT, centroid, band-ratio, and ring-down decay signatures.

---

## 1. Overview & Core Concept

- **What It Does**: Captures acoustic impulse responses from coin or striker taps on physical surfaces, computes objective frequency and damping deltas in the browser, maps structural anomalies across a configurable photo grid, and sends structured acoustic deltas plus the annotated grid image to a backend Gemini endpoint for plain-English engineering risk analysis.
- **Target Audience / Persona**: Field inspectors, home renovators checking tile bonding or plaster delamination, composite technicians, automotive body evaluators, and technical reviewers exploring acoustic NDT via Demo Mode.
- **Key Value**: Replaces subjective ear-listening with repeatable, baseline-calibrated acoustic telemetry—without requiring specialized hardware or guessing raw audio waveforms with an LLM.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Step 1 — Surface & Material Setup**:
   - Select a Material Preset (*Aerospace Composite*, *Tile / Flooring*, *Auto Body Panel*, *Plaster / Concrete*, or *Wood*). Each preset displays inline physical-limits guidance (e.g., thicker outer skins attenuate void contrast; entrapped moisture and delamination can produce overlapping damped signatures).
   - Capture a photo with the device camera or upload an image of the target object, then pick the inspection grid resolution (`2×2`, `3×3`, `4×4`, or `5×5`).
   - Alternatively, click **Demo Mode** to load the *Hollow Tile Pocket* or *Composite Wing Disbond* scenario with high-resolution reference imagery and ready-to-tap synthetic acoustic profiles.
2. **Step 2 — Calibrate Good Baseline**:
   - Arm the microphone (with raw audio constraints: echo cancellation, noise suppression, and auto-gain disabled) or use Demo Mode's "Solid Reference Tap" trigger.
   - Record 3 consistent taps on a known-solid area. The live waveform and mini-FFT spectrum bar confirm each transient capture.
   - Outlying or noisy taps (low SNR, clipping, or high variance) are flagged immediately for a single-tap retry before locking the baseline reference vector.
3. **Step 3 — Interactive Grid Scan**:
   - The target photo renders inside the primary stage with an overlaid interactive grid. Cells progress sequentially (`A1 → A2 → ...`) or can be tapped manually for targeted inspection or re-recording.
   - Each valid tap plays subtle confirmation feedback, computes normalized spectral shift + damping delta against the calibrated baseline, and colors the cell (`Nominal`, `Mild Shift`, or `Dull Shift / Void`) with explicit text/numeric delta readouts.
   - Inconsistent or low-SNR taps prompt a re-record badge on that cell without distorting the heatmap.
4. **Step 4 — Inspection Report, History & Export**:
   - Add optional inspector field notes and generate the Gemini Inspection Summary via the backend API.
   - Review structured output: overall assessment, signal-quality confidence rating, mapped anomaly zones, plain-English risk notes, and recommended confirmatory NDT methods (e.g., ultrasonic pulse-echo, infrared thermography, moisture metering) with a non-certification notice.
   - Save to local Inspection History, export raw + summarized data as JSON, or trigger a print-formatted PDF dossier.

### Visual Identity & Theme

- **Aesthetic Direction**: Dark-mode industrial acoustic instrumentation—calibrated, high-contrast, uncluttered, and legible in workshop or field lighting.
- **Color Palette & Mood**:
  - *60% Dominant Neutral Canvas*: Deep obsidian slate (`#07090E`) background with crisp light typography (`#F1F5F9`).
  - *30% Structural Surfaces*: Matte instrument panels (`#0F141F` / `#131A26`) bounded by hairline `1px` borders (`#1E293B`) and subtle grid axes.
  - *10% Precision Telemetry Accents*: Calibrated phosphor cyan (`#06B6D4`) for active instrumentation, CTAs, and spectrum traces; semantic emerald (`#10B981`), amber (`#F59E0B`), and rose (`#F43F5E`) paired with explicit text labels for acoustic states.
- **Typography & Hierarchy**:
  - *UI & Headings*: `Chakra Petch` for concise instrument headings paired with `DM Sans` for body instructions and reports.
  - *Telemetry & Readouts*: `JetBrains Mono` with `tabular-nums` on every frequency (`Hz`), decay (`ms`), ratio, noise floor (`dBFS`), and delta metric so live updates never jitter.
- **Responsive Layout & Thumb Ergonomics**:
  - **Mobile (`375px–430px`)**: Single-column flow with generous `≥44px` touch targets, a compact sticky top bar + slim live telemetry strip staying strictly within the 15% mobile sticky height budget, and bottom-reachable primary step/tap controls.
  - **Desktop (`1024px–1440px+`)**: Asymmetric split instrument console—left parameter/telemetry column (`340px–380px`) alongside a generous main stage for the surface grid canvas, live oscilloscope/FFT spectrum, and report sheet.
- **Visual Restraint**: Unboxed typographic metadata with `·` separators (no pill-badge clutter), single-level panel elevation, zero decorative pulsing dots, and zero `//` pseudo-code prefixes.

---

## 3. Key Product Decisions & Trade-Offs

- **Client-Side DSP vs. Raw Audio Upload to LLM**:
  - *Chosen Approach*: Perform transient detection, ambient noise gating, Hann-windowed FFT, spectral centroid, band-energy ratio, and ring-down decay math strictly on-device in TypeScript via the Web Audio API; send only structured JSON metrics and the grid snapshot to Gemini.
  - *Why*: Eliminates audio upload latency, guarantees deterministic physical measurements, avoids LLM hallucination on raw audio, and works offline during field scanning up to report generation.
- **Synthesized Web Audio Tones for Demo Mode**:
  - *Chosen Approach*: Generate dual-mode damped modal impact synthesis (high-Q crisp ring for solid zones vs. low-frequency damped thud for hollow/delaminated cells) routed directly through the same DSP pipeline or matching synthetic feature analyzer.
  - *Why*: Judges and reviewers without a physical coin or quiet room can both *hear* the physical coin-tap phenomenon and verify the live oscilloscope/FFT response end to end.
- **Local Browser History (`localStorage`) + Print/JSON Export**:
  - *Chosen Approach*: Store completed scans (compressed surface thumbnail, grid telemetry, and generated report) locally in `localStorage` with dedicated `@media print` styling for clean light-paper PDF output.
  - *Why*: Zero friction for immediate field use without requiring account sign-up, while preserving repeatable inspection records across browser reloads.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        Browser Client (React + Vite)                    │
│                                                                         │
│  ┌──────────────────────┐    ┌───────────────────────────────────────┐  │
│  │  Top Bar & 4-Step    │    │   Live Acoustic Telemetry Bar         │  │
│  │  Workflow Controller │    │   • Source (Mic / Demo)  • Gate dBFS  │  │
│  │  [1][2][3][4] + Hist │    │   • Live Waveform + Mini-FFT Bars     │  │
│  └──────────┬───────────┘    └──────────────────┬────────────────────┘  │
│             │                                   │                       │
│             ▼                                   ▼                       │
│  ┌──────────────────────┐    ┌───────────────────────────────────────┐  │
│  │  Web Audio DSP Engine│    │  Demo Audio & Acoustic Simulator      │  │
│  │  • Ring Buffer (150ms│◄───│  • Modal Impact Synthesizer (WebAudio)│  │
│  │  • Noise Gate & SNR  │    │  • Tile Pocket & Wing Disbond Maps    │  │
│  │  • Hann + Radix-2 FFT│    └───────────────────────────────────────┘  │
│  │  • Centroid/Ratio/RT │                                               │
│  └──────────┬───────────┘                                               │
│             │ Baseline Vector & Per-Cell Deltas                         │
│             ▼                                                           │
│  ┌──────────────────────┐    ┌───────────────────────────────────────┐  │
│  │  Surface Grid Stage  │    │  Local Persistence & Export           │  │
│  │  • Photo / Demo Img  │───►│  • localStorage Inspection History    │  │
│  │  • 2x2 .. 5x5 Matrix │    │  • Print / PDF Dossier Stylesheet     │  │
│  │  • Anomaly Heatmap   │    │  • JSON Telemetry Bundle Download     │  │
│  └──────────┬───────────┘    └───────────────────────────────────────┘  │
└─────────────┼───────────────────────────────────────────────────────────┘
              │ POST /api/inspect/report (Structured Metrics + Grid Image)
              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   Node.js + Express Backend (server.ts)                 │
│                                                                         │
│  • Input Schema & Payload Size Validation                               │
│  • Server-Side Gemini Client (@google/genai · ai.interactions.create)   │
│  • Model: gemini-4-hydrogen · Multimodal (Grid Image + JSON Telemetry)  │
│  • Structured JSON Response Format (Anomaly Zones, Confidence, Tests)   │
└─────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **Material Preset**: `id`, `name`, `lowBandHz` (`[min, max]`), `highBandHz` (`[min, max]`), `weights` (centroid, peak, band-ratio, decay), `physicalLimitsNote`, and `tapGuidance`.
- **Tap Reading**: `peakHz`, `centroidHz`, `bandRatio`, `decayMs`, `peakDbfs`, `ambientDbfs`, `snrDb`, `spectrumBins` (mini-FFT array), `waveformSnippet`, and `qualityStatus` (`valid` | `low_snr` | `clipped` | `double_strike`).
- **Baseline Calibration**: `taps` (up to 3 readings), `mean` feature vector, `spread` (variance/CV), and `calibratedAt`.
- **Grid Cell**: `row`, `col`, `label` (`A1`, `B2`, ...), `reading`, `anomalyScore` (`0–100`), `status` (`pending` | `nominal` | `mild` | `critical` | `retest`), and `deltas` (`centroidShiftPct`, `bandRatioDeltaPct`, `decayDeltaPct`).
- **Inspection Session / Report**: `id`, `createdAt`, `mode` (`mic` | `demo`), `materialId`, `gridSize`, `imageDataUrl`, `baseline`, `cells`, `ambientSnrDb`, `notes`, and `aiReport` (structured Gemini summary).

### Interactive Component & State Mapping

- **Audio Engine Hook**: Manages `AudioContext` lifecycle, `AnalyserNode` + `ScriptProcessor`/`AudioWorklet`-free `AnalyserNode`/PCM ring buffer polling, live RMS ambient noise floor estimation, rising-edge transient trigger with 320ms refractory lockout, and 150ms post-impact FFT feature extraction.
- **Calibration Stepper**: Captures 3 baseline taps (or replays 3 solid demo taps), computes mean & spread, flags outliers immediately, and enables **Lock Baseline & Continue**.
- **Interactive Grid Overlay**: Maps pointer/keyboard selection to an active target cell, auto-advances on valid tap capture, renders live heatmap fills + delta indicators, and allows single-tap re-recording of flagged or completed cells.
- **Report & History Panel**: Validates completion before calling `POST /api/inspect/report`, handles loading/retry/error banners cleanly, saves finished reports to `localStorage`, and supports one-click JSON download and print-to-PDF layout switching.

### Key Integrations & Security Safeguards

- **Server-Side Gemini API (`@google/genai`)**: Express mounts Vite in development and serves static assets in production while exposing `POST /api/inspect/report`. The backend uses `ai.interactions.create` (`model: "gemini-4-hydrogen"`, `store: false`) with structured JSON output schema and multimodal grid photo input.
- **Security Safeguards**:
  - `GEMINI_API_KEY` remains strictly in server-side `process.env` and is never exposed to client bundles or UI inputs.
  - The `/api/inspect/report` route validates numeric bounds, material preset identifiers, cell array limits, and image MIME/size constraints before calling Gemini, returning clean HTTP error messages on validation or upstream failures.
  - All user-supplied notes and model-generated text are rendered exclusively through safe React text bindings (no raw HTML injection).
