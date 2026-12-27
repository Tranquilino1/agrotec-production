import { extractCropCandidates, GATE_THRESHOLDS, sameSpecies } from './diagnosis-gate';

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
  /** Órgano declarado por el agricultor: fruit/leaf/stem/plant/unknown. */
  organ?: string;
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
  plantNetCandidates?: { crop: string; probability: number }[] | null;
};

// Presupuesto total de la función (Vercel Hobby corta a los 60 s): el
// 2026-12-27 dos escaneos reales murieron por timeout de función porque
// Pl@ntNet (25 s) + cascada en serie (25 s/proveedor, varios modelos por
// proveedor) superaba los 60 s y la app lo mostraba como «Sin internet».
// Ahora: deadline global de 50 s, Pl@ntNet y cascada EN PARALELO, timeout
// por intento acotado por el tiempo restante y sin empezar intentos que
// ya no caben. La respuesta llega siempre antes del corte de Vercel.
const PROVIDER_TIMEOUT_MS = 4_500;
const PLANTNET_TIMEOUT_MS = 4_500;
const TOTAL_BUDGET_MS = 9_800;

function remainingMs(deadline: number | undefined, cap: number): number {
  if (!deadline) return cap;
  return Math.max(0, Math.min(cap, deadline - Date.now()));
}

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

async function fetchJson(url: string, init: RequestInit, timeoutMs: number = PROVIDER_TIMEOUT_MS): Promise<any> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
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
    // Sin fallback: qwen3.6-27b cerró en Groq (sep-2026) y su 404 tapaba el 429 real.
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

type ProviderCall = DiagnosisInput & { mode?: ParseMode; maxTokens?: number; deadline?: number };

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
  if (remainingMs(input.deadline, PROVIDER_TIMEOUT_MS) < 3_000) break;
  try {
  const payload: Record<string, unknown> = {
    model,
    ...(provider === 'openrouter' ? { models: models.slice(0, 3) } : {}),
    temperature: 0.1,
    max_tokens: input.maxTokens ?? 1100,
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

  if (provider === 'groq') {
    // Qwen en Groq razona por defecto: quema TPM (8.000/min free) y tiempo.
    payload.reasoning_effort = 'none';
    payload.max_tokens = Math.min(input.maxTokens ?? 700, 700);
  } else if (provider === 'openrouter') {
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
  }, remainingMs(input.deadline, PROVIDER_TIMEOUT_MS));

  return { data: parseDiagnosisJson(extractContent(json), input.mode), model: json?.model || model };
  } catch (error: any) {
    lastError = error;
    // 429/402/403 de cuota o pago: otro modelo del mismo proveedor rara
    // vez lo resuelve y quema tiempo; se pasa al siguiente proveedor.
    // OpenRouter ya enruta entre `models` en una sola llamada.
    if (provider === 'openrouter' || [402, 403].includes(error?.status) || (error?.status === 429 && provider !== 'groq')) break;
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
      maxOutputTokens: input.maxTokens ?? 1100,
    },
  });
  // Mismo timeout por intento que el resto de proveedores.
  const result = await Promise.race([
    generativeModel.generateContent([
      input.prompt,
      { inlineData: { data: input.base64Image, mimeType: input.mimeType } },
    ]),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Tiempo agotado')), remainingMs(input.deadline, PROVIDER_TIMEOUT_MS)),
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
  if (remainingMs(input.deadline, PROVIDER_TIMEOUT_MS) < 3_000) break;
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
        max_tokens: input.maxTokens ?? 1100,
      }),
    },
    remainingMs(input.deadline, PROVIDER_TIMEOUT_MS),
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
  const preferred: ProviderName[] = ['groq', 'gemini', 'openrouter', 'cloudflare', 'zai', 'cerebras', 'sambanova'];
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
    // No empezar un proveedor si ya no cabe en el presupuesto: mejor
    // responder abstención honesta que morir por timeout de función.
    if (remainingMs(input.deadline, PROVIDER_TIMEOUT_MS) < 4_000) break;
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
 * Carrera rápida (objetivo <5 s): Pl@ntNet y la cascada ya van en
 * paralelo; aquí los proveedores de la cascada también corren a la vez
 * en oleadas de 3 con timeout de 4,5 s, en vez de en serie (antes:
 * Gemini falla 15 s + OpenRouter 15 s + Cloudflare = 42 s medidos).
 * Salida temprana en cuanto una mirada cierra especie y Pl@ntNet
 * acuerda; si nadie cierra, gana la mejor respuesta de la oleada.
 */
async function runRace(
  providers: ProviderName[],
  input: ProviderCall,
  attempts: DiagnosisAttempt[],
  plantNetPromise: Promise<PlantNetResult | null>,
): Promise<{ data: any; provider: ProviderName; model: string } | null> {
  const rank: Record<string, number> = { groq: 60, gemini: 6, openrouter: 5, cloudflare: 4, zai: 3, cerebras: 1, sambanova: 0 }; // Groq vision verificado en campo: si responde, su mirada gana la carrera
  const scoreOf = (r: { data: any; provider: ProviderName }) => {
    const c = extractCropCandidates(r.data);
    let score = (rank[r.provider] || 0) + (c[0]?.probability || 0) * 50;
    if (wouldCloseSpecies(r.data)) score += 100;
    if (r.data?.is_plant === false) score += 80;
    if (r.data?.image_quality && r.data.image_quality !== 'ok') score += 40;
    return score;
  };
  for (let wave = 0; wave < providers.length; wave += 3) {
    const batch = providers.slice(wave, wave + 3);
    const results: { data: any; provider: ProviderName; model: string }[] = [];
    let plantNet: PlantNetResult | null | undefined;
    plantNetPromise.then((pn) => { plantNet = pn; });
    await new Promise<void>((resolve) => {
      let pending = batch.length;
      const timer = setTimeout(resolve, PROVIDER_TIMEOUT_MS + 300);
      const done = () => { if (--pending <= 0) { clearTimeout(timer); resolve(); } };
      for (const provider of batch) {
        PROVIDERS[provider](input).then((result) => {
          attempts.push({ provider, model: result.model, ok: true });
          const entry = { ...result, provider };
          results.push(entry);
          const top = extractCropCandidates(entry.data)[0];
          const agrees = plantNet && top && sameSpecies(plantNet.candidates[0].crop, top.crop);
          if ((wouldCloseSpecies(entry.data) && agrees) ||
              (entry.data?.is_plant === false && plantNet === null)) {
            clearTimeout(timer); resolve(); return;
          }
          done();
        }, (error: any) => {
          attempts.push({ provider, model: 'configured-model', ok: false,
            status: error?.status, error: String(error?.message || error).slice(0, 200) });
          done();
        });
      }
    });
    if (results.length > 0) {
      results.sort((a, b) => scoreOf(b) - scoreOf(a));
      return results[0];
    }
    if (remainingMs(input.deadline, PROVIDER_TIMEOUT_MS) < 1_500) break;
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
  // Segunda mirada: Groq verificado manda sobre el mas rapido (Cloudflare
  // cerro cebolla/ajo sobre hoja seca); solo si Groq falla gana otro.
  const groqIdx = providers.indexOf('groq');
  if (groqIdx >= 0) {
    try { return await tries[groqIdx]; } catch { /* rota */ }
  }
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
  if (data?.is_plant !== true || data?.image_quality === 'no_planta') return false;
  const candidates = extractCropCandidates(data);
  if (candidates.length === 0) return false;
  const margin = candidates[0].probability - (candidates[1]?.probability ?? 0);
  return (
    candidates[0].probability >= GATE_THRESHOLDS.species &&
    margin >= GATE_THRESHOLDS.speciesMargin
  );
}

/**
 * Pl@ntNet: motor especializado de especie, PRIMERA mirada prioritaria
 * (decisión de Aris 2026-12-27: si es la más efectiva, manda ella; sin
 * cuota, rotan los demás proveedores por prioridad/veracidad).
 * Solo identifica especie: enfermedad y tratamiento siguen viniendo de
 * la cascada IA y pasando la compuerta. La clave vive solo en
 * PLANTNET_API_KEY del servidor y viaja como query param exigido por
 * Pl@ntNet; nunca se registra en logs ni en intentos.
 */
export type PlantNetResult = {
  candidates: { crop: string; probability: number }[];
  scientificName: string | null;
  organ: string;
};

const PLANTNET_ORGANS: Record<string, string> = {
  fruit: 'fruit',
  leaf: 'leaf',
  flower: 'flower',
  stem: 'bark',
  plant: 'auto',
  unknown: 'auto',
};

async function callPlantNet(input: DiagnosisInput & { deadline?: number }): Promise<PlantNetResult> {
  const apiKey = cleanKey(process.env.PLANTNET_API_KEY);
  if (!apiKey) throw new Error('Falta PLANTNET_API_KEY');
  const organ = PLANTNET_ORGANS[input.organ || 'unknown'] || 'auto';
  const form = new FormData();
  const bytes = Buffer.from(input.base64Image, 'base64');
  form.append(
    'images',
    new Blob([bytes], { type: input.mimeType === 'image/png' ? 'image/png' : 'image/jpeg' }),
    input.mimeType === 'image/png' ? 'planta.png' : 'planta.jpg',
  );
  form.append('organs', organ);
  const project = (process.env.PLANTNET_PROJECT || 'all').trim() || 'all';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), remainingMs(input.deadline, PLANTNET_TIMEOUT_MS));
  try {
    const response = await fetch(
      `https://my-api.plantnet.org/v2/identify/${encodeURIComponent(project)}?api-key=${encodeURIComponent(apiKey)}&lang=es`,
      { method: 'POST', body: form, signal: controller.signal },
    );
    const body = await response.text();
    let json: any = null;
    try { json = body ? JSON.parse(body) : null; } catch { json = null; }
    if (!response.ok) {
      // 429 = cuota diaria agotada; 404 = imagen rechazada como no-planta.
      // Ambos rotan a la cascada sin cerrar nada.
      const error = new Error(
        response.status === 429
          ? 'Pl@ntNet sin cuota (429)'
          : response.status === 404
            ? 'Pl@ntNet rechazó la imagen como no-planta (404)'
            : `Pl@ntNet HTTP ${response.status}`,
      ) as Error & { status?: number };
      error.status = response.status;
      throw error;
    }
    const results = Array.isArray(json?.results) ? json.results : [];
    const candidates = results
      .slice(0, 3)
      .map((r: any) => {
        const scientific = r?.species?.scientificNameWithoutAuthor || r?.species?.scientificName || '';
        const common = Array.isArray(r?.species?.commonNames) ? r.species.commonNames[0] : '';
        return {
          crop: String(common || scientific || '').trim(),
          scientific: String(scientific || '').trim() || null,
          probability: Math.min(0.98, Math.max(0, Number(r?.score) || 0)),
        };
      })
      .filter((c: any) => c.crop && c.probability > 0);
    if (candidates.length === 0) throw new Error('Pl@ntNet sin candidatos');
    return {
      candidates: candidates.map(({ crop, probability }: any) => ({ crop, probability })),
      scientificName: candidates[0].scientific,
      organ,
    };
  } finally {
    clearTimeout(timeout);
  }
}

function plantNetSpeciesData(pn: PlantNetResult, part: string): any {
  return {
    is_plant: true,
    plant_part_visible: part === 'bark' ? 'stem' : part === 'auto' ? 'unknown' : part,
    image_quality: 'ok',
    crop_candidates: pn.candidates,
    crop_detected:
      pn.candidates[0].probability >= GATE_THRESHOLDS.species ? pn.candidates[0].crop : null,
  };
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
  const deadline = Date.now() + TOTAL_BUDGET_MS;

  // 1) Pl@ntNet (prioridad de especie) y 2) cascada IA (enfermedad,
  // calidad, is_plant, tratamiento) EN PARALELO: la fusión necesita
  // ambos, pero en serie sumaban timeouts y la función moría a los 60 s.
  // Si Pl@ntNet no tiene clave/cuota (429), rechaza no-planta (404) o
  // falla, se registra el intento y manda la cascada como hasta ahora.
  const plantNetPromise: Promise<PlantNetResult | null> = cleanKey(process.env.PLANTNET_API_KEY)
    ? callPlantNet({ ...input, deadline }).then(
        (result) => {
          attempts.push({ provider: 'plantnet', model: 'plantnet-identify', ok: true });
          return result;
        },
        (error: any) => {
          attempts.push({
            provider: 'plantnet', model: 'plantnet-identify', ok: false,
            status: error?.status,
            error: String(error?.message || error).slice(0, 200),
          });
          console.warn('[Agrotec AI] Pl@ntNet no disponible; rota cascada', {
            status: error?.status,
          });
          return null;
        },
      )
    : Promise.resolve(null);
  const [plantNet, first] = await Promise.all([
    plantNetPromise,
    runRace(providers, { ...input, mode: 'diagnosis', deadline }, attempts, plantNetPromise),
  ]);
  if (!first) {
    const summary = attempts
      .map((attempt) => `${attempt.provider}${attempt.status ? ` HTTP ${attempt.status}` : ''}`)
      .join(', ');
    throw new Error(`Todos los proveedores gratuitos fallaron o agotaron cuota: ${summary}`);
  }

  let secondLook: SecondLookResult | null = null;
  let secondLookStatus: DiagnosisProviderResult['secondLookStatus'] = 'not_needed';

  // 3) Fusión Pl@ntNet prioritaria: si Pl@ntNet cierra especie con alta
  // confianza y margen, su especie manda sobre la cascada salvo
  // contradicción fuerte (cascada también >= umbral con otra especie):
  // ahí la compuerta se abstiene por discrepancia. Enfermedad y dosis
  // siguen saliendo de la cascada y de los umbrales de la compuerta.
  if (plantNet && first.data?.is_plant === true && first.data?.image_quality !== 'no_planta') {
    const pnTop = plantNet.candidates[0];
    const pnMargin = pnTop.probability - (plantNet.candidates[1]?.probability ?? 0);
    const cascadeCandidates = extractCropCandidates(first.data);
    const cascadeTop = cascadeCandidates[0];
    const strongContradiction =
      cascadeTop &&
      cascadeTop.probability >= GATE_THRESHOLDS.species &&
      !sameSpecies(cascadeTop.crop, pnTop.crop);
    const part = first.data.plant_part_visible || 'unknown';
    if (pnTop.probability >= GATE_THRESHOLDS.species && pnMargin >= GATE_THRESHOLDS.speciesMargin) {
      const cascadeSpeciesData = {
        is_plant: true,
        plant_part_visible: part,
        image_quality: first.data.image_quality || 'ok',
        crop_candidates: cascadeCandidates,
        crop_detected: cascadeTop?.crop ?? null,
      };
      first.data = {
        ...first.data,
        crop_candidates: plantNet.candidates,
        crop_detected: pnTop.crop,
        scientific_name: plantNet.scientificName || first.data.scientific_name || null,
      };
      // Segunda mirada para la compuerta: si la cascada contradice fuerte,
      // su especie discrepa y hay abstención; si acuerda o duda, Pl@ntNet
      // confirma su propia especie prioritaria.
      // Pl@ntNet >=0,85 con margen es especialista botánico: manda su
      // especie aunque un LLM diga otra (mango podrido -> papaya). La
      // enfermedad de la cascada queda como probable sin dosis.
      if (strongContradiction) {
        first.data.condition_confidence = Math.min(Number(first.data.condition_confidence) || 0, 0.74);
        first.data.description = '';
      }
      secondLook = { data: plantNetSpeciesData(plantNet, part), provider: 'plantnet', model: 'plantnet-identify' };
      secondLookStatus = 'completed';
      return { ...first, attempts, secondLook, secondLookStatus, plantNetCandidates: plantNet?.candidates ?? null };
    }
    // Pl@ntNet no cierra solo: si la cascada cerraría y Pl@ntNet acuerda
    // en el candidato principal, Pl@ntNet confirma como segunda mirada
    // prioritaria sin gastar otro proveedor. Si discrepa con score
    // relevante, también manda su discrepancia a la compuerta.
    if (wouldCloseSpecies(first.data) && cascadeTop) {
      if (sameSpecies(pnTop.crop, cascadeTop.crop) || pnTop.probability >= 0.5) {
        secondLook = {
          data: plantNetSpeciesData(plantNet, part),
          provider: 'plantnet',
          model: 'plantnet-identify',
        };
        secondLookStatus = 'completed';
        return { ...first, attempts, secondLook, secondLookStatus, plantNetCandidates: plantNet?.candidates ?? null };
      }
    }
  }

  // Doble mirada de especie con un proveedor DISTINTO del primero. El
  // prompt de especie es independiente (sin cultivo indicado ni resultado
  // previo) para que confirme de verdad y no copie la primera respuesta.
  if (input.speciesPrompt && wouldCloseSpecies(first.data)) {
    const second = await runParallel(
      providers.filter((p) => p !== first.provider),
      { ...input, prompt: input.speciesPrompt, mode: 'species', maxTokens: 500, deadline },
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

  return { ...first, attempts, secondLook, secondLookStatus, plantNetCandidates: plantNet?.candidates ?? null };
}
