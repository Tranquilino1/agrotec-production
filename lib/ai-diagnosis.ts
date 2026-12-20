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

// Timeout por intento (no por cascada): con hasta 7 proveedores, 45 s por
// intento haría esperar minutos al agricultor. 25 s basta para visión y el
// failover pasa al siguiente proveedor sin reintentar el mismo.
const PROVIDER_TIMEOUT_MS = 25_000;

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
      const detail =
        json?.error?.message ||
        (typeof json?.error === 'string' ? json.error : null) ||
        json?.errors?.[0]?.message ||
        body.slice(0, 240);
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

type OpenAiCompatibleProvider = 'openrouter' | 'groq' | 'cerebras' | 'sambanova' | 'zai';

// Proveedores OpenAI-compatibles con visión. Solo entran en la cascada si su
// clave existe (ver configuredProviders); sin clave se saltan sin error.
// response_format json_object solo se envía a openrouter/groq, que lo
// soportan seguro; en el resto el parser ya extrae el JSON del texto.
const OPENAI_COMPATIBLE: Record<
  OpenAiCompatibleProvider,
  { endpoint: string; apiKeyEnv: string; modelEnv: string; defaultModel: string; jsonObject: boolean }
> = {
  openrouter: {
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    apiKeyEnv: 'OPENROUTER_API_KEY',
    modelEnv: 'OPENROUTER_MODEL',
    defaultModel: 'meta/muse-ember-1.1:free',
    jsonObject: true,
  },
  groq: {
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    apiKeyEnv: 'GROQ_API_KEY',
    modelEnv: 'GROQ_MODEL',
    defaultModel: 'qwen/qwen3.8-27b',
    jsonObject: true,
  },
  cerebras: {
    endpoint: 'https://api.cerebras.ai/v1/chat/completions',
    apiKeyEnv: 'CEREBRAS_API_KEY',
    modelEnv: 'CEREBRAS_VISION_MODEL',
    defaultModel: 'qwen-3.8-27b',
    jsonObject: false,
  },
  sambanova: {
    endpoint: 'https://api.sambanova.ai/v1/chat/completions',
    apiKeyEnv: 'SAMBANOVA_API_KEY',
    modelEnv: 'SAMBANOVA_VISION_MODEL',
    defaultModel: 'gemma-4-31B-it',
    jsonObject: false,
  },
  zai: {
    endpoint: 'https://api.z.ai/api/paas/v4/chat/completions',
    apiKeyEnv: 'ZAI_API_KEY',
    modelEnv: 'ZAI_VISION_MODEL',
    defaultModel: 'glm-4.6v-flash',
    jsonObject: false,
  },
};

// Sanea una clave pegada a mano en Vercel: espacios/saltos, comillas
// envolventes y prefijo "Bearer " duplicado (causas típicas de 401).
function cleanKey(raw: string | undefined): string {
  return (raw || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/^Bearer\s+/i, '')
    .replace(/\s+/g, '');
}

function extractContent(json: any): string {
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  // Algunos proveedores devuelven el contenido como partes [{type:'text',text}].
  if (Array.isArray(content)) {
    const text = content
      .map((part: any) => (typeof part?.text === 'string' ? part.text : ''))
      .join('');
    if (text) return text;
  }
  throw new Error('Respuesta sin contenido de texto');
}

async function callOpenAiCompatible(
  provider: OpenAiCompatibleProvider,
  input: DiagnosisInput,
): Promise<{ data: any; model: string }> {
  const config = OPENAI_COMPATIBLE[provider];
  const apiKey = cleanKey(process.env[config.apiKeyEnv]);
  if (!apiKey) throw new Error(`Falta ${config.apiKeyEnv}`);

  const model = process.env[config.modelEnv] || config.defaultModel;

  const payload: Record<string, unknown> = {
    model,
    temperature: 0.1,
    max_tokens: 1800,
    ...(config.jsonObject ? { response_format: { type: 'json_object' } } : {}),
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

  if (provider === 'openrouter') {
    payload.provider = { data_collection: 'deny' };
  } else if (provider === 'groq') {
    payload.reasoning_effort = 'none';
  }

  const json = await fetchJson(config.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(provider === 'openrouter'
        ? {
            'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'https://agrotec-production.vercel.app',
            'X-Title': 'Agrotec Guinea Ecuatorial',
          }
        : {}),
    },
    body: JSON.stringify(payload),
  });

  return { data: parseDiagnosisJson(extractContent(json)), model: json?.model || model };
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
  // Mismo timeout por intento que el resto de proveedores.
  const result = await Promise.race([
    generativeModel.generateContent([
      input.prompt,
      { inlineData: { data: input.base64Image, mimeType: input.mimeType } },
    ]),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Tiempo agotado')), PROVIDER_TIMEOUT_MS),
    ),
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
  cerebras: (input: DiagnosisInput) => callOpenAiCompatible('cerebras', input),
  sambanova: (input: DiagnosisInput) => callOpenAiCompatible('sambanova', input),
  zai: (input: DiagnosisInput) => callOpenAiCompatible('zai', input),
} as const;

type ProviderName = keyof typeof PROVIDERS;

function hasCredentials(provider: ProviderName): boolean {
  if (provider === 'gemini') return Boolean(process.env.GEMINI_API_KEY);
  if (provider === 'cloudflare') {
    return Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
  }
  return Boolean(process.env[OPENAI_COMPATIBLE[provider].apiKeyEnv]);
}

function configuredProviders(): ProviderName[] {
  const requested = (
    process.env.AI_PROVIDER_ORDER || 'gemini,openrouter,groq,cloudflare,cerebras,sambanova,zai'
  )
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter((value): value is ProviderName => value in PROVIDERS);

  // Sin clave se salta sin error; sin duplicados (nunca reintentar el mismo).
  return Array.from(new Set(requested)).filter(hasCredentials);
}

export async function diagnoseWithFreeProviders(
  input: DiagnosisInput,
): Promise<DiagnosisProviderResult> {
  const providers = configuredProviders();
  if (providers.length === 0) {
    throw new Error(
      'No hay proveedor de IA configurado. Añade GEMINI_API_KEY, OPENROUTER_API_KEY, GROQ_API_KEY, CEREBRAS_API_KEY, SAMBANOVA_API_KEY, ZAI_API_KEY o credenciales de Cloudflare en el servidor.',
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
