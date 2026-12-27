import { extractCropCandidates, GATE_THRESHOLDS } from './diagnosis-gate';

type DiagnosisInput = {
  prompt: string;
  /**
   * Prompt ligero e independiente de identificación de especie para la
   * doble mirada anti-ficción. Si se pasa, tras una primera mirada que
   * cerraría especie se pide confirmación a OTRO proveedor de la cascada
   * (coste cero: son los mismos proveedores gratuitos; la segunda mirada
   * solo se gasta cuando la primera pasaría el umbral de especie).
   */
  speciesPrompt?: string;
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

export type SecondLookResult = {
  data: any;
  provider: string;
  model: string;
};

export type DiagnosisProviderResult = {
  data: any;
  provider: string;
  model: string;
  attempts: DiagnosisAttempt[];
  /** Segunda mirada de especie, si se pidió y algún otro proveedor respondió. */
  secondLook: SecondLookResult | null;
  /**
   * completed: hubo segunda mirada (la compuerta decide si discrepa).
   * unavailable: se necesitaba y ningún otro proveedor respondió.
   * not_needed: la primera mirada ya se abstiene (no planta, mala calidad
   * o especie bajo umbral) y no se gasta cuota en confirmar una abstención.
   */
  secondLookStatus: 'completed' | 'unavailable' | 'not_needed';
};

// Timeout por intento (no por cascada): con hasta 7 proveedores, 45 s por
// intento haría esperar minutos al agricultor. 25 s basta para visión y el
// failover pasa al siguiente proveedor sin reintentar el mismo.
const PROVIDER_TIMEOUT_MS = 25_000;

type ParseMode = 'diagnosis' | 'species';

function parseDiagnosisJson(text: string, mode: ParseMode = 'diagnosis'): any {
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
  // Puerta 0 obligatoria: sin is_plant/calidad/candidatos la respuesta no
  // puede pasar la compuerta y se descarta como intento fallido (failover
  // al siguiente proveedor), en vez de rellenar un cultivo por defecto.
  // crop_detected debe estar presente pero puede ser null (no es planta o
  // especie no asegurada): presencia, no valor.
  const gateFields = ['is_plant', 'plant_part_visible', 'image_quality', 'crop_candidates', 'crop_detected'];
  const required =
    mode === 'species'
      ? gateFields
      : [
          ...gateFields,
          'is_healthy',
          'condition_detected',
          'severity_level',
          'condition_confidence',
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
  { endpoint: string; apiKeyEnv: string; modelEnv: string; defaultModel: string; fallbackModels?: string[]; jsonObject: boolean }
> = {
  openrouter: {
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    apiKeyEnv: 'OPENROUTER_API_KEY',
    modelEnv: 'OPENROUTER_MODEL',
    defaultModel: 'nvidia/nemotron-3.5-super-vl:free',
    fallbackModels: ['google/gemma-4-31b-it:free', 'google/gemma-4-26b-a4b-it:free', 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free'],
    jsonObject: true,
  },
  groq: {
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    apiKeyEnv: 'GROQ_API_KEY',
    modelEnv: 'GROQ_MODEL',
    defaultModel: 'qwen/qwen3.8-27b',
    fallbackModels: ['qwen/qwen3.6-27b'],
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

type ProviderCall = DiagnosisInput & { mode?: ParseMode; maxTokens?: number };

async function callOpenAiCompatible(
  provider: OpenAiCompatibleProvider,
  input: ProviderCall,
): Promise<{ data: any; model: string }> {
  const config = OPENAI_COMPATIBLE[provider];
  const apiKey = cleanKey(process.env[config.apiKeyEnv]);
  if (!apiKey) throw new Error(`Falta ${config.apiKeyEnv}`);

  // El modelo de entorno puede haber quedado obsoleto o ser de texto
  // (Groq devolvía «content must be a string»): se prueba primero y, si
  // falla, los modelos de visión vigentes del proveedor. Nunca se cierra
  // especie con un modelo que no vio la foto.
  const models = Array.from(new Set([
    process.env[config.modelEnv] || config.defaultModel,
    config.defaultModel,
    ...(config.fallbackModels || []),
  ].filter(Boolean)));
  let lastError: any = null;
  for (const model of models) {
  try {
  const payload: Record<string, unknown> = {
    model,
    ...(provider === 'openrouter' ? { models } : {}),
    temperature: 0.1,
    max_tokens: input.maxTokens ?? 1800,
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
  } else if (provider === 'zai') {
    // Sin razonamiento largo: la segunda mirada debe responder en segundos
    // y el nivel de concurrencia gratuito de Z.AI es 1.
    payload.thinking = { type: 'disabled' };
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

  return { data: parseDiagnosisJson(extractContent(json), input.mode), model: json?.model || model };
  } catch (error: any) {
    lastError = error;
    // 429/402/403 de cuota o pago: otro modelo del mismo proveedor rara
    // vez lo resuelve y quema tiempo; se pasa al siguiente proveedor.
    // OpenRouter ya enruta entre `models` en una sola llamada.
    if (provider === 'openrouter' || [402, 403, 429].includes(error?.status)) break;
  }
  }
  throw lastError || new Error(`Sin modelo de visión disponible en ${provider}`);
}

async function callGemini(input: ProviderCall): Promise<{ data: any; model: string }> {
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
      maxOutputTokens: input.maxTokens ?? 1800,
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
  return { data: parseDiagnosisJson(result.response.text(), input.mode), model };
}

async function callCloudflare(input: ProviderCall): Promise<{ data: any; model: string }> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) {
    throw new Error('Faltan CLOUDFLARE_ACCOUNT_ID o CLOUDFLARE_API_TOKEN');
  }
  const cfModels = Array.from(new Set([process.env.CLOUDFLARE_MODEL, '@cf/meta/llama-4-scout-17b-16e-instruct', '@cf/qwen/qwen3.8-27b'].filter(Boolean))) as string[];
  let cfError: any = null;
  for (const model of cfModels) {
  try {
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
        max_tokens: input.maxTokens ?? 1800,
      }),
    },
  );
  const content = json?.result?.response ?? json?.result?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new Error('Respuesta de Cloudflare sin texto');
  return { data: parseDiagnosisJson(content, input.mode), model };
  } catch (error: any) { cfError = error; }
  }
  throw cfError || new Error('Cloudflare sin modelo de visión disponible');
}

const PROVIDERS = {
  gemini: callGemini,
  openrouter: (input: ProviderCall) => callOpenAiCompatible('openrouter', input),
  groq: (input: ProviderCall) => callOpenAiCompatible('groq', input),
  cloudflare: callCloudflare,
  cerebras: (input: ProviderCall) => callOpenAiCompatible('cerebras', input),
  sambanova: (input: ProviderCall) => callOpenAiCompatible('sambanova', input),
  zai: (input: ProviderCall) => callOpenAiCompatible('zai', input),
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

  // Sin clave se salta sin error; sin duplicados. Orden de calidad de
  // visión probado en campo (dic-2026): Gemini cierra especie con
  // confianza calibrada; Cloudflare Llama-4-Scout acierta el candidato
  // pero declara 0,6-0,8 y como primera mirada dejaba todo en
  // abstención. El orden de entorno ya no manda sobre esta evidencia.
  const preferred: ProviderName[] = ['gemini', 'openrouter', 'cloudflare', 'zai', 'groq', 'cerebras', 'sambanova'];
  const configured = Array.from(new Set(requested)).filter(hasCredentials);
  return preferred.filter((p) => configured.includes(p));
}

/** Primera respuesta válida de la cascada, saltando proveedores excluidos. */
async function runCascade(
  providers: ProviderName[],
  input: ProviderCall,
  attempts: DiagnosisAttempt[],
  exclude?: ProviderName,
  maxAttempts?: number,
): Promise<{ data: any; provider: ProviderName; model: string } | null> {
  let tried = 0;
  for (const provider of providers) {
    if (provider === exclude) continue;
    // La segunda mirada se acota en intentos: cada timeout son 25 s y el
    // agricultor no puede esperar minutos por una confirmación.
    if (maxAttempts !== undefined && tried >= maxAttempts) break;
    tried += 1;
    try {
      const result = await PROVIDERS[provider](input);
      attempts.push({ provider, model: result.model, ok: true });
      return { ...result, provider };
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
  return null;
}

/**
 * Segunda mirada en paralelo: todos los demás proveedores a la vez y gana
 * la primera respuesta válida. En serie, 6 proveedores x 25 s hacían que
 * la confirmación casi nunca llegara (abstención permanente en campo).
 * Cada proveedor sigue siendo independiente de la primera mirada.
 */
async function runParallel(
  providers: ProviderName[],
  input: ProviderCall,
  attempts: DiagnosisAttempt[],
): Promise<{ data: any; provider: ProviderName; model: string } | null> {
  if (providers.length === 0) return null;
  const tries = providers.map(async (provider) => {
    try {
      const result = await PROVIDERS[provider](input);
      attempts.push({ provider, model: result.model, ok: true });
      return { ...result, provider };
    } catch (error: any) {
      attempts.push({
        provider, model: 'configured-model', ok: false,
        status: error?.status,
        error: String(error?.message || error).slice(0, 300),
      });
      console.warn(`[Agrotec AI] segunda mirada ${provider} no respondió`, {
        status: error?.status,
        message: String(error?.message || error).slice(0, 180),
      });
      throw error;
    }
  });
  try {
    return await Promise.any(tries);
  } catch {
    return null;
  }
}

/**
 * ¿La primera mirada cerraría especie? Solo entonces merece gastar una
 * segunda mirada: confirmar una abstención (no planta, mala calidad o
 * especie dudosa) quemaría cuota gratuita sin cambiar el resultado.
 */
function wouldCloseSpecies(data: any): boolean {
  if (data?.is_plant !== true || data?.image_quality !== 'ok') return false;
  const candidates = extractCropCandidates(data);
  if (candidates.length === 0) return false;
  const margin = candidates[0].probability - (candidates[1]?.probability ?? 0);
  return (
    candidates[0].probability >= GATE_THRESHOLDS.species &&
    margin >= GATE_THRESHOLDS.speciesMargin
  );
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
  const first = await runCascade(providers, { ...input, mode: 'diagnosis' }, attempts);
  if (!first) {
    const summary = attempts
      .map((attempt) => `${attempt.provider}${attempt.status ? ` HTTP ${attempt.status}` : ''}`)
      .join(', ');
    throw new Error(`Todos los proveedores gratuitos fallaron o agotaron cuota: ${summary}`);
  }

  // Doble mirada de especie con un proveedor DISTINTO del primero. El
  // prompt de especie es independiente (sin cultivo indicado ni resultado
  // previo) para que confirme de verdad y no copie la primera respuesta.
  let secondLook: SecondLookResult | null = null;
  let secondLookStatus: DiagnosisProviderResult['secondLookStatus'] = 'not_needed';
  if (input.speciesPrompt && wouldCloseSpecies(first.data)) {
    const second = await runParallel(
      providers.filter((p) => p !== first.provider),
      { ...input, prompt: input.speciesPrompt, mode: 'species', maxTokens: 500 },
      attempts,
    );
    if (second) {
      secondLook = { data: second.data, provider: second.provider, model: second.model };
      secondLookStatus = 'completed';
    } else {
      // Sin confirmación no se inventa acuerdo: la compuerta se abstiene.
      secondLookStatus = 'unavailable';
    }
  }

  return { ...first, attempts, secondLook, secondLookStatus };
}
