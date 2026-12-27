#!/usr/bin/env node
/**
 * Pruebas locales (sin red ni claves reales) de la compuerta anti-ficción
 * de Agrotec (P0 Cámara Pro): compila el código REAL de
 * lib/diagnosis-gate.ts y lib/ai-diagnosis.ts a un directorio temporal y
 * verifica umbrales, abstenciones y la doble mirada con fetch mockeado.
 *
 * Uso: node scripts/test-diagnosis-gate.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = mkdtempSync(path.join(tmpdir(), 'agrotec-gate-test-'));

try {
  execFileSync(
    process.execPath,
    [
      path.join(repoRoot, 'node_modules/typescript/bin/tsc'),
      'lib/diagnosis-gate.ts',
      'lib/ai-diagnosis.ts',
      '--outDir', outDir,
      '--module', 'commonjs',
      '--target', 'es2022',
      '--moduleResolution', 'node',
      '--lib', 'es2022,dom',
      '--esModuleInterop',
      '--skipLibCheck',
    ],
    { cwd: repoRoot, stdio: 'inherit' },
  );

  const require = createRequire(import.meta.url);
  const { applyDiagnosisGate, speciesKey, sameSpecies } = require(path.join(outDir, 'diagnosis-gate.js'));
  const { diagnoseWithFreeProviders } = require(path.join(outDir, 'ai-diagnosis.js'));

  const CHEMICAL = {
    organic_home: { title: 'Casera', recipe: 'Neem', dosage_backpack_15L: '50 ml', cost_estimate: '0 FCFA' },
    chemical_commercial: {
      active_ingredient: 'Materia activa de prueba',
      dosage_backpack_15L: 'DOSIS_QUIMICA_DE_PRUEBA',
      coverage_estimate: '~35 plantas',
      cost_estimate_fcfa: 2000,
    },
    safety: { phi_days: 14, rei_hours: 24, ppe_required: ['Guantes'] },
    cultural_practices: ['Podar'],
    biological: 'neem',
    chemical: 'DOSIS_QUIMICA_DE_PRUEBA',
    prevention: 'ventilar',
  };

  // Diagnóstico fuerte de partida; cada caso degrada una sola cosa.
  const strong = (overrides = {}) => ({
    is_plant: true,
    plant_part_visible: 'fruit',
    image_quality: 'ok',
    crop_candidates: [
      { crop: 'Mango', probability: 0.93 },
      { crop: 'Cacao', probability: 0.04 },
      { crop: 'Papaya', probability: 0.02 },
    ],
    crop_detected: 'Mango',
    scientific_name: 'Mangifera indica',
    organ_analyzed: 'fruto',
    is_healthy: false,
    condition_detected: 'Antracnosis',
    pathogen_scientific: 'Colletotrichum gloeosporioides',
    pathogen_category: 'fungal',
    severity_level: 'moderate',
    severity_percentage: 25,
    condition_confidence: 0.9,
    confidence: 0.9,
    description: 'Manchas hundidas visibles en el fruto.',
    symptoms: ['Manchas hundidas'],
    differential_diagnoses: [],
    treatments: structuredClone(CHEMICAL),
    ...overrides,
  });
  const secondMango = {
    is_plant: true,
    plant_part_visible: 'fruit',
    image_quality: 'ok',
    crop_candidates: [
      { crop: 'mango', probability: 0.91 },
      { crop: 'cacao', probability: 0.05 },
    ],
    crop_detected: 'mango',
  };
  const gate = (raw, options = {}) =>
    applyDiagnosisGate(raw, { secondLook: secondMango, secondLookProvider: 'mock2', ...options });

  // --- Sinónimos/claves: mango nunca es cacao; yuca=mandioca.
  assert.equal(speciesKey('Cacao Forastero de Bioko'), 'cacao');
  assert.equal(sameSpecies('Mango', 'Cacao'), false);
  assert.equal(sameSpecies('Yuca', 'mandioca'), true);
  assert.equal(sameSpecies('Plátano', 'banano'), true);
  assert.equal(sameSpecies('Cafeto arábico', 'Café robusta'), true);
  assert.equal(sameSpecies('Naranjo dulce', 'Naranja'), true);
  assert.equal(sameSpecies('Capsicum annuum', 'Pimiento'), true);
  assert.equal(sameSpecies('Mango', 'Papaya'), false);
  console.log('PASS claves de especie (mango != cacao, sinónimos unificados)');

  // --- Puerta 0: suelo/cemento -> no_es_planta, sin cultivo ni tratamiento.
  let r = gate(strong({
    is_plant: false,
    plant_part_visible: 'none',
    image_quality: 'no_planta',
    crop_candidates: [{ crop: 'Cacao', probability: 0.99 }],
    crop_detected: 'Cacao',
  }));
  assert.equal(r.diagnosis_status, 'no_es_planta');
  assert.equal(r.crop_detected, null);
  assert.deepEqual(r.crop_candidates, []);
  assert.equal(r.treatments, null);
  assert.equal(r.confidence, 0);
  assert.equal(r.is_healthy, null);
  // También si solo la calidad dice no_planta.
  r = gate(strong({ image_quality: 'no_planta' }));
  assert.equal(r.diagnosis_status, 'no_es_planta');
  assert.equal(r.crop_detected, null);
  console.log('PASS no_es_planta: sin cultivo, sin tratamiento, confianza 0');

  // --- Calidad media SIN acuerdo -> repetir; con acuerdo identifica
  // especie/probable sin dosis (ver prueba al final).
  for (const quality of ['borrosa', 'oscura', 'lejos']) {
    r = applyDiagnosisGate(strong({ image_quality: quality }), {});
    assert.equal(r.diagnosis_status, 'abstencion_calidad', quality);
    assert.equal(r.crop_detected, null);
    assert.ok(!JSON.stringify(r).includes('DOSIS_QUIMICA_DE_PRUEBA'));
  }
  console.log('PASS calidad media sin acuerdo -> abstención');

  // --- Especie < 0,85 -> abstención con candidatos, sin enfermedad/dosis.
  r = gate(strong({
    crop_candidates: [
      { crop: 'Mango', probability: 0.84 },
      { crop: 'Cacao', probability: 0.1 },
    ],
    crop_detected: null,
  }), { secondLook: null });
  assert.equal(r.diagnosis_status, 'abstencion_especie');
  assert.equal(r.crop_detected, null);
  assert.equal(r.treatments, null);
  assert.match(r.description, /Mango o Cacao/);
  console.log('PASS especie 0,84 -> abstención con candidatos');

  // --- Margen sobre el 2º < 0,25 -> abstención aunque el top sea 0,90.
  r = gate(strong({
    crop_candidates: [
      { crop: 'Mango', probability: 0.9 },
      { crop: 'Cacao', probability: 0.7 },
    ],
    crop_detected: null,
  }), { secondLook: null });
  assert.equal(r.diagnosis_status, 'abstencion_especie');
  assert.equal(r.species_margin, 0.2);
  console.log('PASS margen 0,20 -> abstención');

  // --- Discrepancia doble mirada: 1ª cacao, 2ª mango -> abstención.
  // (El caso real de Aris: mango en el suelo leído como cacao forastero.)
  r = applyDiagnosisGate(
    strong({
      crop_candidates: [
        { crop: 'Cacao Forastero de Bioko', probability: 0.96 },
        { crop: 'Mango', probability: 0.03 },
      ],
      crop_detected: 'Cacao Forastero de Bioko',
    }),
    { secondLook: secondMango, secondLookProvider: 'mock2' },
  );
  assert.equal(r.diagnosis_status, 'abstencion_discrepancia');
  assert.equal(r.crop_detected, null);
  assert.equal(r.treatments, null);
  assert.match(r.description, /Cacao Forastero de Bioko o mango/);
  console.log('PASS discrepancia cacao vs mango -> abstención, nunca cacao cerrado');

  // --- Sin segunda mirada no se cierra especie (una mirada no basta).
  r = applyDiagnosisGate(strong({ crop_candidates: [{ crop: 'Mango', probability: 0.87 }, { crop: 'Cacao', probability: 0.1 }] }), { secondLook: null });
  assert.equal(r.diagnosis_status, 'abstencion_sin_confirmacion');
  assert.equal(r.crop_detected, null);
  assert.equal(r.treatments, null);
  console.log('PASS sin segunda confirmación -> abstención');

  // --- Segunda mirada acuerda con 0,80 (probabilidades no calibradas
  // entre proveedores): el acuerdo confirma, manda la primera mirada.
  r = gate(strong(), {
    secondLook: { ...secondMango, crop_candidates: [{ crop: 'mango', probability: 0.8 }, { crop: 'cacao', probability: 0.1 }] },
  });
  assert.equal(r.diagnosis_status, 'diagnostico');
  assert.equal(r.crop_detected, 'Mango');
  console.log('PASS segunda mirada acuerda 0,80 -> confirma especie Mango');
  // Segunda mirada que duda (<0,5) no confirma: abstención.
  r = gate(strong(), {
    secondLook: { ...secondMango, crop_candidates: [{ crop: 'mango', probability: 0.4 }, { crop: 'cacao', probability: 0.35 }] },
  });
  assert.equal(r.diagnosis_status, 'abstencion_especie');
  console.log('PASS segunda mirada duda 0,40 -> abstención');

  // --- Condición < 0,75: especie sí, enfermedad no, sin dosis.
  r = gate(strong({ condition_confidence: 0.7, confidence: 0.7 }));
  assert.equal(r.diagnosis_status, 'diagnostico');
  assert.match(r.condition_detected, /^Probable:/);
  assert.equal(r.crop_detected, 'Mango');
  assert.notEqual(r.treatments.chemical_commercial.dosage_backpack_15L, 'DOSIS_QUIMICA_DE_PRUEBA');
  console.log('PASS condición 0,70 -> probable sin dosis');

  // --- Enfermedad con condición 0,80: se nombra, pero sin dosis química.
  r = gate(strong({ condition_confidence: 0.8, confidence: 0.8 }));
  assert.equal(r.diagnosis_status, 'diagnostico');
  assert.equal(r.crop_detected, 'Mango');
  assert.equal(r.condition_detected, 'Antracnosis');
  assert.ok(!JSON.stringify(r.treatments).includes('DOSIS_QUIMICA_DE_PRUEBA'));
  assert.match(r.treatments.chemical_commercial.active_ingredient, /No aplicar/);
  assert.equal(r.species_confirmation, 'doble_mirada');
  console.log('PASS condición 0,80 -> enfermedad sin dosis química');

  // --- Condición 0,90 + doble mirada: diagnóstico completo con dosis.
  r = gate(strong());
  assert.equal(r.diagnosis_status, 'diagnostico');
  assert.equal(r.treatments.chemical_commercial.dosage_backpack_15L, 'DOSIS_QUIMICA_DE_PRUEBA');
  assert.equal(r.confidence, 0.93);
  assert.equal(r.species_confidence, 0.93); // acuerdo >=0,5 confirma, manda 1ª mirada
  console.log('PASS condición 0,90 -> diagnóstico completo, especie de 1ª mirada confirmada');

  // --- Sana asegurada: sin químico aunque la condición sea alta.
  r = gate(strong({
    is_healthy: true,
    condition_detected: 'Cultivo Saludable',
    condition_confidence: 0.95,
    confidence: 0.95,
  }));
  assert.equal(r.diagnosis_status, 'diagnostico');
  assert.equal(r.is_healthy, true);
  assert.ok(!JSON.stringify(r.treatments).includes('DOSIS_QUIMICA_DE_PRUEBA'));
  console.log('PASS planta sana -> sin dosis química');

  // --- Incoherencia interna: cerrado != candidato principal.
  r = gate(strong({ crop_detected: 'Cacao' }));
  assert.equal(r.diagnosis_status, 'abstencion_discrepancia');
  assert.equal(r.crop_detected, null);
  console.log('PASS incoherencia interna -> abstención');

  // --- Respuesta legada sin campos de puerta: no se cierra nada.
  r = applyDiagnosisGate({
    crop_detected: 'Cacao', is_healthy: false, condition_detected: 'Mazorca negra',
    severity_level: 'critical', confidence: 0.96, description: 'x', symptoms: [],
    treatments: structuredClone(CHEMICAL),
  });
  assert.notEqual(r.diagnosis_status, 'diagnostico');
  assert.equal(r.crop_detected, null);
  assert.equal(r.treatments, null);
  console.log('PASS respuesta sin campos de puerta -> abstención, no diagnóstico');

  // --- Modelo local: fuente única declarada, condición capada sin químico.
  r = applyDiagnosisGate(
    strong({
      crop_candidates: [
        { crop: 'Maíz', probability: 0.95 },
        { crop: 'Yuca / Mandioca', probability: 0.02 },
      ],
      crop_detected: 'Maíz',
      condition_detected: 'Tizón norteño de la hoja del maíz',
      condition_confidence: 0.78,
      confidence: 0.78,
    }),
    { source: 'local_model', requireSecondLook: false },
  );
  assert.equal(r.diagnosis_status, 'abstencion_sin_confirmacion');
  assert.equal(r.crop_detected, null);
  console.log('PASS modelo local -> abstención total');

  // ================= Doble mirada en la cascada (fetch mock) =================
  const PROVIDER_ENV = [
    'AI_PROVIDER_ORDER', 'GEMINI_API_KEY', 'OPENROUTER_API_KEY', 'GROQ_API_KEY',
    'CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN',
    'CEREBRAS_API_KEY', 'SAMBANOVA_API_KEY', 'ZAI_API_KEY', 'PLANTNET_API_KEY',
  ];
  function setEnv(vars) {
    for (const name of PROVIDER_ENV) delete process.env[name];
    Object.assign(process.env, vars);
  }
  let calls = [];
  let handlers = {};
  global.fetch = async (url, init) => {
    const host = new URL(url).host;
    const payload = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    calls.push({ host, payload });
    const handler = handlers[host];
    assert.ok(handler, `fetch inesperado a ${host}`);
    const { status, body } = handler(payload, url, init);
    return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) };
  };
  const chatOk = (content, model) => () => ({
    status: 200,
    body: { model, choices: [{ message: { content } }] },
  });
  const httpError = (status) => () => ({ status, body: { error: { message: `mock HTTP ${status}` } } });

  const diagnosisJson = JSON.stringify(strong());
  const speciesJson = JSON.stringify(secondMango);
  const input = {
    prompt: 'PROMPT_DIAGNOSTICO',
    speciesPrompt: 'PROMPT_ESPECIE_INDEPENDIENTE',
    base64Image: 'aGVsbG8=',
    mimeType: 'image/jpeg',
  };
  const promptOf = (call) => call.payload.messages[0].content[0].text;

  // 1ª cerebras cierra especie -> 2ª sambanova con prompt de especie.
  setEnv({ CEREBRAS_API_KEY: 'test', SAMBANOVA_API_KEY: 'test', ZAI_API_KEY: 'test' });
  calls = [];
  handlers = {
    'api.cerebras.ai': chatOk(diagnosisJson, 'mock-cerebras'),
    'api.sambanova.ai': chatOk(speciesJson, 'mock-sambanova'),
    'api.z.ai': httpError(429),
  };
  let result = await diagnoseWithFreeProviders(input);
  assert.equal(result.provider, 'cerebras');
  assert.equal(result.secondLookStatus, 'completed');
  assert.equal(result.secondLook.provider, 'sambanova');
  // Segunda mirada en paralelo: sambanova y zai a la vez, gana sambanova.
  assert.deepEqual([...new Set(calls.map((c) => c.host))].sort(), ['api.cerebras.ai', 'api.sambanova.ai', 'api.z.ai']);
  assert.equal(promptOf(calls[0]), 'PROMPT_DIAGNOSTICO');
  const speciesCall = calls.find((c) => promptOf(c) === 'PROMPT_ESPECIE_INDEPENDIENTE');
  assert.ok(speciesCall);
  assert.equal(speciesCall.payload.max_tokens, 500);
  console.log('PASS doble mirada: otro proveedor, prompt independiente, 500 tokens');

  // 2ª mirada con failover: sambanova 429 -> zai confirma.
  calls = [];
  handlers = {
    'api.cerebras.ai': chatOk(diagnosisJson, 'mock-cerebras'),
    'api.sambanova.ai': httpError(429),
    'api.z.ai': chatOk(speciesJson, 'mock-zai'),
  };
  result = await diagnoseWithFreeProviders(input);
  assert.equal(result.secondLookStatus, 'completed');
  assert.equal(result.secondLook.provider, 'zai');
  console.log('PASS doble mirada con failover entre proveedores');

  // Solo un proveedor configurado: segunda mirada no disponible.
  setEnv({ CEREBRAS_API_KEY: 'test' });
  calls = [];
  handlers = { 'api.cerebras.ai': chatOk(diagnosisJson, 'mock-cerebras') };
  result = await diagnoseWithFreeProviders(input);
  assert.equal(result.secondLookStatus, 'unavailable');
  assert.equal(result.secondLook, null);
  assert.equal(calls.filter((c) => c.host === 'api.cerebras.ai').length, 1);
  console.log('PASS un solo proveedor -> segunda mirada unavailable (la compuerta se abstiene)');

  // Primera mirada no-planta: no se gasta segunda mirada.
  setEnv({ CEREBRAS_API_KEY: 'test', SAMBANOVA_API_KEY: 'test' });
  calls = [];
  handlers = {
    'api.cerebras.ai': chatOk(JSON.stringify(strong({
      is_plant: false, plant_part_visible: 'none', image_quality: 'no_planta',
      crop_candidates: [], crop_detected: null, condition_detected: null,
      is_healthy: null, severity_level: null, treatments: null,
    })), 'mock-cerebras'),
  };
  result = await diagnoseWithFreeProviders(input);
  assert.equal(result.secondLookStatus, 'not_needed');
  assert.equal(calls.filter((c) => c.host === 'api.cerebras.ai').length, 1);
  console.log('PASS no-planta en 1ª mirada -> sin gasto de segunda mirada');

  // Respuesta sin campos de puerta se descarta y hay failover.
  calls = [];
  handlers = {
    'api.cerebras.ai': chatOk(JSON.stringify({
      crop_detected: 'Cacao', is_healthy: false, condition_detected: 'Mazorca negra',
      severity_level: 'critical', confidence: 0.96, description: 'x',
      symptoms: [], treatments: {},
    }), 'mock-cerebras'),
    'api.sambanova.ai': chatOk(diagnosisJson, 'mock-sambanova'),
  };
  result = await diagnoseWithFreeProviders({ ...input, speciesPrompt: undefined });
  assert.equal(result.provider, 'sambanova');
  assert.equal(result.attempts[0].ok, false);
  console.log('PASS respuesta sin puerta descartada con failover');


  // Pl@ntNet prioritario: cierra Mango aunque cascada dude; enfermedad cascada.
  setEnv({ CEREBRAS_API_KEY: 'mock', PLANTNET_API_KEY: 'mock-plantnet' });
  calls = [];
  handlers = {
    'my-api.plantnet.org': () => ({ status: 200, body: { results: [
      { score: 0.93, species: { scientificNameWithoutAuthor: 'Mangifera indica', commonNames: ['Mango'] } },
      { score: 0.04, species: { scientificNameWithoutAuthor: 'Theobroma cacao', commonNames: ['Cacao'] } },
    ] } }),
    'api.cerebras.ai': chatOk(JSON.stringify(strong({
      crop_candidates: [{ crop: 'Cacao', probability: 0.6 }, { crop: 'Mango', probability: 0.2 }],
      crop_detected: null,
    })), 'mock-cerebras'),
  };
  result = await diagnoseWithFreeProviders({ ...input, organ: 'fruit' });
  assert.equal(calls[0].host, 'my-api.plantnet.org');
  assert.equal(result.secondLook.provider, 'plantnet');
  r = applyDiagnosisGate(result.data, { secondLook: result.secondLook.data, secondLookProvider: 'plantnet' });
  assert.equal(r.diagnosis_status, 'diagnostico');
  assert.equal(r.crop_detected, 'Mango');
  console.log('PASS Pl@ntNet prioritario cierra Mango, enfermedad de cascada');

  // Acuerdo Pl@ntNet (score bajo, candidato principal) + cascada >=0,85
  // confirma especie: caso real cacao 0,304 + Gemini 0,95 (2026-12-27).
  setEnv({ CEREBRAS_API_KEY: 'mock', PLANTNET_API_KEY: 'mock-plantnet' });
  calls = [];
  handlers = {
    'my-api.plantnet.org': () => ({ status: 200, body: { results: [
      { score: 0.304, species: { scientificNameWithoutAuthor: 'Theobroma cacao', commonNames: ['Cacao'] } },
      { score: 0.201, species: { scientificNameWithoutAuthor: 'Mangifera indica', commonNames: ['Mango'] } },
    ] } }),
    'api.cerebras.ai': chatOk(JSON.stringify(strong({
      crop_candidates: [{ crop: 'Cacao', probability: 0.95 }, { crop: 'Mango', probability: 0.03 }],
      crop_detected: 'Cacao',
      scientific_name: 'Theobroma cacao',
      condition_detected: 'Antracnosis',
      condition_confidence: 0.9,
      confidence: 0.9,
    })), 'mock-cerebras'),
  };
  result = await diagnoseWithFreeProviders({ ...input, organ: 'fruit' });
  assert.equal(result.secondLook.provider, 'plantnet');
  r = applyDiagnosisGate(result.data, { secondLook: result.secondLook.data, secondLookProvider: 'plantnet' });
  assert.equal(r.diagnosis_status, 'diagnostico');
  assert.equal(r.crop_detected, 'Cacao');
  assert.equal(r.species_confidence, 0.95);
  console.log('PASS acuerdo Pl@ntNet 0,304 + cascada 0,95 confirma Cacao');

  // Ese acuerdo NO rebaja enfermedad ni dosis: condición 0,80 diagnostica
  // sin dosis química y condición 0,70 se abstiene de enfermedad.
  const pnLowCacao = {
    is_plant: true, plant_part_visible: 'fruit', image_quality: 'ok',
    crop_candidates: [{ crop: 'Cacao', probability: 0.304 }, { crop: 'Mango', probability: 0.201 }],
    crop_detected: null,
  };
  const cacaoRaw = (condition) => strong({
    crop_candidates: [{ crop: 'Cacao', probability: 0.95 }, { crop: 'Mango', probability: 0.03 }],
    crop_detected: 'Cacao', scientific_name: 'Theobroma cacao',
    condition_confidence: condition, confidence: condition,
  });
  r = applyDiagnosisGate(cacaoRaw(0.8), { secondLook: pnLowCacao, secondLookProvider: 'plantnet' });
  assert.equal(r.diagnosis_status, 'diagnostico');
  assert.notEqual(r.treatments.chemical_commercial.dosage_backpack_15L, 'DOSIS_QUIMICA_DE_PRUEBA');
  r = applyDiagnosisGate(cacaoRaw(0.7), { secondLook: pnLowCacao, secondLookProvider: 'plantnet' });
  assert.equal(r.diagnosis_status, 'diagnostico');
  assert.match(r.condition_detected, /^Probable:/);
  assert.notEqual(r.treatments.chemical_commercial.dosage_backpack_15L, 'DOSIS_QUIMICA_DE_PRUEBA');
  console.log('PASS acuerdo Pl@ntNet no rebaja umbrales enfermedad/dosis');

  // Discrepancia fuerte Pl@ntNet sigue absteniendo aunque cascada >=0,85.
  r = applyDiagnosisGate(cacaoRaw(0.9), {
    secondLook: {
      is_plant: true, plant_part_visible: 'fruit', image_quality: 'ok',
      crop_candidates: [{ crop: 'Mango', probability: 0.9 }, { crop: 'Cacao', probability: 0.05 }],
      crop_detected: 'Mango',
    },
    secondLookProvider: 'plantnet',
  });
  assert.equal(r.diagnosis_status, 'abstencion_discrepancia');
  assert.equal(r.crop_detected, null);
  console.log('PASS discrepancia fuerte Pl@ntNet -> abstención');

  // Pl@ntNet sin cuota 429 -> rota cascada y doble mirada normal.
  setEnv({ CEREBRAS_API_KEY: 'mock', SAMBANOVA_API_KEY: 'mock', PLANTNET_API_KEY: 'mock-plantnet' });
  calls = [];
  handlers = {
    'my-api.plantnet.org': () => ({ status: 429, body: {} }),
    'api.cerebras.ai': chatOk(diagnosisJson, 'mock-cerebras'),
    'api.sambanova.ai': chatOk(speciesJson, 'mock-sambanova'),
  };
  result = await diagnoseWithFreeProviders(input);
  assert.equal(result.attempts[0].provider, 'plantnet');
  assert.equal(result.attempts[0].status, 429);
  assert.equal(result.secondLook.provider, 'sambanova');
  console.log('PASS Pl@ntNet 429 -> rota proveedores por prioridad');

  // Calidad media + acuerdo: identifica, probable sin dosis.
  r = gate(strong({ image_quality: 'borrosa', condition_confidence: 0.95 }));
  assert.equal(r.diagnosis_status, 'diagnostico');
  assert.equal(r.crop_detected, 'Mango');
  assert.notEqual(r.treatments.chemical_commercial.dosage_backpack_15L, 'DOSIS_QUIMICA_DE_PRUEBA');
  console.log('PASS calidad media con acuerdo identifica sin dosis');

  console.log('\nTodas las pruebas de la compuerta anti-ficción pasan.');
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
