# ResoTap

Browser-based acoustic coin-tap Non-Destructive Testing (NDT) for aerospace composites and other surfaces. Tap a part with a coin, capture the impulse through your microphone (or run in Demo Mode with synthesized responses), and get FFT-based telemetry — peak frequency, spectral centroid, Hi/Lo band energy ratio, and ring-down decay — calibrated against a three-tap solid baseline. Scan a 2×2–5×5 surface grid cell by cell, score each cell against the baseline, and export a print-ready inspection dossier, a JSON bundle, or an optional AI engineering summary via Gemini.

All audio capture and DSP run client-side in the browser. Gemini receives only structured acoustic metrics, field notes, and an annotated grid snapshot — never raw audio.

## Features

- **Live microphone mode** — Web Audio API capture with an ambient noise gate, transient trigger, and pre-trigger ring buffer (12 ms pre / 150 ms post impulse).
- **Demo Mode** — synthesized modal coin-tap responses (solid / mild / hollow) so the workflow can be evaluated without a microphone or acoustic lab.
- **3-Tap Precision Mode** — record three consistent taps on a known-solid spot to lock the baseline reference (mean peak/centroid/band ratio/decay and spread).
- **DSP telemetry per tap** — peak frequency with parabolic bin interpolation, spectral centroid, Hi/Lo band energy ratio, ring-down decay duration at the −20 dB amplitude point, SNR, and quality flags (clipped, low SNR, double-strike).
- **Surface grid scan** — 2×2 to 5×5 matrices over an optional surface photo, with per-cell anomaly scoring (nominal < 24, mild 24–53, dull shift ≥ 54) and re-tap flagging.
- **Baseline delta scoring** — centroid shift, peak shift, Hi/Lo band-ratio delta, and decay delta weighted per material preset; downward shifts indicate likely voids or delamination.
- **Material presets** — aerospace composite (CFRP/honeycomb), tile/flooring, auto body, plaster/concrete, and wood, each with tuned frequency bands, scoring weights, tap guidance, and physical-limits notes.
- **Exports** — JSON inspection bundle download, print-ready dossier (Ctrl+P → PDF), and local browser history of saved inspections.
- **AI screening report (optional)** — Gemini generates anomaly zones, confidence rating, executive summary, risk notes, confirmatory NDT recommendations, and a non-certification disclaimer. Requires `GEMINI_API_KEY`.

## Roadmap (not yet implemented)

- Simple | Pro DSP toggle — simplified telemetry view vs. full DFT readout.
- Before/After scan diff — diff two grid scans to highlight changes over time.
- Summary PNG export — export the annotated grid heatmap as a PNG.
- PWA installability — web app manifest and service worker for offline, installable use.

## Materials & physical limits

| Preset | Low band | High band | Physical limits |
| --- | --- | --- | --- |
| Aerospace Composite | 220–1300 Hz | 1800–6800 Hz | Thick laminate skins, internal stringers, and core-density transitions naturally lower tap pitch; moisture and skin-to-core disbonds can produce overlapping damped shifts. |
| Tile / Flooring | 200–1050 Hz | 1600–5600 Hz | Thick stone, heated floor mats, and epoxy grout bridges reduce hollow contrast; subfloor moisture can mimic an air void. |
| Auto Body | 180–900 Hz | 1400–5200 Hz | Brace ribs, sound-deadening pads, and panel curvature alter ring independently of filler thickness or corrosion. |
| Plaster / Concrete | 160–820 Hz | 1200–4400 Hz | Stud cavities and thick overlays mask near-surface debonding; damp masonry lowers Q-factor like a shallow void. |
| Wood & Laminate | 180–980 Hz | 1400–4800 Hz | Grain orientation, knots, and moisture shift centroid and decay; internal decay needs resistance drilling to confirm. |

## Architecture

```mermaid
flowchart LR
    A[Coin tap - live mic or demo synth]
    B[Web Audio DSP - FFT, centroid, band ratio, decay]
    C[3-tap baseline calibration]
    D[2x2-5x5 surface grid scan]
    E[Score vs baseline - centroid, peak, band, decay deltas]
    F[Inspection summary & export]
    G[JSON bundle]
    H[Print / PDF dossier]
    I[Gemini AI screening report]
    A --> B --> C --> D --> E --> F
    F --> G & H & I
```

Capture → DSP → Calibrate → Scan → Score → Report. The DSP core is `src/audio/dsp.ts` (`analyzeTapWindow`, `computeBaselineStats`, `scoreTapAgainstBaseline`); audio capture is `src/audio/useAcousticCapture.ts`; demo synthesis is `src/audio/demoSynth.ts`.

## Local setup

Prerequisites: Node.js (v18+).

```bash
# 1. Install dependencies
npm install

# 2. Configure the Gemini API key
cp .env.example .env
# Edit .env and set GEMINI_API_KEY to your Gemini API key.
# (AI Studio injects this automatically at runtime from user secrets.)

# 3. Run the dev server (Vite + Express)
npm run dev   # http://localhost:3000
```

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start Vite + Express dev server with HMR |
| `npm start` | Start production Express server serving `dist/` |
| `npm run build` | Vite production build |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run vitest unit tests (`vitest run`) |
| `npm run lint` | Type-check with `tsc --noEmit` |
| `npm run clean` | Remove `dist/` and compiled `server.js` |

`.env` is gitignored; `.env.example` is committed as a template. Never commit real API keys.

## Testing

```bash
npm test
```

Unit tests live in `src/audio/dsp.test.ts` and cover peak-frequency detection, spectral centroid, Hi/Lo band energy ratio, and ring-down decay duration against `src/audio/dsp.ts`.

## Security & Hardening

ResoTap is built with a stateless backend and strict client/server boundaries:

- **Server-Side-Only Secrets:** `GEMINI_API_KEY` stays strictly in server `process.env` and is never exposed to frontend bundles or committed files.
- **Stateless API & Local Ownership:** Exposes a single AI report route (`POST /api/inspect/report`) with a structured 404 handler for unknown API paths. All inspection history stays local in the browser (`localStorage`)—no user database or login tracking.
- **Abuse & Bot Protection:** Per-IP rate limiting (general API limits plus burst and per-minute caps on report generation with `Retry-After` headers), strict `application/json` content-type enforcement, and same-origin verification to block cross-site scripted calls.
- **Strict Input & Upload Validation:** Enforces field types, text lengths, and numeric bounds on both client and server. Uploaded photos are restricted by size and raster format with **JPEG/PNG magic-byte verification** to block disguised SVG/HTML payloads.
- **Transport & Logging:** Production responses enforce HTTPS (reverse-proxy protocol checks + HSTS), strict security/no-cache API headers, and structured JSON security logs for errors and rejected requests without logging secrets.

## Disclaimer

ResoTap is a screening aid, not a certified NDT instrument. It does not establish airworthiness, building-code compliance, or structural fitness. Acoustic shifts can have overlapping physical causes (e.g., moisture ingress vs. delamination, skin-thickness attenuation), and results depend on tap technique, surface conditions, and microphone placement. Always confirm findings with appropriate secondary NDT methods and qualified engineering judgment.

Each material preset documents its physical limits; read them before interpreting results.
