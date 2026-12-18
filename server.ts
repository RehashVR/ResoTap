import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface ReportCellInput {
  label: string;
  row: number;
  col: number;
  status: string;
  anomalyScore: number;
  metrics: {
    peakHz: number;
    centroidHz: number;
    bandRatio: number;
    decayMs: number;
    snrDb: number;
  } | null;
  deltas: {
    centroidShiftPct: number;
    peakShiftPct: number;
    bandRatioDeltaPct: number;
    decayDeltaPct: number;
  } | null;
}

interface ReportRequestBody {
  inspectionTitle?: string;
  mode?: string;
  material?: {
    id?: string;
    name?: string;
    subtitle?: string;
    lowBandHz?: number[];
    highBandHz?: number[];
    physicalLimitsNote?: string;
  };
  gridSize?: number;
  ambientSnrDb?: number;
  baseline?: {
    meanPeakHz: number;
    meanCentroidHz: number;
    meanBandRatio: number;
    meanDecayMs: number;
    spreadPct: number;
  };
  cells?: ReportCellInput[];
  notes?: string;
  gridImage?: {
    mimeType?: string;
    base64Data?: string;
  };
}

const REPORT_SCHEMA = {
  type: 'object',
  properties: {
    headline: { type: 'string' },
    overallCondition: {
      type: 'string',
      enum: ['nominal', 'localized-anomaly', 'significant-anomaly'],
    },
    confidenceRating: {
      type: 'string',
      enum: ['high', 'moderate', 'low'],
    },
    confidenceRationale: { type: 'string' },
    executiveSummary: { type: 'string' },
    anomalyZones: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          zoneLabel: { type: 'string' },
          cellLabels: { type: 'array', items: { type: 'string' } },
          severity: { type: 'string', enum: ['mild', 'critical'] },
          acousticSignature: { type: 'string' },
          likelyPhysicalCause: { type: 'string' },
        },
        required: [
          'zoneLabel',
          'cellLabels',
          'severity',
          'acousticSignature',
          'likelyPhysicalCause',
        ],
      },
    },
    riskNotes: {
      type: 'array',
      items: { type: 'string' },
    },
    confirmatoryTests: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          method: { type: 'string' },
          purpose: { type: 'string' },
        },
        required: ['method', 'purpose'],
      },
    },
    nonCertificationDisclaimer: { type: 'string' },
  },
  required: [
    'headline',
    'overallCondition',
    'confidenceRating',
    'confidenceRationale',
    'executiveSummary',
    'anomalyZones',
    'riskNotes',
    'confirmatoryTests',
    'nonCertificationDisclaimer',
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.post('/api/inspect/report', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error:
            'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to generate AI inspection reports.',
        });
        return;
      }

      const body = req.body as ReportRequestBody;
      if (
        !body ||
        !body.material?.name ||
        !body.baseline ||
        !Array.isArray(body.cells) ||
        body.cells.length === 0 ||
        body.cells.length > 25
      ) {
        res.status(400).json({
          error: 'Invalid inspection payload: baseline stats and 1–25 grid cells are required.',
        });
        return;
      }

      const gridSize = Number(body.gridSize);
      if (!Number.isInteger(gridSize) || gridSize < 2 || gridSize > 5) {
        res.status(400).json({ error: 'Grid size must be between 2 and 5.' });
        return;
      }

      const sanitizedNotes = String(body.notes ?? '').slice(0, 2000);
      const structuredTelemetry = {
        inspectionTitle: String(body.inspectionTitle ?? 'Surface Inspection').slice(0, 140),
        captureMode: body.mode === 'demo' ? 'Synthetic Demo Mode' : 'Live Microphone DSP',
        material: {
          name: body.material.name,
          subtitle: body.material.subtitle,
          lowBandHz: body.material.lowBandHz,
          highBandHz: body.material.highBandHz,
          physicalLimitsNote: body.material.physicalLimitsNote,
        },
        gridSize: `${gridSize}x${gridSize}`,
        ambientSnrDb: Number(body.ambientSnrDb ?? 0),
        baseline: body.baseline,
        cells: body.cells.map((c) => ({
          label: String(c.label).slice(0, 6),
          status: c.status,
          anomalyScore: c.anomalyScore,
          metrics: c.metrics,
          deltas: c.deltas,
        })),
        inspectorNotes: sanitizedNotes,
      };

      const inputBlocks: Array<
        | { type: 'image'; mime_type: 'image/jpeg' | 'image/png'; data: string }
        | { type: 'text'; text: string }
      > = [];

      if (
        body.gridImage?.base64Data &&
        typeof body.gridImage.base64Data === 'string' &&
        body.gridImage.base64Data.length < 4_500_000
      ) {
        const mime =
          body.gridImage.mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
        inputBlocks.push({
          type: 'image',
          mime_type: mime,
          data: body.gridImage.base64Data,
        });
      }

      inputBlocks.push({
        type: 'text',
        text:
          'Analyze the following calibrated coin-tap acoustic NDT dataset and annotated surface grid image. ' +
          'Group contiguous mild or critical cells into clear anomaly zones referencing exact cell labels (e.g., B2, C3). ' +
          'Base confidenceRating strictly on ambientSnrDb, baseline.spreadPct, and cell coverage (e.g. high if SNR >= 20 dB and spread <= 12%, moderate if SNR 13-19 dB or spread 12-18%, low otherwise). ' +
          'Include physical ambiguity caveats (such as moisture ingress vs delamination or skin thickness attenuation) and recommend appropriate secondary confirmatory NDT methods without claiming structural certification.\n\n' +
          JSON.stringify(structuredTelemetry, null, 2),
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction:
          'You are a Senior Non-Destructive Testing (NDT) acoustic screening engineer. ' +
          'Interpret quantitative coin-tap FFT metrics (spectral centroid shift, peak frequency shift, high-to-low band energy ratio, and ring-down decay duration) alongside the annotated grid overlay image. ' +
          'Write concise, plain-English engineering summaries. Never claim airworthiness, building-code compliance, or structural certification.',
        input: inputBlocks,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: REPORT_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Gemini returned an empty response while generating the inspection report.',
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        report: {
          ...parsed,
          generatedAt: new Date().toISOString(),
        },
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unexpected server error generating report.';
      res.status(500).json({ error: message });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ResoTap server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
