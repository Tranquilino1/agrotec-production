type DiagnosisInput = {
  prompt: string;
  base64Image: string;
  mimeType: string;
};

export type DiagnosisAttempt = {
  provider: string;
  model: string;
  ok: boolean;
  status?: number;
  error?: string;
};

export type DiagnosisProviderResult = {
  data: any;
  provider: string;
  model: string;
  attempts: DiagnosisAttempt[];
};

const PROVIDER_TIMEOUT_MS = 45_000;

function parseDiagnosisJson(text: string): any {
  const cleaned = text
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new Error('La respuesta de IA no contiene un objeto JSON');
  }

  const parsed = JSON.parse(cleaned.slice(start, end + 1));
  const required = [
    'crop_detected',
    'is_healthy',
    'condition_detected',
    'severity_level',
    'confidence',
    'description',
    'symptoms',
    'treatments',
  ];
  const missing = required.filter((field) => parsed[field] === undefined);
  if (missing.length > 0) {
    throw new Error(`JSON de diagnóstico incompleto: faltan ${missing.join(', ')}`);
  }
  return parsed;
}

async function fetchJson(url: string, init: RequestInit): Promise<any> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const body = await response.text();
    let json: any = null;
    try {
      json = body ? JSON.parse(body) : null;
    } catch {
      json = null;
    }
    if (!response.ok) {
      const detail = json?.error?.message || json?.errors?.[0]?.message || body.slice(0, 240);
      const error = new Error(detail || `HTTP ${response.status}`) as Error & { status?: number };
      error.status = response.status;
      throw error;
    }
    return json;
  } finally {
    clearTimeout(timeout);
  }
}

function imageDataUrl(input: DiagnosisInput): string {
  return `data:${input.mimeType};base64,${input.base64Image}`;
}

async function callOpenAiCompatible(
  provider: 'openrouter' | 'groq',
  input: DiagnosisInput,
): Promise<{ data: any; model: string }> {
  const isOpenRouter = provider === 'openrouter';
  const apiKey = isOpenRouter ? process.env.OPENROUTER_API_KEY : process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error(`Falta ${isOpenRouter ? 'OPENROUTER_API_KEY' : 'GROQ_API_KEY'}`);

  const model = isOpenRouter
    ? process.env.OPENROUTER_MODEL || 'meta/muse-ember-1.1:free'
    : process.env.GROQ_MODEL || 'qwen/qwen3.8-27b';
  const endpoint = isOpenRouter
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : 'https://api.groq.com/openai/v1/chat/completions';

  const payload: Record<string, unknown> = {
    model,
    temperature: 0.1,
    max_tokens: 1800,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: input.prompt },
          { type: 'image_url', image_url: { url: imageDataUrl(input) } },
        ],
      },
    ],
  };

  if (isOpenRouter) {
    payload.provider = { data_collection: 'deny' };
  } else {
    payload.reasoning_effort = 'none';
  }

  const json = await fetchJson(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(isOpenRouter
        ? {
            'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'https://agrotec-production.vercel.app',
            'X-Title': 'Agrotec Guinea Ecuatorial',
          }
        : {}),
    },
    body: JSON.stringify(payload),
  });

  const content = json?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new Error('Respuesta sin contenido de texto');
  return { data: parseDiagnosisJson(content), model: json?.model || model };
}

async function callGemini(input: DiagnosisInput): Promise<{ data: any; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Falta GEMINI_API_KEY');
  const model = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const genAI = new GoogleGenerativeAI(apiKey);
  const generativeModel = genAI.getGenerativeModel({
    model,
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
    },
  });
  const result = await generativeModel.generateContent([
    input.prompt,
    { inlineData: { data: input.base64Image, mimeType: input.mimeType } },
  ]);
  return { data: parseDiagnosisJson(result.response.text()), model };
}

async function callCloudflare(input: DiagnosisInput): Promise<{ data: any; model: string }> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) {
    throw new Error('Faltan CLOUDFLARE_ACCOUNT_ID o CLOUDFLARE_API_TOKEN');
  }
  const model = process.env.CLOUDFLARE_MODEL || '@cf/meta/llama-3.2-11b-vision-instruct';
  const json = await fetchJson(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: input.prompt },
              { type: 'image_url', image_url: { url: imageDataUrl(input) } },
            ],
          },
        ],
        temperature: 0.1,
        max_tokens: 1800,
      }),
    },
  );
  const content = json?.result?.response;
  if (typeof content !== 'string') throw new Error('Respuesta de Cloudflare sin texto');
  return { data: parseDiagnosisJson(content), model };
}

const PROVIDERS = {
  gemini: callGemini,
  openrouter: (input: DiagnosisInput) => callOpenAiCompatible('openrouter', input),
  groq: (input: DiagnosisInput) => callOpenAiCompatible('groq', input),
  cloudflare: callCloudflare,
} as const;

type ProviderName = keyof typeof PROVIDERS;

function configuredProviders(): ProviderName[] {
  const requested = (process.env.AI_PROVIDER_ORDER || 'gemini,openrouter,groq,cloudflare')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter((value): value is ProviderName => value in PROVIDERS);

  return requested.filter((provider) => {
    if (provider === 'gemini') return Boolean(process.env.GEMINI_API_KEY);
    if (provider === 'openrouter') return Boolean(process.env.OPENROUTER_API_KEY);
    if (provider === 'groq') return Boolean(process.env.GROQ_API_KEY);
    return Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
  });
}

export async function diagnoseWithFreeProviders(
  input: DiagnosisInput,
): Promise<DiagnosisProviderResult> {
  const providers = configuredProviders();
  if (providers.length === 0) {
    throw new Error(
      'No hay proveedor de IA configurado. Añade GEMINI_API_KEY, OPENROUTER_API_KEY, GROQ_API_KEY o credenciales de Cloudflare en el servidor.',
    );
  }

  const attempts: DiagnosisAttempt[] = [];
  for (const provider of providers) {
    try {
      const result = await PROVIDERS[provider](input);
      attempts.push({ provider, model: result.model, ok: true });
      return { ...result, provider, attempts };
    } catch (error: any) {
      attempts.push({
        provider,
        model: 'configured-model',
        ok: false,
        status: error?.status,
        error: String(error?.message || error).slice(0, 300),
      });
      console.warn(`[Agrotec AI] ${provider} no respondió; probando siguiente proveedor`, {
        status: error?.status,
        message: String(error?.message || error).slice(0, 180),
      });
    }
  }

  const summary = attempts
    .map((attempt) => `${attempt.provider}${attempt.status ? ` HTTP ${attempt.status}` : ''}`)
    .join(', ');
  throw new Error(`Todos los proveedores gratuitos fallaron o agotaron cuota: ${summary}`);
}
