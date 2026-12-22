type AssistantInput = {
  question: string;
  language?: string;
  province?: string;
  diagnosisContext?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
};

// Timeout por intento (no por cascada): con hasta 7 proveedores, 35 s por
// intento haría esperar minutos. 20 s basta para texto y el failover pasa
// al siguiente proveedor sin reintentar el mismo.
const TIMEOUT_MS = 20_000;

export const LANG_NAMES: Record<string, string> = {
  es: 'español de Guinea Ecuatorial', fr: 'français (Gabon)', en: 'English',
  pt: 'português', de: 'Deutsch', ru: 'русский', zh: '中文',
};
export function langName(code?: string): string {
  return LANG_NAMES[(code || 'es').slice(0, 2)] || LANG_NAMES.es;
}

function buildPrompt(input: AssistantInput): string {
  const lang = langName(input.language);
  const history = (input.history || [])
    .slice(-6)
    .map((item) => `${item.role === 'user' ? 'Agricultor' : 'Asistente'}: ${item.content}`)
    .join('\n');

  return `Eres la asistente agrícola de Agrotec para agricultores de Guinea Ecuatorial.
Responde ÚNICAMENTE en ${lang}, claro, práctico y breve (máximo 220 palabras), adaptado a Bioko, Río Muni y cultivos tropicales. Ni una palabra en otro idioma, aunque la consulta o el contexto vengan en español.
Solo respondes consultas agrícolas relacionadas: cultivos, plagas, enfermedades, tratamiento, dosis, prevención, riego, suelo, cosecha y uso de Agrotec.
Si la consulta no es agrícola, redirige amablemente a temas de cultivo.
Seguridad: no inventes dosis de productos químicos; si falta la etiqueta o concentración, pide revisarla y recomienda prudencia, guantes, mascarilla, botas, no aplicar con lluvia inminente y respetar plazos de seguridad. Prioriza medidas culturales y opciones de bajo coste disponibles localmente. No afirmes un diagnóstico definitivo sin foto; sugiere escanear cuando haya síntomas.
No menciones proveedores, modelos, API ni tecnología interna.
Provincia del agricultor: ${input.province || 'Guinea Ecuatorial'}.
${input.diagnosisContext ? `Contexto del último diagnóstico:\n${input.diagnosisContext}\n` : ''}
${history ? `Conversación reciente:\n${history}\n` : ''}
Consulta actual: ${input.question}

Devuelve únicamente JSON válido:
{"answer":"respuesta útil en ${lang}","suggested_questions":["pregunta breve 1 en ${lang}","pregunta breve 2 en ${lang}","pregunta breve 3 en ${lang}"]}`;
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
      const detail =
        json?.error?.message ||
        (typeof json?.error === 'string' ? json.error : null) ||
        json?.errors?.[0]?.message ||
        body.slice(0, 200);
      const error = new Error(detail || `HTTP ${response.status}`) as Error & { status?: number };
      error.status = response.status;
      throw error;
    }
    return json;
  } finally {
    clearTimeout(timeout);
  }
}

type OpenAiCompatibleProvider = 'openrouter' | 'groq' | 'cerebras' | 'sambanova' | 'zai';

// Proveedores OpenAI-compatibles de texto. Solo entran en la cascada si su
// clave existe (ver configuredProviders); sin clave se saltan sin error.
// response_format json_object solo se envía a openrouter/groq, que lo
// soportan seguro; en el resto el parser ya extrae el JSON del texto.
const OPENAI_COMPATIBLE: Record<
  OpenAiCompatibleProvider,
  { endpoint: string; apiKeyEnv: string; modelEnv: string; defaultModel: string; fallbackModels: string[]; jsonObject: boolean }
> = {
  openrouter: {
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    apiKeyEnv: 'OPENROUTER_API_KEY',
    modelEnv: 'OPENROUTER_MODEL',
    defaultModel: 'openrouter/free',
    fallbackModels: ['google/gemma-4-31b-it:free', 'z-ai/glm-5.3:free', 'nvidia/nemotron-3.5-lightning:free', 'google/gemma-4-26b-a4b-it:free'],
    jsonObject: true,
  },
  groq: {
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    apiKeyEnv: 'GROQ_API_KEY',
    modelEnv: 'GROQ_MODEL',
    defaultModel: 'llama-3.3-70b-versatile',
    fallbackModels: ['qwen/qwen3.8-27b', 'llama-3.1-8b-instant', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'],
    jsonObject: true,
  },
  cerebras: {
    endpoint: 'https://api.cerebras.ai/v1/chat/completions',
    apiKeyEnv: 'CEREBRAS_API_KEY',
    modelEnv: 'CEREBRAS_MODEL',
    defaultModel: 'gpt-oss-120b',
    fallbackModels: ['llama-3.3-70b', 'qwen-3-32b'],
    jsonObject: false,
  },
  sambanova: {
    endpoint: 'https://api.sambanova.ai/v1/chat/completions',
    apiKeyEnv: 'SAMBANOVA_API_KEY',
    modelEnv: 'SAMBANOVA_MODEL',
    defaultModel: 'Meta-Llama-3.3-70B-Instruct',
    fallbackModels: ['gpt-oss-120b', 'Meta-Llama-3.1-8B-Instruct'],
    jsonObject: false,
  },
  zai: {
    endpoint: 'https://api.z.ai/api/paas/v4/chat/completions',
    apiKeyEnv: 'ZAI_API_KEY',
    modelEnv: 'ZAI_MODEL',
    defaultModel: 'glm-4.7-flash',
    fallbackModels: ['glm-4.5-flash'],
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
  throw new Error('Respuesta sin texto');
}

async function callOpenAiCompatible(
  provider: OpenAiCompatibleProvider,
  prompt: string,
): Promise<string> {
  const config = OPENAI_COMPATIBLE[provider];
  const apiKey = cleanKey(process.env[config.apiKeyEnv]);
  if (!apiKey) throw new Error('Proveedor no configurado');
  // Modelo de entorno primero, luego default y reservas: un modelo que deja
  // de ser gratuito (404) o agota cuota diaria (429) no tumba al proveedor.
  const models = Array.from(new Set([
    process.env[config.modelEnv], config.defaultModel, ...config.fallbackModels,
  ].filter((m): m is string => Boolean(m))));
  let lastError: unknown = null;
  for (const model of models) {
    try {
      const payload: Record<string, unknown> = {
        model,
        temperature: 0.25,
        max_tokens: 700,
        ...(config.jsonObject ? { response_format: { type: 'json_object' } } : {}),
        messages: [{ role: 'user', content: prompt }],
      };
      if (provider === 'openrouter') payload.provider = { data_collection: 'deny' };
      else if (provider === 'groq' && model.startsWith('qwen/')) payload.reasoning_effort = 'none';
      // GLM-4.7-Flash razona por defecto y puede agotar max_tokens sin responder.
      else if (provider === 'zai') payload.thinking = { type: 'disabled' };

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
      return extractContent(json);
    } catch (error: any) {
      lastError = error;
      console.warn(`[Agrotec assistant] ${provider}/${model} falló`, {
        status: error?.status,
        message: String(error?.message || error).slice(0, 140),
      });
      // 401/403 = clave mala: cambiar de modelo no ayuda.
      if (error?.status === 401 || error?.status === 403) break;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Proveedor no disponible');
}

async function callGemini(prompt: string): Promise<string> {
  const apiKey = cleanKey(process.env.GEMINI_API_KEY);
  if (!apiKey) throw new Error('Proveedor no configurado');
  const models = Array.from(new Set([
    process.env.GEMINI_MODEL, 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite',
    'gemini-2.5-flash', 'gemini-2.0-flash-lite',
  ].filter((m): m is string => Boolean(m))));
  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const genAI = new GoogleGenerativeAI(apiKey);
  let lastError: unknown = null;
  for (const model of models) {
    try {
      const generativeModel = genAI.getGenerativeModel({
        model,
        generationConfig: { temperature: 0.25, responseMimeType: 'application/json' },
      });
      const result = await Promise.race([
        generativeModel.generateContent(prompt),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Tiempo agotado')), TIMEOUT_MS)),
      ]);
      const text = result.response.text();
      if (text && text.trim()) return text;
      throw new Error('Respuesta sin texto');
    } catch (error: any) {
      lastError = error;
      console.warn(`[Agrotec assistant] gemini/${model} falló`, {
        message: String(error?.message || error).slice(0, 140),
      });
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Proveedor no disponible');
}

async function callCloudflare(prompt: string): Promise<string> {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = cleanKey(process.env.CLOUDFLARE_API_TOKEN);
  if (!accountId || !apiToken) throw new Error('Proveedor no configurado');
  // CLOUDFLARE_MODEL en Vercel apunta al modelo de visión (diagnóstico);
  // para texto se usa CLOUDFLARE_TEXT_MODEL o los modelos de texto de reserva.
  const models = Array.from(new Set([
    process.env.CLOUDFLARE_TEXT_MODEL,
    '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    '@cf/meta/llama-3.1-8b-instruct-fast',
    '@cf/meta/llama-3.2-3b-instruct',
  ].filter((m): m is string => Boolean(m))));
  let lastError: unknown = null;
  for (const model of models) {
    try {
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
      // Cloudflare a veces devuelve el JSON ya parseado como objeto.
      if (content && typeof content === 'object') return JSON.stringify(content);
      if (typeof content === 'string' && content.trim()) return content;
      const alt = json?.result?.choices?.[0]?.message?.content;
      if (typeof alt === 'string' && alt.trim()) return alt;
      throw new Error('Respuesta sin texto');
    } catch (error: any) {
      lastError = error;
      console.warn(`[Agrotec assistant] cloudflare/${model} falló`, {
        status: error?.status,
        message: String(error?.message || error).slice(0, 140),
      });
      if (error?.status === 401 || error?.status === 403) break;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Proveedor no disponible');
}

const PROVIDERS = {
  gemini: callGemini,
  openrouter: (prompt: string) => callOpenAiCompatible('openrouter', prompt),
  groq: (prompt: string) => callOpenAiCompatible('groq', prompt),
  cloudflare: callCloudflare,
  cerebras: (prompt: string) => callOpenAiCompatible('cerebras', prompt),
  sambanova: (prompt: string) => callOpenAiCompatible('sambanova', prompt),
  zai: (prompt: string) => callOpenAiCompatible('zai', prompt),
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
  // Sin clave se salta sin error; sin duplicados. Aunque AI_PROVIDER_ORDER
  // venga recortado, todo proveedor con clave entra al final de la cascada:
  // excluir Z.AI/SambaNova/Cerebras fue la causa del 503 total.
  const all = Object.keys(PROVIDERS) as ProviderName[];
  return Array.from(new Set([...requested, ...all])).filter(hasCredentials);
}

export async function answerWithFreeProviders(input: AssistantInput) {
  const providers = configuredProviders();
  if (providers.length === 0) throw new Error('Asistente no configurada');
  const prompt = buildPrompt(input);
  let lastError: unknown = null;
  for (const provider of providers) {
    try {
      return parseAnswer(await PROVIDERS[provider](prompt));
    } catch (error: any) {
      lastError = error;
      console.warn(`[Agrotec assistant] ${provider} no respondió; probando siguiente proveedor`, {
        status: error?.status,
        message: String(error?.message || error).slice(0, 180),
      });
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Asistente no disponible');
}


// Traduce texto (diagnóstico, fichas, legal, noticias) al idioma elegido
// para que la voz lo lea en ese idioma, nunca en español con voz extranjera.
export async function translateForVoice(text: string, language: string): Promise<string> {
  const lang = langName(language);
  const prompt = `Traduce fielmente el siguiente texto agrícola al ${lang}. Conserva cifras, nombres de cultivos y productos. Devuelve únicamente JSON válido: {"text":"traducción completa en ${lang}"}\n\nTexto:\n${text.slice(0, 1200)}`;
  const providers = configuredProviders();
  let lastError: unknown = null;
  for (const provider of providers) {
    try {
      const raw = await PROVIDERS[provider](prompt);
      const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
      const start = cleaned.indexOf('{'); const end = cleaned.lastIndexOf('}');
      if (start >= 0 && end > start) {
        const parsed = JSON.parse(cleaned.slice(start, end + 1));
        if (typeof parsed.text === 'string' && parsed.text.trim()) return parsed.text.trim().slice(0, 1600);
      }
      if (cleaned) return cleaned.slice(0, 1600);
    } catch (error: any) {
      lastError = error;
      console.warn(`[Agrotec translate] ${provider} falló`, {
        status: error?.status,
        message: String(error?.message || error).slice(0, 140),
      });
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Traducción no disponible');
}
