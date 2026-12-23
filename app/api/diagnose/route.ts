import { NextRequest, NextResponse } from 'next/server';
import { executeTurso } from '@/lib/turso';
import { getServiceSupabase } from '@/lib/supabase';
import { diagnoseWithFreeProviders } from '@/lib/ai-diagnosis';
import { diagnoseWithLocalModel, LOCAL_MODEL_NAME } from '@/lib/local-diagnosis';
import { clientIp, rateLimit, tooMany, sanitizeDiagnosis } from '@/lib/security';
import { recordUsage } from '@/lib/usage';
import { emitDiagnostico, emitRegistro } from '@/lib/crm-emitter';
import sharp from 'sharp';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const imageFile = formData.get('image') as File | null;
    const rawIdentity = String(formData.get('phone_number') || '').trim();
    const province = (formData.get('province') as string) || 'Bioko Norte';
    const organ = (formData.get('organ') as string) || 'fruit';
    const isDemo = formData.get('is_demo') === 'true';
    const forceLocal = isDemo && formData.get('force_local') === 'true';

    if (!imageFile) {
      return NextResponse.json({ error: 'No se ha proporcionado ninguna imagen' }, { status: 400 });
    }
    const PROVINCES = new Set(['Annobón','Bioko Norte','Bioko Sur','Centro Sur','Djibloho','Kie-Ntem','Litoral','Wele-Nzas']);
    const safeProvince = PROVINCES.has(province) ? province : 'Bioko Norte';
    const safeOrgan = ['fruit','leaf','stem','plant'].includes(organ) ? organ : 'fruit';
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
    const base64Image = buffer.toString('base64');
    const mimeType = isPng ? 'image/png' : isWebp ? 'image/webp' : 'image/jpeg';

    const organText = safeOrgan === 'fruit' ? 'fruto o mazorca' : organ === 'leaf' ? 'hoja o follaje' : organ === 'stem' ? 'tallo o tronco' : 'planta completa';
    const CROP_NAMES: Record<string,string> = { cacao:'cacao', yuca:'yuca / mandioca', platano:'plátano / banano', cafe:'café robusta', palma:'palma aceitera', hortalizas:'hortalizas / tomate' };
    const cropHint = CROP_NAMES[String(formData.get('crop') || '')] || '';

    const systemPrompt = `Eres el sistema central de diagnóstico agronómico y fitosanitario de "Agrónomo GE" para Guinea Ecuatorial (Bioko, Río Muni) y África Central y Occidental.
Eres un fitopatólogo experto de nivel internacional (normas FAO / CABI Plantwise / Plantix) especializado en cultivos tropicales:
- Cacao (Theobroma cacao): Mazorca negra (Phytophthora palmivora/megakarya), Moniliasis (Moniliophthora roreri), Escoba de bruja, Antracnosis, Chinches (Sahlbergella singularis / Distantiella theobroma), Barrenador del tallo.
- Yuca / Mandioca (Manihot esculenta): Mosaico de la Yuca (Cassava Mosaic Virus CMD), Mancha parda, Bacteriosis vascular, Ácaro verde.
- Plátano y Banano (Musa): Sigatoka Negra (Mycosphaerella fijiensis), Mal de Panamá (Fusarium oxysporum), Picudo negro (Cosmopolites sordidus).
- Café Robusta (Coffea canephora): Roya del cafeto (Hemileia vastatrix), Broca del fruto (Hypothenemus hampei).
- Palma Aceitera (Elaeis guineensis): Pudrición del cogollo, Marchitez por Fusarium, Anillo rojo.
- Hortalizas y Frutales: Tizón tardío, Mosca blanca, Antracnosis de papaya y mango.

El agricultor indica que está fotografiando: ${organText}.${cropHint ? ` Cultivo indicado por el agricultor: ${cropHint} (úsalo como contexto; si la foto muestra claramente otro cultivo, dilo en crop_detected).` : ''} Provincia: ${safeProvince}.

Debes analizar minuciosamente la muestra botánica y responder ÚNICAMENTE con un JSON válido con esta estructura:
{
  "crop_detected": "Nombre común del cultivo (ej: Cacao Forastero de Bioko)",
  "scientific_name": "Nombre científico en cursiva/latín (ej: Theobroma cacao L.)",
  "organ_analyzed": "${organText}",
  "is_healthy": true o false,
  "condition_detected": "Nombre común de la enfermedad, plaga o 'Cultivo Saludable'",
  "pathogen_scientific": "Nombre científico del patógeno causal (ej: Phytophthora palmivora)",
  "pathogen_category": "fungal" | "bacterial" | "viral" | "pest" | "deficiency" | "abiotic",
  "severity_level": "low" | "moderate" | "critical",
  "severity_percentage": 25,
  "confidence": 0.96,
  "description": "Explicación clara del diagnóstico y cómo afecta la producción",
  "symptoms": [
"Síntoma 1 visible",
"Síntoma 2 visible"
  ],
  "differential_diagnoses": [
{ "condition": "Condición alternativa 1", "probability": 0.15 },
{ "condition": "Condición alternativa 2", "probability": 0.05 }
  ],
  "treatments": {
"organic_home": {
  "title": "Receta Casera Agroecológica (Bajo Coste)",
  "recipe": "Instrucciones prácticas paso a paso con insumos disponibles en Guinea Ecuatorial (ceniza, neem, jabón, poda)",
  "dosage_backpack_15L": "Dosis exacta por cada mochila pulverizadora de 15 Litros (en cucharadas soperas o medidas caseras)",
  "cost_estimate": "0 - 500 FCFA (Insumos locales de finca)"
},
"chemical_commercial": {
  "active_ingredient": "Nombre de la MATERIA ACTIVA oficial (ej: Oxicloruro de Cobre al 50% WP o Mancozeb 80%)",
  "dosage_backpack_15L": "Dosis exacta en cucharadas o tapas dosificadoras por mochila de 15L (ej: 4 cucharadas soperas = 40g)",
  "coverage_estimate": "~35 árboles adultos por mochila",
  "cost_estimate_fcfa": 2000
},
"safety": {
  "phi_days": 14,
  "rei_hours": 24,
  "ppe_required": ["Botas de goma", "Mascarilla de tela o filtro", "Guantes"]
},
"cultural_practices": [
  "Práctica cultural 1 (ej: podar ramas bajas para ventilación)",
  "Práctica cultural 2 (ej: retirar y enterrar mazorcas enfermas a 30cm)"
],
"biological": "Resumen para compatibilidad previa",
"chemical": "Resumen para compatibilidad previa",
"prevention": "Resumen para compatibilidad previa"
  }
}`;

    // 3. Inferencia con proveedores gratuitos en cascada. Las claves viven solo
    // en variables de entorno del servidor; nunca en la APK ni en el repositorio.
    let diagnosticResult: any;
    let aiProvider = 'unknown';
    let aiModel = 'unknown';
    let usedLocalModel = false;
    try {
      if (forceLocal) throw new Error('force_local (verificación del modelo local)');
      const aiResult = await diagnoseWithFreeProviders({
        prompt: `${systemPrompt}\n\nPor favor analiza la imagen adjunta y devuelve ÚNICAMENTE el JSON requerido:`,
        base64Image,
        mimeType,
      });
      diagnosticResult = aiResult.data;
      aiProvider = aiResult.provider;
      aiModel = aiResult.model;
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

    const sanitized = sanitizeDiagnosis(diagnosticResult);
    if (!sanitized) {
      return NextResponse.json({ error: 'Diagnóstico no concluyente. Haz una foto más clara de la planta.', requires_subscription: false }, { status: 422 });
    }
    diagnosticResult = sanitized;

    let diagnosisSaved = false;
    // 5. Guardar diagnóstico en TURSO (las demos no se guardan ni alertan) (Base de datos primaria de 9 GB)
    const diagnosisId = crypto.randomUUID();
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
      diagnosisSaved = true;

      // Descontar escaneo solo si no es demo y no tiene suscripción activa
      if (!isDemo && !isSubscribed && !usedLocalModel && freeLeft > 0) {
        await executeTurso(
          'UPDATE profiles SET free_scans_remaining = MAX(0, free_scans_remaining - 1) WHERE phone_number = ?;',
          [cleanPhone]
        );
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
    if (!isDemo && diagnosisSaved && isPhone) {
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
      data: diagnosticResult,
      diagnosis_id: diagnosisId,
      quota_remaining: 'PRO',
      diagnosis_mode: usedLocalModel ? 'local_model' : 'api_cascade',
      ai_provider: aiProvider,
      ai_model: aiModel
    });

  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Error interno al analizar la planta' }, { status: 500 });
  }
}
