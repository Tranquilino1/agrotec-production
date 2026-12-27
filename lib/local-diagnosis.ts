import path from 'path';

/**
 * Fallback local alojado en Vercel: clasificador ONNX ligero (MIT)
 * DrUkachi/ktt-crop-disease-classifier, MobileNetV3-Small INT8, 5 clases.
 * Entra solo cuando la cascada de APIs gratuitas falla o agota cuota.
 * Alcance honesto: mancha angular del frijol, mosaico de la yuca,
 * hoja sana (maíz), tizón norteño del maíz y roya común del maíz.
 * No es un VLM: no diagnostica cacao ni otras enfermedades fuera de
 * esas 5 clases; con baja confianza devuelve resultado no concluyente.
 */

export const LOCAL_MODEL_NAME = 'DrUkachi/ktt-crop-disease-classifier';
const CLASSES = ['bean_spot', 'cassava_mosaic', 'healthy', 'maize_blight', 'maize_rust'] as const;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];
const CONFIDENCE_THRESHOLD = 0.85; // cerrado y sobreconfiado fuera de dominio: umbral alto
const CONFIDENCE_CAP = 0.78;

type ClassInfo = {
  crop: string;
  scientific: string;
  condition: string;
  pathogen: string;
  category: string;
  healthy: boolean;
  severity: 'low' | 'moderate' | 'critical';
  symptoms: string[];
  organic: string;
  organicDosage: string;
  chemical: string;
  chemicalDosage: string;
  cultural: string[];
};

const CLASS_INFO: Record<(typeof CLASSES)[number], ClassInfo> = {
  bean_spot: {
    crop: 'Frijol',
    scientific: 'Phaseolus vulgaris',
    condition: 'Mancha angular de la hoja',
    pathogen: 'Pseudocercospora griseola',
    category: 'fungal',
    healthy: false,
    severity: 'moderate',
    symptoms: ['Manchas angulares delimitadas por las nervaduras', 'Amarillamiento alrededor de las lesiones'],
    organic: 'Retira hojas muy afectadas, mejora ventilación entre plantas y aplica caldo bordelés suave o extracto de neem según disponibilidad local.',
    organicDosage: 'Neem: 50 ml de aceite emulsionado por mochila de 15 L, al atardecer.',
    chemical: 'Mancozeb 80% WP o clorotalonil, solo si está registrado localmente para frijol.',
    chemicalDosage: 'Mancozeb: 30-40 g por mochila de 15 L (confirmar etiqueta del producto).',
    cultural: ['Rotar cultivos y no sembrar frijol tras frijol', 'Evitar mojar el follaje al regar', 'Eliminar restos de cosecha enfermos'],
  },
  cassava_mosaic: {
    crop: 'Yuca / Mandioca',
    scientific: 'Manihot esculenta',
    condition: 'Mosaico de la yuca (CMD)',
    pathogen: 'Cassava mosaic begomovirus',
    category: 'viral',
    healthy: false,
    severity: 'moderate',
    symptoms: ['Mosaico verde claro/amarillo en hojas jóvenes', 'Deformación y reducción del tamaño foliar'],
    organic: 'No hay cura para plantas infectadas: arranca y destruye plantas muy afectadas y controla la mosca blanca con trampas amarillas y neem.',
    organicDosage: 'Neem: 50 ml de aceite emulsionado por mochila de 15 L contra mosca blanca.',
    chemical: 'Insecticida contra mosca blanca solo si está registrado localmente; no cura el virus.',
    chemicalDosage: 'Según etiqueta del producto registrado; priorizar control cultural.',
    cultural: ['Usar esquejes sanos certificados libres de virus', 'Eliminar plantas con síntomas graves (roguing)', 'Variedades tolerantes cuando estén disponibles'],
  },
  healthy: {
    crop: 'Hoja sin síntomas evidentes',
    scientific: '',
    condition: 'Cultivo Saludable (sin síntomas en el alcance local)',
    pathogen: '',
    category: 'abiotic',
    healthy: true,
    severity: 'low',
    symptoms: ['Sin lesiones claras compatibles con las clases del modelo local'],
    organic: 'Mantén nutrición y riego equilibrados y sigue observando semanalmente.',
    organicDosage: 'Sin tratamiento necesario por ahora.',
    chemical: 'No aplicar fungicida sin síntomas.',
    chemicalDosage: 'No aplica.',
    cultural: ['Inspección semanal del envés de las hojas', 'Buena ventilación y drenaje'],
  },
  maize_blight: {
    crop: 'Maíz',
    scientific: 'Zea mays',
    condition: 'Tizón norteño de la hoja del maíz',
    pathogen: 'Exserohilum turcicum',
    category: 'fungal',
    healthy: false,
    severity: 'moderate',
    symptoms: ['Lesiones alargadas grisáceas en forma de cigarro', 'Secado progresivo desde hojas bajas'],
    organic: 'Retira hojas muy afectadas, mejora ventilación y aplica caldo bordelés suave si hay disponibilidad.',
    organicDosage: 'Caldo bordelés al 0,5%: 75 g de sulfato de cobre + 75 g de cal por mochila de 15 L.',
    chemical: 'Mancozeb 80% WP o azoxistrobina, solo si está registrado localmente para maíz.',
    chemicalDosage: 'Mancozeb: 30-40 g por mochila de 15 L (confirmar etiqueta).',
    cultural: ['Rotación de cultivos', 'Eliminar restos de maíz enfermos', 'Variedades tolerantes'],
  },
  maize_rust: {
    crop: 'Maíz',
    scientific: 'Zea mays',
    condition: 'Roya común del maíz',
    pathogen: 'Puccinia sorghi',
    category: 'fungal',
    healthy: false,
    severity: 'moderate',
    symptoms: ['Pústulas anaranjadas/marrones en ambas caras de la hoja', 'Amarillamiento en infecciones fuertes'],
    organic: 'Mejora ventilación, evita exceso de nitrógeno y retira hojas muy afectadas.',
    organicDosage: 'Neem: 50 ml de aceite emulsionado por mochila de 15 L como apoyo.',
    chemical: 'Mancozeb 80% WP o triazol registrado localmente para maíz.',
    chemicalDosage: 'Mancozeb: 30-40 g por mochila de 15 L (confirmar etiqueta).',
    cultural: ['Siembra temprana', 'Variedades tolerantes', 'Eliminar restos enfermos'],
  },
};

let sessionPromise: Promise<any> | null = null;

async function getSession(): Promise<any> {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const ort = await import('onnxruntime-node');
      const modelPath = path.join(process.cwd(), 'models', 'agrotec-local.onnx');
      return ort.InferenceSession.create(modelPath, {
        executionProviders: ['cpu'],
        intraOpNumThreads: 1,
        interOpNumThreads: 1,
      });
    })();
  }
  return sessionPromise;
}

function softmax(logits: number[]): number[] {
  const max = Math.max(...logits);
  const exps = logits.map((v) => Math.exp(v - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((v) => v / sum);
}

export type LocalDiagnosisResult = {
  data: any;
  probabilities: Record<string, number>;
};

export async function diagnoseWithLocalModel(
  imageBuffer: Buffer,
  organ: string,
): Promise<LocalDiagnosisResult> {
  const sharp = (await import('sharp')).default;
  const ort = await import('onnxruntime-node');

  const { data: pixels } = await sharp(imageBuffer)
    .rotate()
    .resize(224, 224, { fit: 'cover' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const input = new Float32Array(3 * 224 * 224);
  for (let i = 0; i < 224 * 224; i++) {
    for (let c = 0; c < 3; c++) {
      input[c * 224 * 224 + i] = (pixels[i * 3 + c] / 255 - MEAN[c]) / STD[c];
    }
  }

  const session = await getSession();
  const inputName = session.inputNames[0];
  const output = await session.run({
    [inputName]: new ort.Tensor('float32', input, [1, 3, 224, 224]),
  });
  const logits = Array.from(output[session.outputNames[0]].data as Float32Array);
  const probs = softmax(logits);
  const ranked = CLASSES.map((label, i) => ({ label, p: probs[i] })).sort((a, b) => b.p - a.p);
  const top = ranked[0];
  const probabilities: Record<string, number> = {};
  ranked.forEach(({ label, p }) => { probabilities[label] = Number(p.toFixed(4)); });

  const organText = organ === 'fruit' ? 'fruto o mazorca' : organ === 'leaf' ? 'hoja o follaje' : organ === 'stem' ? 'tallo o tronco' : organ === 'plant' ? 'planta completa' : 'no indicado';
  // Candidatos de especie para la compuerta anti-ficción: probabilidad por
  // cultivo agregando clases del mismo cultivo (tizón+roya = maíz). La
  // clase «healthy» no identifica especie y no entra como candidata.
  const cropByLabel: Record<string, string | null> = {
    bean_spot: 'Frijol', cassava_mosaic: 'Yuca / Mandioca', healthy: null,
    maize_blight: 'Maíz', maize_rust: 'Maíz',
  };
  const cropProb = new Map<string, number>();
  for (const { label, p } of ranked) {
    const crop = cropByLabel[label];
    if (crop) cropProb.set(crop, (cropProb.get(crop) ?? 0) + p);
  }
  const cropCandidates = Array.from(cropProb.entries())
    .map(([crop, probability]) => ({ crop, probability: Number(probability.toFixed(4)) }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 3);
  const base = {
    organ_analyzed: organText,
    diagnosis_mode: 'local_model',
    local_model: {
      name: LOCAL_MODEL_NAME,
      license: 'MIT',
      classes: [...CLASSES],
      note: 'Modelo local alojado en Vercel; alcance limitado a 5 clases. No sustituye al diagnóstico completo ni a un agrónomo.',
    },
    local_probabilities: probabilities,
  };

  // Entrenado solo con hojas. Órgano no indicado (unknown, nuevo defecto)
  // se intenta igual con el umbral alto; fruto/tallo/planta explícitos no.
  if ((organ !== 'leaf' && organ !== 'unknown') || top.p < CONFIDENCE_THRESHOLD) {
    return {
      probabilities,
      data: {
        ...base,
        // Compuerta anti-ficción: sin especie cerrada ni planta confirmada.
        is_plant: null,
        plant_part_visible: organ === 'fruit' || organ === 'stem' ? organ : 'unknown',
        image_quality: organ === 'leaf' || organ === 'unknown' ? 'desconocida' : 'ok',
        crop_candidates: cropCandidates,
        crop_detected: null,
        scientific_name: '',
        is_healthy: false,
        condition_detected: 'Diagnóstico local no concluyente',
        pathogen_scientific: '',
        pathogen_category: 'abiotic',
        severity_level: 'low',
        severity_percentage: 0,
        confidence: Number(Math.min(top.p, 0.6).toFixed(2)),
        condition_confidence: Number(Math.min(top.p, 0.6).toFixed(2)),
        description:
          organ !== 'leaf' && organ !== 'unknown'
          ? 'Las API gratuitas no respondieron y el modelo local alojado en el servidor solo clasifica hojas de frijol, yuca y maíz; no diagnostica frutos, tallos ni cacao. No se inventa una enfermedad: reintenta cuando vuelva la cuota gratuita o fotografía una hoja si el cultivo es yuca, maíz o frijol.'
          : 'Las API gratuitas no respondieron y el modelo local alojado en el servidor no reconoció la foto con suficiente confianza dentro de sus 5 clases (frijol, yuca y maíz). No se inventa una enfermedad: repite la foto de una hoja con buena luz o reintenta cuando vuelva la cuota gratuita.',
        symptoms: ['Sin coincidencia clara con las clases del modelo local'],
        differential_diagnoses: ranked.slice(0, 2).map(({ label, p }) => ({
          condition: CLASS_INFO[label].condition,
          probability: Number(p.toFixed(2)),
        })),
        treatments: {
          organic_home: { title: 'Qué hacer ahora', recipe: 'Aísla la planta si sospechas contagio, retira solo material muy dañado y fotografía una hoja afectada sobre fondo simple.', dosage_backpack_15L: 'Sin tratamiento hasta confirmar diagnóstico.', cost_estimate: '0 FCFA' },
          chemical_commercial: { active_ingredient: 'No aplicar sin diagnóstico confirmado', dosage_backpack_15L: 'No aplica', coverage_estimate: '', cost_estimate_fcfa: 0 },
          safety: { phi_days: 0, rei_hours: 0, ppe_required: ['Guantes'] },
          cultural_practices: ['Repetir foto con buena luz', 'Consultar a un técnico agrícola si los síntomas avanzan'],
          biological: 'Sin tratamiento hasta confirmar.',
          chemical: 'Sin tratamiento hasta confirmar.',
          prevention: 'Observación y foto más clara.',
        },
      },
    };
  }

  const info = CLASS_INFO[top.label];
  return {
    probabilities,
    data: {
      ...base,
      // Compuerta anti-ficción: la clase «healthy» no identifica especie,
      // así que no cierra cultivo; las clases de enfermedad sí, con los
      // candidatos agregados por cultivo y condición capada a 0,78 (la
      // dosis química queda fuera por umbral, como debe ser).
      is_plant: true,
      plant_part_visible: 'leaf',
      image_quality: 'ok',
      crop_candidates: info.healthy ? [] : cropCandidates,
      crop_detected: info.healthy ? null : info.crop,
      scientific_name: info.scientific,
      is_healthy: info.healthy,
      condition_detected: info.condition,
      pathogen_scientific: info.pathogen,
      pathogen_category: info.category,
      severity_level: info.severity,
      severity_percentage: info.healthy ? 0 : 25,
      confidence: Number(Math.min(top.p, CONFIDENCE_CAP).toFixed(2)),
      condition_confidence: Number(Math.min(top.p, CONFIDENCE_CAP).toFixed(2)),
      description:
        `Diagnóstico de respaldo con el modelo local alojado en el servidor (sin gastar cuota de API). ` +
        `Coincide con «${info.condition}» dentro de su alcance limitado de 5 clases; confirma con observación en campo o un agrónomo antes de tratar.`,
      symptoms: info.symptoms,
      differential_diagnoses: ranked.slice(1, 3).map(({ label, p }) => ({
        condition: CLASS_INFO[label].condition,
        probability: Number(p.toFixed(2)),
      })),
      treatments: {
        organic_home: { title: 'Receta Casera Agroecológica (Bajo Coste)', recipe: info.organic, dosage_backpack_15L: info.organicDosage, cost_estimate: '0 - 500 FCFA (Insumos locales de finca)' },
        chemical_commercial: { active_ingredient: info.chemical, dosage_backpack_15L: info.chemicalDosage, coverage_estimate: '~35 plantas por mochila', cost_estimate_fcfa: 2000 },
        safety: { phi_days: 14, rei_hours: 24, ppe_required: ['Botas de goma', 'Mascarilla', 'Guantes'] },
        cultural_practices: info.cultural,
        biological: info.organic,
        chemical: info.chemical,
        prevention: info.cultural.join('. '),
      },
    },
  };
}
