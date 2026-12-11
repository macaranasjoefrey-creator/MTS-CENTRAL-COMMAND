import { GoogleGenAI, Type } from '@google/genai';

export type ProviderId = 'opencode-server' | 'ollama-local' | 'gemini-hosted';
export type ProviderPreference = 'auto' | 'opencode' | 'ollama' | 'gemini';

export interface ProviderHealthStatus {
  id: ProviderId;
  label: string;
  endpoint: string;
  available: boolean;
  latencyMs: number | null;
  models: string[];
  detail: string;
}

export interface ProviderInferenceResult {
  provider: ProviderId;
  model: string;
  rawText: string;
  durationMs: number;
}

export function getProviderEndpoints() {
  return {
    opencodeUrl: process.env.OPENCODE_SERVER_URL || 'http://127.0.0.1:4096',
    ollamaUrl: process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
    ollamaModel: process.env.OLLAMA_DEFAULT_MODEL || 'qwen2.5:7b-instruct',
    geminiModel: 'gemini-4-hydrogen',
  };
}

export async function probeAiProviders(): Promise<ProviderHealthStatus[]> {
  const cfg = getProviderEndpoints();

  const probeHttp = async (url: string, timeoutMs = 1500) => {
    const started = Date.now();
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      return { ok: res.ok, status: res.status, latencyMs: Date.now() - started, res };
    } catch (err) {
      return {
        ok: false,
        status: 0,
        latencyMs: null,
        error: err instanceof Error ? err.message : 'Unreachable',
      };
    }
  };

  const [ocProbe, olProbe] = await Promise.all([
    probeHttp(`${cfg.opencodeUrl}/global/health`),
    probeHttp(`${cfg.ollamaUrl}/api/tags`),
  ]);

  let ollamaModels: string[] = [];
  if (olProbe.ok && 'res' in olProbe && olProbe.res) {
    try {
      const json = (await olProbe.res.json()) as { models?: { name: string }[] };
      ollamaModels = (json.models ?? []).map((m) => m.name);
    } catch {
      ollamaModels = [];
    }
  }

  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);

  return [
    {
      id: 'opencode-server',
      label: 'OpenCode Local Runtime',
      endpoint: cfg.opencodeUrl,
      available: ocProbe.ok,
      latencyMs: ocProbe.latencyMs,
      models: ocProbe.ok ? [cfg.ollamaModel] : [],
      detail: ocProbe.ok
        ? 'OpenCode Server responding on localhost.'
        : 'Not running on localhost:4096 (start `opencode serve --hostname 127.0.0.1 --port 4096`).',
    },
    {
      id: 'ollama-local',
      label: 'Ollama Inference Service',
      endpoint: cfg.ollamaUrl,
      available: olProbe.ok && ollamaModels.length > 0,
      latencyMs: olProbe.latencyMs,
      models: ollamaModels,
      detail: olProbe.ok
        ? ollamaModels.length > 0
          ? `${ollamaModels.length} local model(s) loaded.`
          : 'Ollama reachable, but 0 models pulled (`ollama pull qwen2.5:7b-instruct`).'
        : 'Not running on localhost:11434 (`ollama serve`).',
    },
    {
      id: 'gemini-hosted',
      label: 'Hosted Gemini Fallback',
      endpoint: 'https://generativelanguage.googleapis.com',
      available: hasGeminiKey,
      latencyMs: null,
      models: hasGeminiKey ? [cfg.geminiModel] : [],
      detail: hasGeminiKey
        ? 'Server-side GEMINI_API_KEY configured.'
        : 'GEMINI_API_KEY not configured in server environment.',
    },
  ];
}

export async function invokeOpenCodeServer(params: {
  prompt: string;
  systemPrompt: string;
  timeoutMs?: number;
}): Promise<ProviderInferenceResult> {
  const { opencodeUrl, ollamaModel } = getProviderEndpoints();
  const started = Date.now();
  const timeout = params.timeoutMs ?? 25_000;

  const sessionRes = await fetch(`${opencodeUrl}/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'mts-diagnostic' }),
    signal: AbortSignal.timeout(timeout),
  });
  if (!sessionRes.ok) {
    throw new Error(`OpenCode session init failed (${sessionRes.status}).`);
  }
  const session = (await sessionRes.json()) as { id: string };

  const msgRes = await fetch(`${opencodeUrl}/session/${encodeURIComponent(session.id)}/message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agent: 'mts-diagnostic',
      parts: [
        {
          type: 'text',
          text: `${params.systemPrompt}\n\n${params.prompt}`,
        },
      ],
    }),
    signal: AbortSignal.timeout(timeout),
  });
  if (!msgRes.ok) {
    throw new Error(`OpenCode inference failed (${msgRes.status}).`);
  }

  const msgJson = (await msgRes.json()) as {
    parts?: { type: string; text?: string }[];
  };
  const rawText = (msgJson.parts ?? [])
    .filter((p) => p.type === 'text' && p.text)
    .map((p) => p.text)
    .join('\n')
    .trim();

  if (!rawText) {
    throw new Error('OpenCode Server returned empty message parts.');
  }

  return {
    provider: 'opencode-server',
    model: ollamaModel,
    rawText,
    durationMs: Date.now() - started,
  };
}

export async function invokeOllamaDirect(params: {
  prompt: string;
  systemPrompt: string;
  timeoutMs?: number;
}): Promise<ProviderInferenceResult> {
  const { ollamaUrl, ollamaModel } = getProviderEndpoints();
  const started = Date.now();
  const timeout = params.timeoutMs ?? 30_000;

  const res = await fetch(`${ollamaUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: ollamaModel,
      stream: false,
      format: 'json',
      messages: [
        { role: 'system', content: params.systemPrompt },
        { role: 'user', content: params.prompt },
      ],
    }),
    signal: AbortSignal.timeout(timeout),
  });

  if (!res.ok) {
    throw new Error(`Ollama inference failed (${res.status}).`);
  }

  const data = (await res.json()) as { message?: { content?: string } };
  const rawText = data.message?.content?.trim() ?? '';
  if (!rawText) {
    throw new Error('Ollama returned an empty completion.');
  }

  return {
    provider: 'ollama-local',
    model: ollamaModel,
    rawText,
    durationMs: Date.now() - started,
  };
}

export async function invokeGeminiHosted(params: {
  prompt: string;
  systemPrompt: string;
}): Promise<ProviderInferenceResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  const { geminiModel } = getProviderEndpoints();
  const started = Date.now();

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const response = await ai.models.generateContent({
    model: geminiModel,
    contents: params.prompt,
    config: {
      systemInstruction: params.systemPrompt,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          incident_id: { type: Type.STRING },
          device_id: { type: Type.STRING },
          diagnosis: {
            type: Type.OBJECT,
            properties: {
              issue: { type: Type.STRING },
              root_cause: { type: Type.STRING },
              evidence: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['issue', 'root_cause', 'evidence'],
          },
          remediation: {
            type: Type.OBJECT,
            properties: {
              action: { type: Type.STRING },
              automation_module: { type: Type.STRING, nullable: true },
              parameters: {
                type: Type.OBJECT,
                properties: {
                  targetQueue: { type: Type.STRING },
                  note: { type: Type.STRING },
                },
              },
            },
            required: ['action'],
          },
          authorization: {
            type: Type.OBJECT,
            properties: {
              required: { type: Type.BOOLEAN },
              risk_level: { type: Type.STRING },
            },
            required: ['required', 'risk_level'],
          },
          verification: {
            type: Type.OBJECT,
            properties: {
              method: { type: Type.STRING },
              expected_result: { type: Type.STRING },
            },
            required: ['method', 'expected_result'],
          },
          recovery: {
            type: Type.OBJECT,
            properties: {
              available: { type: Type.BOOLEAN },
              procedure: { type: Type.STRING },
            },
            required: ['available', 'procedure'],
          },
          confidence: { type: Type.NUMBER },
        },
        required: [
          'incident_id',
          'device_id',
          'diagnosis',
          'remediation',
          'authorization',
          'verification',
          'recovery',
        ],
      },
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('Gemini API returned an empty response.');
  }

  return {
    provider: 'gemini-hosted',
    model: geminiModel,
    rawText,
    durationMs: Date.now() - started,
  };
}
