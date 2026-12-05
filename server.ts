import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface EngineeringReviewRequest {
  system: 'fan' | 'plate' | 'fly' | 'orv3' | 'pem';
  systemLabel: string;
  presetName: string;
  presetBasis: string;
  operatingParams: Record<string, string | number>;
  computedMetrics: Array<{ label: string; value: string; unit: string }>;
  agentVerdicts: Array<{ id: string; title: string; status: string; summary: string }>;
  assumptions: string[];
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/engineering-review', async (req, res) => {
    try {
      const body = req.body as Partial<EngineeringReviewRequest>;
      if (!body || !body.system || !['fan', 'plate', 'fly', 'orv3', 'pem'].includes(body.system)) {
        res.status(400).json({ error: 'Invalid hardware system specified.' });
        return;
      }

      const ai = getGeminiClient();

      const prompt = [
        `Hardware System: ${body.systemLabel ?? body.system}`,
        `Active Baseline / Preset: ${body.presetName ?? 'Custom'} (${body.presetBasis ?? 'Unspecified'})`,
        `Operating Parameters: ${JSON.stringify(body.operatingParams ?? {})}`,
        `Computed Engineering Telemetry: ${JSON.stringify(body.computedMetrics ?? [])}`,
        `Deterministic Agent Screening Verdicts: ${JSON.stringify(body.agentVerdicts ?? [])}`,
        `Explicit Design Assumptions in Scope: ${JSON.stringify(body.assumptions ?? [])}`,
        '',
        'Provide a concise, rigorous mechanical and thermal validation review:',
        '1. Summarize overall feasibility and margin against sourced datasheet limits.',
        '2. Identify the top critical failure modes or datasheet gaps.',
        '3. Highlight which design assumptions require physical testing or supplier verification before release.',
        '4. Give 3 actionable engineering mitigations ordered by impact.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a principal data-center thermal and mechanical validation engineer reviewing OCP 1U/2U hardware assemblies. Never invent vendor datasheet specifications; clearly distinguish sourced facts from unverified design assumptions. Keep every field concise, quantitative, and directly tied to the provided parameters.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'Concise 2-sentence engineering assessment of current operating point and margins.',
              },
              criticalRisks: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2 to 3 specific mechanical, thermal, or datasheet compliance risks.',
              },
              assumptionChecks: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2 to 3 unverified design assumptions requiring empirical or supplier sign-off.',
              },
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 concrete engineering mitigations or test steps.',
              },
            },
            required: ['summary', 'criticalRisks', 'assumptionChecks', 'recommendations'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response received from Gemini review service.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to run engineering review.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OCP-TwinGuard 3D server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
