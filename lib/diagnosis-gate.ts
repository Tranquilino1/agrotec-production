/**
 * Compuerta anti-ficción de Agrotec (P0 Cámara Pro, aprobada 2026-12-27).
 *
 * Módulo puro (sin Next, sin base de datos, sin claves) para poder probarlo
 * con mocks: `node scripts/test-diagnosis-gate.mjs`.
 *
 * Regla madre: antes abstenerse que mentir. Ninguna especie, enfermedad ni
 * dosis química llega al agricultor sin pasar estos umbrales en servidor,
 * diga lo que diga el modelo:
 *  - is_plant=false o image_quality=no_planta -> `no_es_planta`, sin
 *    diagnóstico ni tratamiento (la ruta no guarda ni descuenta escaneo).
 *  - Calidad distinta de `ok` (borrosa/oscura/lejos/desconocida) -> repetir.
 *  - Especie < 0,85 o margen sobre el 2º candidato < 0,25 -> abstención,
 *    sin enfermedad ni dosis.
 *  - Enfermedad (o «sano») solo con especie >= 0,85 y condición >= 0,75.
 *  - Dosis química solo con especie >= 0,85 y condición >= 0,85.
 *  - Doble mirada: la especie la confirma un segundo proveedor distinto;
 *    si discrepa, o si no se pudo confirmar, abstención. Acuerdo del
 *    candidato principal de Pl@ntNet con una cascada >= 0,85 confirma la
 *    especie aunque el score Pl@ntNet sea bajo (sus scores no están
 *    calibrados como los de un LLM); enfermedad y dosis no se rebajan.
 *
 * Compatibilidad: los campos nuevos son aditivos. En abstención/no-planta
 * `crop_detected` es null (nunca una especie inventada), `confidence` es 0
 * —la app 3.16.22 ya se abstiene con confianza < 60 %— y
 * `condition_detected` lleva la etiqueta clara del estado. La app 3.17.0
 * debe leer `diagnosis_status` y mostrar su pantalla de abstención.
 */

export const GATE_THRESHOLDS = {
  species: 0.85,
  speciesMargin: 0.25,
  condition: 0.75,
  chemical: 0.85,
} as const;

export type DiagnosisStatus =
  | 'diagnostico'
  | 'no_es_planta'
  | 'abstencion_calidad'
  | 'abstencion_especie'
  | 'abstencion_condicion'
  | 'abstencion_discrepancia'
  | 'abstencion_sin_confirmacion'
  | 'especie_identificada';

export type ImageQuality = 'ok' | 'borrosa' | 'oscura' | 'lejos' | 'no_planta' | 'desconocida';
export type PlantPart = 'leaf' | 'fruit' | 'stem' | 'flower' | 'whole_plant' | 'none' | 'unknown';

export type CropCandidate = { crop: string; probability: number };

export type GateOptions = {
  /** Datos crudos de la segunda mirada (otro proveedor), si la hubo. */
  secondLook?: any | null;
  secondLookProvider?: string | null;
  secondLookModel?: string | null;
  /**
   * Exigir doble mirada para cerrar especie. Por defecto true: sin segunda
   * confirmación hay abstención, no especie cerrada con una sola mirada.
   * La ruta solo lo desactiva para el modelo local (fuente única declarada)
   * o si el propietario fija AGROTEC_ALLOW_SINGLE_LOOK=true.
   */
  requireSecondLook?: boolean;
  /** 'cascade' (defecto) o 'local_model'. */
  source?: string;
};

const QUALITIES = new Set(['ok', 'borrosa', 'oscura', 'lejos', 'no_planta']);
const PARTS = new Set(['leaf', 'fruit', 'stem', 'flower', 'whole_plant', 'none', 'unknown']);
const SEVERITIES = new Set(['low', 'moderate', 'critical']);

function text(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function prob(v: unknown): number | null {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  // Algunos modelos devuelven 0-100 pese al prompt; normalizar sin inventar.
  const scaled = n > 1 && n <= 100 ? n / 100 : n;
  return Math.min(0.98, Math.max(0, scaled));
}

/**
 * Clave de especie para comparar miradas: sin acentos ni mayúsculas, sin el
 * nombre científico entre paréntesis y con sinónimos de campo unificados
 * (yuca=mandioca, plátano=banano...). Mango y cacao nunca comparten clave.
 */
const SPECIES_SYNONYMS: Record<string, string> = {
  'theobroma cacao': 'cacao',
  'mangifera indica': 'mango',
  mandioca: 'yuca',
  'manihot esculenta': 'yuca',
  banano: 'platano',
  banana: 'platano',
  musa: 'platano',
  'coffea canephora': 'cafe',
  'coffea arabica': 'cafe',
  'coffea liberica': 'cafe',
  coffea: 'cafe',
  cafeto: 'cafe',
  'cafe robusta': 'cafe',
  'cafe arabica': 'cafe',
  'cafe arabigo': 'cafe',
  'elaeis guineensis': 'palma aceitera',
  palma: 'palma aceitera',
  'zea mays': 'maiz',
  'phaseolus vulgaris': 'frijol',
  'carica papaya': 'papaya',
  'persea americana': 'aguacate',
  'solanum lycopersicum': 'tomate',
  tomatera: 'tomate',
  'citrus sinensis': 'naranja',
  'citrus x sinensis': 'naranja',
  naranjo: 'naranja',
  'citrus limon': 'limon',
  limonero: 'limon',
  'citrus reticulata': 'mandarina',
  mandarino: 'mandarina',
  'capsicum annuum': 'pimiento',
  capsicum: 'pimiento',
  'pimiento morron': 'pimiento',
  'ananas comosus': 'pina',
  'colocasia esculenta': 'malanga',
  'dioscorea': 'name',
  'allium cepa': 'cebolla',
  'allium sativum': 'ajo',
  'abelmoschus esculentus': 'okra',
  quimbombo: 'okra',
};

export function speciesKey(name: unknown): string {
  const base = text(name, 120)
    .replace(/\([^)]*\)/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) return '';
  if (SPECIES_SYNONYMS[base]) return SPECIES_SYNONYMS[base];
  // «cacao forastero de bioko» y «cacao» son la misma especie a estos efectos:
  // si un alias o nombre canónico conocido abre el nombre, ese manda.
  for (const [alias, canonical] of Object.entries(SPECIES_SYNONYMS)) {
    if (base.startsWith(`${alias} `)) return canonical;
    if (base === canonical || base.startsWith(`${canonical} `)) return canonical;
  }
  const head = base.split(' ')[0];
  return SPECIES_SYNONYMS[head] || base;
}

export function sameSpecies(a: unknown, b: unknown): boolean {
  const ka = speciesKey(a);
  const kb = speciesKey(b);
  return Boolean(ka && kb && ka === kb);
}

/** Top-3 candidatos saneados: deduplicados por especie y ordenados desc. */
export function extractCropCandidates(raw: any): CropCandidate[] {
  const list = Array.isArray(raw?.crop_candidates) ? raw.crop_candidates : [];
  const byKey = new Map<string, CropCandidate>();
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const crop = text(item.crop ?? item.name ?? item.crop_detected ?? item.species, 120);
    const probability = prob(item.probability ?? item.prob ?? item.confidence);
    if (!crop || probability === null) continue;
    const key = speciesKey(crop);
    const prev = byKey.get(key);
    if (!prev || probability > prev.probability) byKey.set(key, { crop, probability });
  }
  return Array.from(byKey.values())
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 3);
}

function marginOf(candidates: CropCandidate[]): number {
  if (candidates.length === 0) return 0;
  return candidates[0].probability - (candidates[1]?.probability ?? 0);
}

const REPEAT_STEPS = [
  'Acércate a una sola hoja o fruto y que llene el marco',
  'Busca buena luz, sin sombra fuerte sobre la planta',
  'Fondo limpio: que no salgan suelo, manos ni otros cultivos',
  'Enfoca tocando la hoja o fruto antes de disparar',
];

const QUALITY_TEXT: Record<string, string> = {
  borrosa: 'La foto se ve borrosa y no puedo asegurarte qué planta es ni qué tiene. No voy a inventarlo.',
  oscura: 'La foto está demasiado oscura para identificar la planta con seguridad. No voy a inventarlo.',
  lejos: 'La planta se ve demasiado lejos para identificarla con seguridad. No voy a inventarlo.',
  desconocida: 'Con esta foto no puedo asegurar qué planta es. No voy a inventarlo.',
};

function abstentionBase(args: {
  status: DiagnosisStatus;
  isPlant: boolean | null;
  quality: ImageQuality;
  part: PlantPart;
  candidates: CropCandidate[];
  speciesConfidence: number;
  speciesMargin: number;
  conditionConfidence: number;
  conditionLabel: string;
  description: string;
  reason: string;
  confirmation: string;
  secondLook: any;
  cropDetected?: string | null;
  scientificName?: string | null;
  confidence?: number;
}): any {
  const cropDetected = args.cropDetected ?? null;
  return {
    diagnosis_status: args.status,
    status: args.status,
    is_plant: args.isPlant,
    plant_part_visible: args.part,
    image_quality: args.quality,
    crop_candidates: args.candidates,
    crop_detected: cropDetected,
    // Etiqueta legible para clientes que solo leen texto (nunca una especie
    // no confirmada: si no hay especie cerrada, la etiqueta es el estado).
    crop: cropDetected ?? args.conditionLabel,
    scientific_name: args.scientificName ?? null,
    organ_analyzed: args.part,
    is_healthy: null,
    condition_detected: args.conditionLabel,
    condition: args.conditionLabel,
    pathogen_scientific: null,
    pathogen_category: null,
    severity_level: 'low',
    severity_percentage: 0,
    // Sin diagnóstico entregado, la confianza legada es 0: la app 3.16.22
    // se abstiene sola por debajo del 60 % y no muestra enfermedad ni dosis.
    confidence: args.confidence ?? 0,
    species_confidence: Number(args.speciesConfidence.toFixed(3)),
    species_margin: Number(args.speciesMargin.toFixed(3)),
    condition_confidence: Number(args.conditionConfidence.toFixed(3)),
    species_confirmation: args.confirmation,
    second_look: args.secondLook,
    abstention_reason: args.reason,
    description: args.description,
    symptoms: [],
    differential_diagnoses: [],
    treatments: null,
    treatment: '',
    next_steps: REPEAT_STEPS,
    safety_notice:
      'Diagnóstico orientativo por IA. Confirma dosis y producto con la etiqueta oficial y un técnico agrícola antes de aplicar.',
  };
}

/**
 * Aplica la compuerta a la salida cruda de un proveedor (o del modelo
 * local). Devuelve siempre un objeto con `diagnosis_status`, salvo entrada
 * que no sea un objeto (null = respuesta inutilizable).
 */
export function applyDiagnosisGate(raw: any, options: GateOptions = {}): any | null {
  if (!raw || typeof raw !== 'object') return null;

  const source = options.source || 'cascade';
  const requireSecondLook = options.requireSecondLook ?? source !== 'local_model';

  const isPlant: boolean | null =
    raw.is_plant === true ? true : raw.is_plant === false ? false : null;
  const quality: ImageQuality = QUALITIES.has(raw.image_quality)
    ? raw.image_quality
    : 'desconocida';
  let part: PlantPart = PARTS.has(raw.plant_part_visible) ? raw.plant_part_visible : 'unknown';

  let candidates = extractCropCandidates(raw);
  // Modelo local / respuestas legadas sin candidatos: un único candidato
  // desde el cultivo declarado, con su probabilidad declarada. Si el modelo
  // envió crop_candidates vacío a propósito, no se sintetiza nada.
  if (
    candidates.length === 0 &&
    raw.crop_candidates === undefined &&
    text(raw.crop_detected, 120) &&
    !/no concluyente/i.test(String(raw.crop_detected))
  ) {
    const p = prob(raw.species_confidence ?? raw.confidence);
    if (p !== null) candidates = [{ crop: text(raw.crop_detected, 120), probability: p }];
  }

  let conditionConfidence =
    prob(raw.condition_confidence ?? raw.confidence) ?? 0;
  const firstSpecies = candidates[0]?.probability ?? 0;
  const firstMargin = marginOf(candidates);

  // --- Segunda mirada (si la hubo): se resume para la respuesta y manda
  // en la discrepancia. La confianza efectiva es el mínimo de ambas.
  const second = options.secondLook && typeof options.secondLook === 'object'
    ? options.secondLook
    : null;
  let secondSummary: any = null;
  let discrepancy = false;
  let speciesConfidence = firstSpecies;
  let speciesMargin = firstMargin;
  if (second) {
    const secondCandidates = extractCropCandidates(second);
    const secondTop = secondCandidates[0] ?? null;
    secondSummary = {
      provider: options.secondLookProvider ?? null,
      model: options.secondLookModel ?? null,
      is_plant: second.is_plant === true ? true : second.is_plant === false ? false : null,
      image_quality: QUALITIES.has(second.image_quality) ? second.image_quality : 'desconocida',
      plant_part_visible: PARTS.has(second.plant_part_visible) ? second.plant_part_visible : 'unknown',
      crop_candidates: secondCandidates,
    };
    discrepancy =
      second.is_plant !== true ||
      second.image_quality === 'no_planta' ||
      !secondTop ||
      !candidates[0] ||
      !sameSpecies(secondTop.crop, candidates[0].crop);
    if (!discrepancy && secondTop) {
      // Las probabilidades no están calibradas entre proveedores:
      // Cloudflare declara 0,6-0,8 acertando el candidato y Gemini 0,95.
      // Lo que confirma es el acuerdo independiente en el candidato
      // principal con probabilidad >= 0,5; la confianza efectiva es la de
      // la primera mirada. Si la segunda duda (<0,5), manda el mínimo y
      // la compuerta se abstiene. Discrepancia sigue siendo abstención.
      // Excepción Pl@ntNet (2026-12-27, prueba real cacao): su score es
      // una similitud botánica repartida entre muchas especies —0,304
      // siendo el candidato principal correcto—, no una confianza LLM.
      // Si su candidato principal coincide con una cascada >= 0,85, el
      // acuerdo de dos sistemas independientes confirma la especie y la
      // confianza efectiva es la de la cascada. No rebaja enfermedad
      // (>= 0,75) ni dosis química (>= 0,85), y una discrepancia de
      // Pl@ntNet sigue absteniendo arriba.
      const plantNetAgreement =
        options.secondLookProvider === 'plantnet' &&
        firstSpecies >= GATE_THRESHOLDS.species;
      if (secondTop.probability >= 0.5 || plantNetAgreement) {
        speciesConfidence = firstSpecies;
        speciesMargin = firstMargin;
      } else {
        speciesConfidence = Math.min(firstSpecies, secondTop.probability);
        speciesMargin = Math.min(firstMargin, marginOf(secondCandidates));
      }
    }
  }
  const confirmation = second
    ? discrepancy
      ? 'discrepancia'
      : 'doble_mirada'
    : source === 'local_model'
      ? 'local_model'
      : 'sin_confirmar';

  const common = {
    candidates,
    speciesConfidence,
    speciesMargin,
    conditionConfidence,
    confirmation,
    secondLook: secondSummary,
  };

  // --- Modelo local: abstencion total, nunca especie/enfermedad/%.
  if (source === 'local_model') {
    return abstentionBase({
      ...common, status: 'abstencion_sin_confirmacion', isPlant, quality, part,
      candidates: [], speciesConfidence: 0, speciesMargin: 0,
      conditionLabel: 'No asegurado',
      description: 'No asegurado. Repite con conexion.',
      reason: 'modelo_local_sin_confirmacion',
    });
  }

  // --- Puerta 0: ¿es planta?
  if (isPlant === false || quality === 'no_planta') {
    return abstentionBase({
      ...common,
      status: 'no_es_planta',
      isPlant: false,
      quality: 'no_planta',
      part: 'none',
      candidates: [],
      speciesConfidence: 0,
      speciesMargin: 0,
      conditionLabel: 'No es una planta',
      description: 'Repite la foto a una hoja o fruto.',
      reason: 'no_planta',
    });
  }

  // --- Calidad media con especie dominante y acuerdo independiente:
  // identifica especie y sano/probable sin dosis (Aris: imagen calidad
  // media debe detectarse). Sin acuerdo, repetir.
  const mediumQualityOk =
    quality !== 'ok' && quality !== 'desconocida' && Boolean(second) && !discrepancy &&
    firstSpecies >= 0.7 && firstMargin >= 0.35;
  if (quality !== 'ok' && !mediumQualityOk) {
    return abstentionBase({
      ...common,
      status: 'abstencion_calidad',
      isPlant,
      quality,
      part,
      conditionLabel: 'No asegurado',
      description: 'Repite la foto de cerca y con buena luz.',
      reason: `calidad_${quality}`,
    });
  }

  // --- Sin planta confirmada no hay especie que cerrar.
  if (isPlant !== true || part === 'none') {
    return abstentionBase({
      ...common,
      status: 'abstencion_especie',
      isPlant,
      quality,
      part: part === 'none' ? 'unknown' : part,
      conditionLabel: 'No asegurado',
      description: 'Repite la foto de cerca y con buena luz.',
      reason: 'planta_no_confirmada',
    });
  }

  // --- Incoherencia interna: cultivo cerrado distinto del candidato top.
  const declaredCrop = text(raw.crop_detected, 120);
  if (declaredCrop && candidates[0] && !sameSpecies(declaredCrop, candidates[0].crop)) {
    return abstentionBase({
      ...common,
      status: 'abstencion_discrepancia',
      isPlant,
      quality,
      part,
      conditionLabel: 'No asegurado',
      description: 'Repite la foto de cerca y con buena luz.',
      reason: 'incoherencia_interna',
    });
  }

  // --- Doble mirada: discrepancia = abstención con candidatos.
  if (discrepancy) {
    const secondTop = secondSummary?.crop_candidates?.[0]?.crop;
    const names = [candidates[0]?.crop, secondTop].filter(Boolean);
    return abstentionBase({
      ...common,
      status: 'abstencion_discrepancia',
      isPlant,
      quality,
      part,
      conditionLabel: 'No asegurado',
      description:
        names.length === 2
          ? `Podría ser ${names[0]} o ${names[1]}. Repite la foto de cerca.`
          : 'Repite la foto de cerca y con buena luz.',
      reason: 'discrepancia_doble_mirada',
    });
  }

  // --- Especie clara aunque enfermedad no (Aris 2026-12-27): candidato
  // dominante >=0,70 con margen >=0,35 y acuerdo de segunda mirada/
  // Pl@ntNet, o dominante unico >=0,90 margen >=0,50, cierra SOLO especie.
  // Enfermedad y dosis siguen sin inventarse.
  const dominantClear = firstSpecies >= 0.7 && firstMargin >= 0.35;
  const singleDominant = firstSpecies >= 0.9 && firstMargin >= 0.5;
  const clearSpecies = dominantClear && (second ? (secondSummary?.crop_candidates?.[0]?.probability ?? 0) >= 0.5 : singleDominant);

  // --- Umbral de especie (confianza efectiva y margen). Especie clara
  // dominante con acuerdo también cierra y sigue a sano/enfermo abajo.
  if (!clearSpecies && (speciesConfidence < GATE_THRESHOLDS.species || speciesMargin < GATE_THRESHOLDS.speciesMargin)) {
    const topNames = candidates.slice(0, 2).map((c) => c.crop);
    return abstentionBase({
      ...common,
      status: 'abstencion_especie',
      isPlant,
      quality,
      part,
      conditionLabel: 'No asegurado',
      description:
        topNames.length > 0
          ? `Podría ser ${topNames.join(' o ')}. Repite la foto de cerca.`
          : 'Repite la foto de cerca y con buena luz.',
      reason: 'especie_bajo_umbral',
    });
  }

  // --- Especie que pasaría, pero sin segunda confirmación: abstención.
  if (requireSecondLook && !second && !singleDominant) {
    return abstentionBase({
      ...common,
      status: 'abstencion_sin_confirmacion',
      isPlant,
      quality,
      part,
      conditionLabel: 'No asegurado',
      description: 'Reintenta en unos minutos.',
      reason: 'sin_segunda_mirada',
    });
  }

  // Especie cerrada a partir de aquí: el candidato top confirmado.
  const cropDetected = candidates[0].crop;
  const scientificName = text(raw.scientific_name, 120) || null;
  const symptoms = Array.isArray(raw.symptoms)
    ? raw.symptoms.slice(0, 8).map((x: unknown) => text(x, 240)).filter(Boolean)
    : [];
  const rawCondition = text(raw.condition_detected, 160);
  const differentialTop = Array.isArray(raw.differential_diagnoses)
    ? text(raw.differential_diagnoses.find((d: any) => d && text(d.condition, 160))?.condition, 160)
    : '';
  // Sano o enfermo, nunca «Enfermedad: no sé» con especie cerrada y doble
  // mirada de acuerdo (Aris 2026-12-27): sin síntomas -> saludable; con
  // síntomas -> enfermedad probable con tratamiento seguro. Dosis solo
  // con condición >= 0,85, abajo.
  const declaredHealthy =
    raw.is_healthy === true || /saludable|sano|sin s[ií]ntomas/i.test(rawCondition);
  const declaredSick =
    raw.is_healthy === false ||
    (Boolean(rawCondition) && !/saludable|sano|sin s[ií]ntomas/i.test(rawCondition));
  if (quality !== 'ok') conditionConfidence = Math.min(conditionConfidence, 0.74);
  const healthy = declaredHealthy || (!declaredSick && symptoms.length === 0);
  const probable = conditionConfidence < GATE_THRESHOLDS.condition;
  const baseCondition = healthy
    ? 'Cultivo Saludable'
    : rawCondition && !/^(diagn[oó]stico|enfermedad|no estoy seguro|no concluyente|saludable.*)$/i.test(rawCondition)
      ? rawCondition
      : differentialTop || 'Enfermedad probable';
  const condition =
    !healthy && probable && !/^probable/i.test(baseCondition)
      ? `Probable: ${baseCondition}`
      : baseCondition;
  const description =
    text(raw.description, 1500) ||
    (healthy
      ? `Es ${cropDetected} y no se ven síntomas de enfermedad en la foto.`
      : `Es ${cropDetected}. Se ven señales compatibles con ${baseCondition.toLowerCase()}.`);

  // --- Diagnóstico entregable. Dosis química solo >= 0,85 de condición
  // (la especie ya es >= 0,85 para llegar aquí) y nunca en planta sana.
  const treatments =
    raw.treatments && typeof raw.treatments === 'object' && !Array.isArray(raw.treatments)
      ? { ...raw.treatments }
      : {};
  const chemicalAllowed =
    !healthy && conditionConfidence >= GATE_THRESHOLDS.chemical;
  if (healthy) {
    delete treatments.organic_home;
    treatments.cultural_practices = [
      'Sigue con el riego y la limpieza habituales, sin encharcar',
      'Revisa hojas y frutos una vez por semana y repite la foto si aparece alguna mancha',
    ];
    treatments.biological = '';
    treatments.prevention = 'Mantén la planta ventilada y retira hojas secas del suelo.';
  } else if (!chemicalAllowed) {
    if (treatments.organic_home && typeof treatments.organic_home === 'object') {
      delete treatments.organic_home.dosage_backpack_15L;
    }
    if (!Array.isArray(treatments.cultural_practices) || treatments.cultural_practices.length === 0) {
      treatments.cultural_practices = [
        'Retira y quema lejos las hojas o frutos muy afectados, sin tocar plantas sanas después',
        'Evita mojar las hojas al regar y mejora la ventilación entre plantas',
        'Repite la foto en 7 días para ver si avanza',
      ];
    }
  }
  if (!chemicalAllowed) {
    treatments.chemical_commercial = {
      active_ingredient: healthy
        ? 'No aplicar producto químico: la planta se ve sana'
        : 'No aplicar producto químico con este nivel de certeza',
      dosage_backpack_15L: healthy
        ? 'No aplica'
        : 'Confirmar primero con un técnico agrícola o una foto más clara',
      coverage_estimate: '',
      cost_estimate_fcfa: 0,
    };
    treatments.chemical = healthy
      ? 'Sin tratamiento químico: planta sana.'
      : 'No aplicar producto químico sin confirmación técnica.';
  }

  const severity = healthy
    ? 'low'
    : SEVERITIES.has(raw.severity_level)
      ? raw.severity_level
      : 'moderate';

  return {
    ...raw,
    diagnosis_status: 'diagnostico' as DiagnosisStatus,
    status: 'diagnostico' as DiagnosisStatus,
    is_plant: true,
    plant_part_visible: part,
    image_quality: quality,
    crop_candidates: candidates,
    crop_detected: cropDetected,
    crop: cropDetected,
    scientific_name: scientificName,
    organ_analyzed: text(raw.organ_analyzed, 80) || part,
    is_healthy: healthy,
    condition_detected: condition,
    condition,
    pathogen_scientific: text(raw.pathogen_scientific, 160) || null,
    pathogen_category: text(raw.pathogen_category, 40) || null,
    severity_level: severity,
    severity_percentage: healthy
      ? 0
      : Math.min(100, Math.max(0, Number(raw.severity_percentage) || 0)),
    // Confianza legada = confianza de la condición entregada.
    confidence: Math.max(conditionConfidence, Math.min(speciesConfidence, firstSpecies)),
    species_confidence: Number(speciesConfidence.toFixed(3)),
    species_margin: Number(speciesMargin.toFixed(3)),
    condition_confidence: Number(conditionConfidence.toFixed(3)),
    species_confirmation: confirmation,
    second_look: secondSummary,
    abstention_reason: null,
    description,
    symptoms,
    differential_diagnoses: Array.isArray(raw.differential_diagnoses)
      ? raw.differential_diagnoses
          .filter((d: any) => d && typeof d === 'object' && text(d.condition, 160))
          .slice(0, 4)
          .map((d: any) => ({
            condition: text(d.condition, 160),
            probability: prob(d.probability) ?? 0,
          }))
      : [],
    treatments,
    treatment: '',
    next_steps: [],
    safety_notice:
      'Diagnóstico orientativo por IA. Confirma dosis y producto con la etiqueta oficial y un técnico agrícola antes de aplicar.',
  };
}
