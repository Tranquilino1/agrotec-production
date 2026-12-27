import { NextRequest, NextResponse } from 'next/server';
import { executeTurso } from '@/lib/turso';
import { getServiceSupabase } from '@/lib/supabase';
import { diagnoseWithFreeProviders } from '@/lib/ai-diagnosis';
import { diagnoseWithLocalModel, LOCAL_MODEL_NAME } from '@/lib/local-diagnosis';
import { clientIp, rateLimit, tooMany, sanitizeDiagnosis } from '@/lib/security';
import { recordUsage } from '@/lib/usage';
import { emitDiagnostico, emitRegistro } from '@/lib/crm-emitter';
import sharp from 'sharp';
import { autoCropSubject } from '@/lib/subject-crop';

// Cascada + doble mirada pueden encadenar varios intentos de proveedor.
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const imageFile = formData.get('image') as File | null;
    const rawIdentity = String(formData.get('phone_number') || '').trim();
    const province = (formData.get('province') as string) || 'Bioko Norte';
    // Órgano por defecto unknown: nunca asumir fruto/mazorca si el
    // agricultor no lo indicó (eso empujaba a inventar mazorca de cacao).
    const organ = (formData.get('organ') as string) || 'unknown';
    const isDemo = formData.get('is_demo') === 'true';
    const forceLocal = isDemo && formData.get('force_local') === 'true';

    if (!imageFile) {
      return NextResponse.json({ error: 'No se ha proporcionado ninguna imagen' }, { status: 400 });
    }
    const PROVINCES = new Set(['Annobón','Bioko Norte','Bioko Sur','Centro Sur','Djibloho','Kie-Ntem','Litoral','Wele-Nzas']);
    const safeProvince = PROVINCES.has(province) ? province : 'Bioko Norte';
    const safeOrgan = ['fruit','leaf','stem','plant','unknown'].includes(organ) ? organ : 'unknown';
    // Guest-first identity: Android/iOS send an installation id
    // (android-<uuid>) in phone_number. A real phone is optional and
    // never required to scan; quota is enforced by IP + device below.
    const compactIdentity = rawIdentity.replace(/[\s()-]/g, '');
    const isGuestId = /^(android|ios|web)-[A-Za-z0-9-]{8,64}$/.test(rawIdentity);
    const isPhone = /^\+?\d{9,15}$/.test(compactIdentity);
    const identity = isGuestId ? rawIdentity : isPhone ? compactIdentity : 'guest';
    const ip = clientIp(req);
    const deviceId = String(formData.get('device_id') || formData.get('client_id') || (isGuestId ? rawIdentity : 'unknown')).slice(0, 80);
    if (!(await rateLimit(`diagnose:min:${ip}:${deviceId}`, 30, 60))) return tooMany();
    // Unlimited mode (owner decision): no daily/demo scan cap.

    const cleanPhone = identity;

    // 1. Verificar suscripción o cuota gratuita en TURSO (Base de datos primaria)
    let isSubscribed = false;
    let freeLeft = 5;

    if (!isDemo) {
      try {
        const userRes = await executeTurso(
          'SELECT * FROM profiles WHERE phone_number = ? LIMIT 1;',
          [cleanPhone]
        );

        if (userRes.rows.length > 0) {
          const prof = userRes.rows[0];
          const expiresAt = prof.subscription_expires_at ? new Date(prof.subscription_expires_at) : null;
          isSubscribed = Boolean(prof.is_subscribed && expiresAt && expiresAt > new Date());
          freeLeft = typeof prof.free_scans_remaining === 'number' ? prof.free_scans_remaining : 5;
        } else {
          // Inicializar usuario en Turso
          const newId = crypto.randomUUID();
          await executeTurso(
            `INSERT INTO profiles (id, phone_number, full_name, province, free_scans_remaining, is_subscribed)
             VALUES (?, ?, 'Agricultor GE', ?, 5, 0);`,
            [newId, cleanPhone, safeProvince]
          );
          emitRegistro({ profileId: newId, phone: isPhone ? cleanPhone : null,
                         ciudad: safeProvince, plan: 'gratuito' });
        }
      } catch (dbErr) {
        console.warn('[Turso Profile Query Warning]:', dbErr);
      }

      // Unlimited mode: free-scan balance never blocks scanning.
    }

    // 2. Convertir imagen a base64 para la IA
    const bytes = await imageFile.arrayBuffer();
    const buffer = Buffer.from(bytes);
    if (buffer.length < 1024 || buffer.length > 8 * 1024 * 1024) {
      return NextResponse.json({ error: 'Imagen no válida (tamaño)' }, { status: 400 });
    }
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8;
    const isPng = buffer.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]));
    const isWebp = buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP';
    if (!isJpeg && !isPng && !isWebp) {
      return NextResponse.json({ error: 'El archivo no es una imagen válida' }, { status: 400 });
    }
    let meta;
    try { meta = await sharp(buffer).metadata(); } catch {
      return NextResponse.json({ error: 'Imagen corrupta o no legible' }, { status: 400 });
    }
    if (!meta.width || !meta.height || meta.width < 64 || meta.height < 64 || meta.width > 8000 || meta.height > 8000) {
      return NextResponse.json({ error: 'Dimensiones de imagen no válidas' }, { status: 400 });
    }
    // Para la IA basta 1280 px: la foto completa de 2048 px hacía agotar
    // el timeout de Z.AI/Gemini y la segunda mirada nunca confirmaba.
    // La foto original no se altera en el móvil del agricultor.
    // Auto-recorte del sujeto (fruto/hoja) antes de identificar: encaja
    // la planta y quita mano/suelo/fondo que confundían a los modelos.
    const startedAt = Date.now();
    const cropped = isDemo && formData.get('auto_crop') === 'false'
      ? { buffer: await sharp(buffer).rotate().resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 86 }).toBuffer(), applied: false, bbox: null }
      : await autoCropSubject(buffer);
    let aiBuffer: Buffer = cropped.buffer;
    const base64Image = aiBuffer.toString('base64');
    const mimeType = 'image/jpeg';

    const organText = safeOrgan === 'fruit' ? 'fruto' : safeOrgan === 'leaf' ? 'hoja o follaje' : safeOrgan === 'stem' ? 'tallo o tronco' : safeOrgan === 'plant' ? 'planta completa' : 'no indicado';
    const CROP_NAMES: Record<string,string> = { cacao:'cacao', yuca:'yuca / mandioca', platano:'plátano / banano', cafe:'café robusta', palma:'palma aceitera', hortalizas:'hortalizas / tomate' };
    const cropHint = CROP_NAMES[String(formData.get('crop') || '')] || '';

    // Compuerta anti-ficción (P0): el prompt ya no obliga a rellenar un
    // cultivo ni trae ejemplo de cacao que ancle la respuesta. Primero se
    // declara si hay planta y la calidad de la foto; el cultivo puede ser
    // null y abstenerse es una respuesta válida y preferible a inventar.
    // Los umbrales los impone además el servidor (lib/diagnosis-gate.ts).
    const systemPrompt = `Eres el sistema de diagnóstico agronómico de Agrotec para Guinea Ecuatorial (Bioko, Río Muni) y África Central y Occidental, con criterio de fitopatólogo (normas FAO / CABI Plantwise).
Conoces, entre otros, estos cultivos y problemas frecuentes, pero la lista NO es cerrada y NO debes forzar la foto dentro de ella: si la foto muestra otro cultivo o frutal, nómbralo por lo que se ve; si no se puede asegurar, abstente con candidatos.
- Café robusta (Coffea canephora): roya, broca del fruto.
- Cacao (Theobroma cacao): mazorca negra, moniliasis, escoba de bruja, antracnosis, chinches.
- Frutales (mango, papaya, aguacate, cítricos y otros): antracnosis, mosca de la fruta, manchas foliares.
- Hortalizas (tomate y otras): tizón tardío, mosca blanca, manchas bacterianas.
- Palma aceitera (Elaeis guineensis): pudrición del cogollo, marchitez por Fusarium, anillo rojo.
- Plátano y banano (Musa): sigatoka negra, mal de Panamá, picudo negro.
- Yuca / mandioca (Manihot esculenta): mosaico (CMD), mancha parda, bacteriosis, ácaro verde.

${safeOrgan === 'unknown'
  ? 'El agricultor NO indicó qué parte fotografió: declara tú plant_part_visible según lo que se vea en la foto. No asumas que es un fruto.'
  : `El agricultor indica que fotografió: ${organText}. Contrástalo con la foto: si la foto muestra otra cosa, manda la foto y declara plant_part_visible según lo visible.`}${cropHint ? ` El agricultor cree que el cultivo es ${cropHint}, pero eso es solo contexto, NO evidencia: si la foto no lo muestra con claridad, no lo rellenes.` : ''} Provincia: ${safeProvince}.

REGLAS DE VERDAD (obligatorias, por encima de completar el JSON):
1. Primero mira si hay planta. Si la foto muestra suelo, cemento, una mano, una persona, un animal, un objeto o cualquier cosa sin hoja/fruto/planta identificable: is_plant=false, image_quality="no_planta", plant_part_visible="none", crop_candidates=[], crop_detected=null, condition_detected=null, treatments=null. Nunca inventes un cultivo para una foto sin planta.
2. image_quality: "ok" solo si la parte de la planta se ve nítida, con luz suficiente y de cerca; "borrosa" si está desenfocada o movida; "oscura" si falta luz; "lejos" si la planta se ve pequeña o mezclada con el fondo; "no_planta" si no hay planta. Si la calidad no es "ok", no diagnostiques enfermedad ni des tratamiento: crop_detected=null y treatments=null.
3. crop_candidates: hasta 3 especies candidatas con probabilidad honesta entre 0 y 1, ordenadas de mayor a menor. Si dudas entre dos especies parecidas, reparte la probabilidad entre ambas; no infles la primera.
4. crop_detected solo si is_plant=true, la calidad es "ok" y la especie principal alcanza al menos 0.85 de probabilidad con margen claro sobre la segunda. En cualquier otro caso crop_detected=null y condition_detected=null, sin enfermedad ni tratamiento.
5. condition_confidence es tu probabilidad honesta de la condición entre 0 y 1. Con la especie asegurada declara siempre sano o enfermo: is_healthy=true y condition_detected="Cultivo Saludable" si no se ven síntomas; is_healthy=false y nombra la enfermedad más probable si se ven síntomas, aunque condition_confidence sea 0.55-0.74 (el servidor la mostrará como probable). Nunca dejes la condición en blanco con especie asegurada. Dosis química o casera solo si condition_confidence >= 0.85; por debajo, tratamiento cultural seguro sin dosis y el apartado químico debe decir que no se aplique producto sin confirmación.
6. Describe solo síntomas visibles en la foto. No inventes síntomas, dosis ni productos que no puedas justificar con lo que se ve.

Responde ÚNICAMENTE con un JSON válido con esta estructura (los valores entre comillas describen el contenido; usa null donde las reglas lo exijan):
{
  "is_plant": true o false,
  "plant_part_visible": "leaf" | "fruit" | "stem" | "flower" | "whole_plant" | "none" | "unknown",
  "image_quality": "ok" | "borrosa" | "oscura" | "lejos" | "no_planta",
  "crop_candidates": [
    { "crop": "nombre común de la especie candidata principal", "probability": 0.0 },
    { "crop": "segunda especie candidata", "probability": 0.0 },
    { "crop": "tercera especie candidata", "probability": 0.0 }
  ],
  "crop_detected": "nombre común del cultivo asegurado, o null si no se puede asegurar o no hay planta",
  "scientific_name": "nombre científico del cultivo asegurado, o null",
  "organ_analyzed": "parte analizada según la foto",
  "is_healthy": true, false o null si no hay diagnóstico,
  "condition_detected": "nombre común de la enfermedad o plaga, 'Cultivo Saludable', o null si no hay diagnóstico",
  "pathogen_scientific": "nombre científico del patógeno causal, o null",
  "pathogen_category": "fungal" | "bacterial" | "viral" | "pest" | "deficiency" | "abiotic" | null,
  "severity_level": "low" | "moderate" | "critical" | null,
  "severity_percentage": 0,
  "condition_confidence": 0.0,
  "confidence": 0.0,
  "description": "explicación clara basada solo en lo visible; si te abstienes, el motivo en lenguaje de campo y cómo repetir la foto",
  "symptoms": ["síntoma visible en la foto"],
  "differential_diagnoses": [
    { "condition": "condición alternativa", "probability": 0.0 }
  ],
  "treatments": {
    "organic_home": {
      "title": "Receta Casera Agroecológica (Bajo Coste)",
      "recipe": "instrucciones prácticas paso a paso con insumos disponibles en Guinea Ecuatorial",
      "dosage_backpack_15L": "dosis por mochila pulverizadora de 15 litros en medidas caseras, solo si está justificada",
      "cost_estimate": "estimación de coste en FCFA con insumos locales"
    },
    "chemical_commercial": {
      "active_ingredient": "materia activa oficial registrada para ese cultivo y problema, o indicación de no aplicar sin confirmación",
      "dosage_backpack_15L": "dosis exacta por mochila de 15 litros según etiqueta, solo si condition_confidence >= 0.85",
      "coverage_estimate": "cobertura aproximada por mochila",
      "cost_estimate_fcfa": 0
    },
    "safety": {
      "phi_days": 0,
      "rei_hours": 0,
      "ppe_required": ["equipo de protección necesario"]
    },
    "cultural_practices": ["práctica cultural concreta para este caso"],
    "biological": "resumen para compatibilidad previa",
    "chemical": "resumen para compatibilidad previa",
    "prevention": "resumen para compatibilidad previa"
  }
}`;

    // Segunda mirada independiente de especie: sin cultivo indicado, sin
    // órgano declarado y sin el resultado de la primera, para que confirme
    // de verdad. La ejecuta otro proveedor de la cascada (coste cero) y
    // solo cuando la primera mirada cerraría especie.
    const speciesPrompt = `Mira la foto adjunta y di solo qué planta se ve, sin diagnosticar enfermedad ni proponer tratamiento. Si no se ve una hoja, un fruto o una planta identificable (suelo, cemento, mano, persona, animal u objeto), dilo: no inventes un cultivo. Si la foto está borrosa, oscura o la planta se ve lejos, decláralo en image_quality. Reparte la probabilidad con honestidad entre hasta 3 especies candidatas; si dudas entre dos parecidas, no infles la primera.
Responde ÚNICAMENTE con un JSON válido:
{
  "is_plant": true o false,
  "plant_part_visible": "leaf" | "fruit" | "stem" | "flower" | "whole_plant" | "none" | "unknown",
  "image_quality": "ok" | "borrosa" | "oscura" | "lejos" | "no_planta",
  "crop_candidates": [
    { "crop": "nombre común de la especie candidata principal", "probability": 0.0 },
    { "crop": "segunda especie candidata", "probability": 0.0 },
    { "crop": "tercera especie candidata", "probability": 0.0 }
  ],
  "crop_detected": "nombre común del cultivo si la especie principal alcanza al menos 0.85 con margen claro, o null en caso contrario"
}`;

    // 3. Inferencia con proveedores gratuitos en cascada. Las claves viven solo
    // en variables de entorno del servidor; nunca en la APK ni en el repositorio.
    let diagnosticResult: any;
    let aiProvider = 'unknown';
    let aiModel = 'unknown';
    let usedLocalModel = false;
    let secondLook: { data: any; provider: string; model: string } | null = null;
    let secondLookStatus: string = 'not_needed';
    let aiAttempts: any[] = [];
    let plantNetCandidates: any = null;
    try {
      if (forceLocal) throw new Error('force_local (verificación del modelo local)');
      const aiResult = await diagnoseWithFreeProviders({
        prompt: `${systemPrompt}\n\nPor favor analiza la imagen adjunta y devuelve ÚNICAMENTE el JSON requerido:`,
        speciesPrompt,
        base64Image,
        mimeType,
        organ: safeOrgan,
      });
      diagnosticResult = aiResult.data;
      aiProvider = aiResult.provider;
      aiModel = aiResult.model;
      secondLook = aiResult.secondLook;
      secondLookStatus = aiResult.secondLookStatus;
      aiAttempts = aiResult.attempts || [];
      plantNetCandidates = aiResult.plantNetCandidates ?? null;
    } catch (aiError: any) {
      // Último fallback: modelo local alojado en Vercel (sin cuota ni claves).
      try {
        const local = await diagnoseWithLocalModel(buffer, safeOrgan);
        diagnosticResult = local.data;
        aiProvider = 'local_model';
        aiModel = LOCAL_MODEL_NAME;
        usedLocalModel = true;
      } catch (localError: any) {
        return NextResponse.json(
          {
            error: 'El escáner de IA no está disponible ahora mismo o agotó la cuota gratuita. Inténtalo más tarde; no se descontó ningún escaneo.',
            requires_subscription: false,
          },
          { status: 503 },
        );
      }
    }

    // Compuerta anti-ficción en servidor: umbrales de especie/condición/
    // dosis y doble mirada. Sin segunda confirmación (salvo modelo local,
    // fuente única declarada, o AGROTEC_ALLOW_SINGLE_LOOK=true fijado por
    // el propietario) no se cierra especie.
    const allowSingleLook = process.env.AGROTEC_ALLOW_SINGLE_LOOK === 'true';
    const sanitized = sanitizeDiagnosis(diagnosticResult, {
      secondLook: secondLook?.data ?? null,
      secondLookProvider: secondLook?.provider ?? null,
      secondLookModel: secondLook?.model ?? null,
      requireSecondLook: !usedLocalModel && !allowSingleLook,
      source: usedLocalModel ? 'local_model' : 'cascade',
    });
    if (!sanitized) {
      return NextResponse.json({ error: 'Diagnóstico no concluyente. Haz una foto más clara de la planta.', requires_subscription: false }, { status: 422 });
    }
    diagnosticResult = sanitized;

    // Abstención / no es planta: respuesta clara con HTTP 200 (la app
    // 3.16.22 se abstiene por confidence=0 y la 3.17.0 lee
    // diagnosis_status), SIN guardar como diagnóstico, SIN alerta, SIN
    // respaldo y SIN descontar escaneo. Solo se registra el consumo de
    // cuota del proveedor para el monitor de uso.
    if (diagnosticResult.diagnosis_status !== 'diagnostico') {
      if (!usedLocalModel) await recordUsage('diagnose');
      return NextResponse.json({
        success: true,
        status: diagnosticResult.diagnosis_status,
        diagnosis_status: diagnosticResult.diagnosis_status,
        data: diagnosticResult,
        diagnosis_id: null,
        quota_remaining: 'PRO',
        scan_discounted: false,
        saved: false,
        diagnosis_mode: usedLocalModel ? 'local_model' : 'api_cascade',
        ai_provider: aiProvider,
        ai_model: aiModel,
        second_look_status: secondLookStatus,
        second_look_provider: secondLook?.provider ?? null,
        second_look_model: secondLook?.model ?? null,
        auto_crop: cropped.applied,
        elapsed_ms: Date.now() - startedAt,
        ...(isDemo ? { attempts: aiAttempts, plantnet_candidates: plantNetCandidates } : {}),
      });
    }

    // 5. Guardar diagnóstico en TURSO (las demos no se guardan ni alertan) (Base de datos primaria de 9 GB)
    const diagnosisId = crypto.randomUUID();
    let savedDiagnosis = false;
    let scanDiscounted = false;
    if (!isDemo) try {
      await executeTurso(
        `INSERT INTO plant_diagnoses (
          id, phone_number, image_url, crop_detected, scientific_name, 
          is_healthy, condition_detected, severity, confidence, description, 
          symptoms_json, treatments_json, province
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          diagnosisId,
          cleanPhone,
          'pwa-capture-' + Date.now(),
          diagnosticResult.crop_detected,
          diagnosticResult.scientific_name,
          diagnosticResult.is_healthy ? 1 : 0,
          diagnosticResult.condition_detected,
          diagnosticResult.severity_level || diagnosticResult.severity || 'Moderada',
          diagnosticResult.confidence,
          diagnosticResult.description,
          JSON.stringify(diagnosticResult.symptoms || []),
          JSON.stringify(diagnosticResult.treatments || {}),
          safeProvince
        ]
      );
      savedDiagnosis = true;

      // Descontar escaneo solo si no es demo y no tiene suscripción activa
      if (!isDemo && !isSubscribed && !usedLocalModel && freeLeft > 0) {
        await executeTurso(
          'UPDATE profiles SET free_scans_remaining = MAX(0, free_scans_remaining - 1) WHERE phone_number = ?;',
          [cleanPhone]
        );
        scanDiscounted = true;
      }

      // Si la severidad es crítica o alta, registrar alerta epidemiológica
      if (!isDemo && diagnosticResult.confidence >= 0.85 && (diagnosticResult.severity_level === 'critical' || diagnosticResult.severity === 'Alta') && !diagnosticResult.is_healthy) {
        const alertId = crypto.randomUUID();
        await executeTurso(
          `INSERT INTO outbreak_alerts (id, disease_name, crop, province, alert_level, description)
           VALUES (?, ?, ?, ?, 'Naranja', ?);`,
          [
            alertId,
            diagnosticResult.condition_detected,
            diagnosticResult.crop_detected,
            safeProvince,
            `Brote detectado en ${safeProvince} con severidad ${diagnosticResult.severity_level || 'Crítica'}.`
          ]
        );
      }
    } catch (tursoErr) {
      console.warn('[Turso Diagnosis Save Warning]:', tursoErr);
    }

    // 6. Respaldo secundario en Supabase (si está configurado)
    if (!isDemo) try {
      const supabase = getServiceSupabase();
      await supabase.from('plant_diagnoses').insert({
        phone_number: cleanPhone,
        image_url: 'pwa-storage',
        crop_detected: diagnosticResult.crop_detected,
        condition_detected: diagnosticResult.condition_detected,
        province: safeProvince
      });
    } catch (supaErr) {
      // Respaldo silencioso
    }

    if (!usedLocalModel) await recordUsage('diagnose');
    // CRM AiDA: solo diagnóstico guardado y con identidad real (no invitado/demo)
    if (!isDemo && savedDiagnosis && isPhone) {
      emitDiagnostico({
        diagnosisId, phone: cleanPhone,
        cultivo: diagnosticResult.crop_detected,
        condicion: diagnosticResult.condition_detected,
        confianza: diagnosticResult.confidence,
        severidad: diagnosticResult.severity_level || diagnosticResult.severity,
        ciudad: safeProvince, // provincia, nunca GPS ni dirección
        plan: isSubscribed ? 'premium' : 'gratuito',
      });
    }
    return NextResponse.json({
      success: true,
      status: diagnosticResult.diagnosis_status,
      diagnosis_status: diagnosticResult.diagnosis_status,
      data: diagnosticResult,
      diagnosis_id: diagnosisId,
      quota_remaining: 'PRO',
      scan_discounted: scanDiscounted,
      saved: savedDiagnosis,
      diagnosis_mode: usedLocalModel ? 'local_model' : 'api_cascade',
      ai_provider: aiProvider,
      ai_model: aiModel,
      second_look_status: secondLookStatus,
      second_look_provider: secondLook?.provider ?? null,
      second_look_model: secondLook?.model ?? null,
      auto_crop: cropped.applied,
      elapsed_ms: Date.now() - startedAt,
        ...(isDemo ? { attempts: aiAttempts, plantnet_candidates: plantNetCandidates } : {}),
    });

  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Error interno al analizar la planta' }, { status: 500 });
  }
}
