type AssistantInput = {
  question: string;
  province?: string;
  diagnosisContext?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
};

const TIMEOUT_MS = 35_000;

function buildPrompt(input: AssistantInput): string {
  const history = (input.history || [])
    .slice(-6)
    .map((item) => `${item.role === 'user' ? 'Agricultor' : 'Asistente'}: ${item.content}`)
    .join('\n');

  return `Eres la asistente agrícola de Agrotec para agricultores de Guinea Ecuatorial.
Responde en español claro, práctico y breve (máximo 220 palabras), adaptado a Bioko, Río Muni y cultivos tropicales.
Solo respondes consultas agrícolas relacionadas: cultivos, plagas, enfermedades, tratamiento, dosis, prevención, riego, suelo, cosecha y uso de Agrotec.
Si la consulta no es agrícola, redirige amablemente a temas de cultivo.
Seguridad: no inventes dosis de productos químicos; si falta la etiqueta o concentración, pide revisarla y recomienda prudencia, guantes, mascarilla, botas, no aplicar con lluvia inminente y respetar plazos de seguridad. Prioriza medidas culturales y opciones de bajo coste disponibles localmente. No afirmes un diagnóstico definitivo sin foto; sugiere escanear cuando haya síntomas.
No menciones proveedores, modelos, API ni tecnología interna.
Provincia del agricultor: ${input.province || 'Guinea Ecuatorial'}.
${input.diagnosisContext ? `Contexto del último diagnóstico:\n${input.diagnosisContext}\n` : ''}
${history ? `Conversación reciente:\n${history}\n` : ''}
Consulta actual: ${input.question}

Devuelve únicamente JSON válido:
{"answer":"respuesta útil en español","suggested_questions":["pregunta breve 1","pregunta breve 2","pregunta breve 3"]}`;
}

function parseAnswer(text: string): { answer: string; suggested_questions: string[] } {
  const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(cleaned.slice(start, end + 1));
      if (typeof parsed.answer === 'string' && parsed.answer.trim()) {
        return {
          answer: parsed.answer.trim().slice(0, 4000),
          suggested_questions: Array.isArray(parsed.suggested_questions)
            ? parsed.suggested_questions.filter((q: unknown) => typeof q === 'string').slice(0, 3)
            : [],
        };
      }
    } catch {
      // Fall through to plain text.
    }
  }
  if (!cleaned) throw new Error('Respuesta vacía');
  return { answer: cleaned.slice(0, 4000), suggested_questions: [] };
}

async function fetchJson(url: string, init: RequestInit): Promise<any> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const body = await response.text();
    let json: any = null;
    try { json = body ? JSON.parse(body) : null; } catch { json = null; }
    if (!response.ok) {
      const detail = json?.error?.message || json?.errors?.[0]?.message || body.slice(0, 200);
      throw new Error(detail || `HTTP ${response.status}`);
    }
    return json;
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenAiCompatible(provider: 'openrouter' | 'groq', prompt: string): Promise<string> {
  const isOpenRouter = provider === 'openrouter';
  const apiKey = isOpenRouter ? process.env.OPENROUTER_API_KEY : process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('Proveedor no configurado');
  const model = isOpenRouter
    ? process.env.OPENROUTER_MODEL || 'meta/muse-ember-1.1:free'
    : process.env.GROQ_MODEL || 'qwen/qwen3.8-27b';
  const endpoint = isOpenRouter
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : 'https://api.groq.com/openai/v1/chat/completions';
  const payload: Record<string, unknown> = {
    model,
    temperature: 0.25,
    max_tokens: 700,
    response_format: { type: 'json_object' },
    messages: [{ role: 'user', content: prompt }],
  };
  if (isOpenRouter) payload.provider = { data_collection: 'deny' };
  else payload.reasoning_effort = 'none';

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
  if (typeof content !== 'string') throw new Error('Respuesta sin texto');
  return content;
}

async function callGemini(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Proveedor no configurado');
  const model = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const genAI = new GoogleGenerativeAI(apiKey);
  const generativeModel = genAI.getGenerativeModel({
    model,
    generationConfig: { temperature: 0.25, responseMimeType: 'application/json' },
  });
  const result = await Promise.race([
    generativeModel.generateContent(prompt),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Tiempo agotado')), TIMEOUT_MS)),
  ]);
  return result.response.text();
}

async function callCloudflare(prompt: string): Promise<string> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) throw new Error('Proveedor no configurado');
  const model = process.env.CLOUDFLARE_TEXT_MODEL || '@cf/meta/llama-3.1-8b-instruct';
  const json = await fetchJson(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.25,
        max_tokens: 700,
      }),
    },
  );
  const content = json?.result?.response;
  if (typeof content !== 'string') throw new Error('Respuesta sin texto');
  return content;
}

const PROVIDERS = {
  gemini: callGemini,
  openrouter: (prompt: string) => callOpenAiCompatible('openrouter', prompt),
  groq: (prompt: string) => callOpenAiCompatible('groq', prompt),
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

export async function answerWithFreeProviders(input: AssistantInput) {
  const providers = configuredProviders();
  if (providers.length === 0) throw new Error('Asistente no configurada');
  const prompt = buildPrompt(input);
  let lastError: unknown = null;
  for (const provider of providers) {
    try {
      return parseAnswer(await PROVIDERS[provider](prompt));
    } catch (error) {
      lastError = error;
      console.warn('[Agrotec assistant] proveedor no disponible; probando siguiente');
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Asistente no disponible');
}
