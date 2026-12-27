#!/usr/bin/env node
/**
 * Prueba local (sin red ni claves reales) de la cascada IA de Agrotec.
 *
 * Compila el código REAL de lib/ai-diagnosis.ts y lib/ai-assistant.ts a un
 * directorio temporal con el TypeScript del repo, sustituye global.fetch por
 * un mock que responde según el host y verifica el failover:
 *  - visión: cerebras 429 -> sambanova OK; y 402 + JSON inválido -> zai OK
 *  - texto:  groq 429 -> cerebras OK; sambanova 503 -> zai OK
 *  - sin clave el proveedor se salta sin llamada; orden con duplicados no
 *    reintenta el mismo proveedor; fetchJson conserva el status HTTP.
 *
 * Uso: node scripts/test-cascade-failover.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = mkdtempSync(path.join(tmpdir(), 'agrotec-cascade-test-'));

try {
  execFileSync(
    process.execPath,
    [
      path.join(repoRoot, 'node_modules/typescript/bin/tsc'),
      'lib/ai-diagnosis.ts',
      'lib/ai-assistant.ts',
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
  const { diagnoseWithFreeProviders } = require(path.join(outDir, 'ai-diagnosis.js'));
  const { answerWithFreeProviders } = require(path.join(outDir, 'ai-assistant.js'));

  // Entorno determinista: ninguna clave heredada del shell.
  const PROVIDER_ENV = [
    'AI_PROVIDER_ORDER', 'GEMINI_API_KEY', 'OPENROUTER_API_KEY', 'GROQ_API_KEY',
    'CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN',
    'CEREBRAS_API_KEY', 'SAMBANOVA_API_KEY', 'ZAI_API_KEY',
    'CEREBRAS_MODEL', 'CEREBRAS_VISION_MODEL',
    'SAMBANOVA_MODEL', 'SAMBANOVA_VISION_MODEL', 'ZAI_MODEL', 'ZAI_VISION_MODEL',
  ];
  function setEnv(vars) {
    for (const name of PROVIDER_ENV) delete process.env[name];
    Object.assign(process.env, vars);
  }

  // Mock de fetch: registra llamadas y responde según el host.
  let calls = [];
  let handlers = {};
  global.fetch = async (url, init) => {
    const host = new URL(url).host;
    const payload = JSON.parse(init.body);
    calls.push({ host, url, payload, headers: init.headers });
    const handler = handlers[host];
    assert.ok(handler, `fetch inesperado a ${host} (proveedor sin clave o fuera de orden)`);
    const { status, body } = handler(payload);
    return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) };
  };
  const httpError = (status) => () => ({ status, body: { error: { message: `mock HTTP ${status}` } } });
  const chatOk = (content, model) => () => ({
    status: 200,
    body: { model, choices: [{ message: { content } }] },
  });

  // Con los campos de la compuerta anti-ficción: sin ellos el parser
  // descarta la respuesta y hace failover (ver test-diagnosis-gate.mjs).
  const diagnosisJson = JSON.stringify({
    is_plant: true, plant_part_visible: 'leaf', image_quality: 'ok',
    crop_candidates: [
      { crop: 'Plátano', probability: 0.9 },
      { crop: 'Yuca', probability: 0.05 },
    ],
    crop_detected: 'plátano', is_healthy: false, condition_detected: 'sigatoka',
    severity_level: 'moderada', condition_confidence: 0.8, confidence: 0.8,
    description: 'Manchas en hojas',
    symptoms: ['manchas'], treatments: ['retirar hojas afectadas'],
  });
  const answerJson = JSON.stringify({
    answer: 'Retira las hojas afectadas y evita mojar el follaje.',
    suggested_questions: ['¿Cada cuánto reviso?'],
  });
  const image = { prompt: 'Diagnostica esta hoja', base64Image: 'aGVsbG8=', mimeType: 'image/jpeg' };
  const hosts = () => calls.map((c) => c.host);

  // --- Visión 1: cerebras 429 -> sambanova OK (orden por defecto, sin claves previas)
  setEnv({ CEREBRAS_API_KEY: 'test-cerebras', SAMBANOVA_API_KEY: 'test-sambanova', ZAI_API_KEY: 'test-zai' });
  calls = [];
  handlers = {
    'api.cerebras.ai': httpError(429),
    'api.sambanova.ai': chatOk(diagnosisJson, 'gemma-4-31B-it'),
  };
  let result = await diagnoseWithFreeProviders(image);
  assert.equal(result.provider, 'sambanova');
  assert.deepEqual(result.attempts.map((a) => [a.provider, a.ok, a.status]), [
    ['cerebras', false, 429],
    ['sambanova', true, undefined],
  ]);
  assert.deepEqual(hosts(), ['api.cerebras.ai', 'api.sambanova.ai']);
  assert.equal(calls[0].payload.model, 'qwen-3.8-27b');
  assert.equal(calls[1].payload.model, 'gemma-4-31B-it');
  for (const call of calls) {
    assert.equal(call.payload.response_format, undefined, 'sin response_format a proveedores nuevos');
    assert.equal(call.payload.reasoning_effort, undefined);
    assert.equal(call.payload.provider, undefined);
    assert.equal(call.payload.messages[0].content[1].type, 'image_url');
    assert.match(call.headers.Authorization, /^Bearer test-/);
  }
  console.log('PASS visión: cerebras 429 -> sambanova OK', hosts().join(' -> '));

  // --- Visión 2: cerebras 402 -> sambanova JSON inválido -> zai OK
  calls = [];
  handlers = {
    'api.cerebras.ai': httpError(402),
    'api.sambanova.ai': chatOk('esto no es JSON', 'gemma-4-31B-it'),
    'api.z.ai': chatOk('```json\n' + diagnosisJson + '\n```', 'glm-4.6v-flash'),
  };
  result = await diagnoseWithFreeProviders(image);
  assert.equal(result.provider, 'zai');
  assert.equal(result.attempts[0].status, 402);
  assert.equal(result.attempts.length, 3);
  assert.equal(calls[2].url, 'https://api.z.ai/api/paas/v4/chat/completions');
  assert.equal(calls[2].payload.model, 'glm-4.6v-flash');
  console.log('PASS visión: cerebras 402 -> sambanova parseo fallido -> zai OK', hosts().join(' -> '));

  // --- Visión 3: orden con duplicados no reintenta el mismo proveedor
  setEnv({ AI_PROVIDER_ORDER: 'cerebras,cerebras,zai', CEREBRAS_API_KEY: 'test-cerebras', ZAI_API_KEY: 'test-zai' });
  calls = [];
  handlers = { 'api.cerebras.ai': httpError(429), 'api.z.ai': chatOk(diagnosisJson, 'glm-4.6v-flash') };
  result = await diagnoseWithFreeProviders(image);
  assert.equal(result.provider, 'zai');
  assert.deepEqual(hosts(), ['api.cerebras.ai', 'api.z.ai']);
  console.log('PASS visión: duplicados en AI_PROVIDER_ORDER no reintentan', hosts().join(' -> '));

  // --- Texto 1: groq 429 -> cerebras OK (response_format/reasoning solo groq)
  setEnv({ GROQ_API_KEY: 'test-groq', CEREBRAS_API_KEY: 'test-cerebras', SAMBANOVA_API_KEY: 'test-sambanova', ZAI_API_KEY: 'test-zai' });
  calls = [];
  handlers = {
    'api.groq.com': httpError(429),
    'api.cerebras.ai': chatOk(answerJson, 'gpt-oss-120b'),
  };
  let answer = await answerWithFreeProviders({ question: '¿Cómo trato la sigatoka?' });
  assert.match(answer.answer, /Retira las hojas/);
  assert.deepEqual(hosts(), ['api.groq.com', 'api.cerebras.ai']);
  assert.deepEqual(calls[0].payload.response_format, { type: 'json_object' });
  assert.equal(calls[0].payload.reasoning_effort, 'none');
  assert.equal(calls[1].payload.model, 'gpt-oss-120b');
  assert.equal(calls[1].payload.response_format, undefined);
  assert.equal(calls[1].payload.reasoning_effort, undefined);
  assert.equal(calls[1].payload.provider, undefined);
  console.log('PASS texto: groq 429 -> cerebras OK', hosts().join(' -> '));

  // --- Texto 2: sin claves previas, sambanova 503 -> zai OK
  setEnv({ SAMBANOVA_API_KEY: 'test-sambanova', ZAI_API_KEY: 'test-zai' });
  calls = [];
  handlers = {
    'api.sambanova.ai': httpError(503),
    'api.z.ai': chatOk(answerJson, 'glm-4.7-flash'),
  };
  answer = await answerWithFreeProviders({ question: '¿Cómo trato la sigatoka?' });
  assert.match(answer.answer, /Retira las hojas/);
  assert.deepEqual(hosts(), ['api.sambanova.ai', 'api.z.ai']);
  assert.equal(calls[0].payload.model, 'gpt-oss-120b');
  assert.equal(calls[1].payload.model, 'glm-4.7-flash');
  console.log('PASS texto: sambanova 503 -> zai OK (sin clave = sin llamada)', hosts().join(' -> '));

  // --- Texto 3: si todos fallan, el error conserva el status HTTP
  setEnv({ ZAI_API_KEY: 'test-zai' });
  calls = [];
  handlers = { 'api.z.ai': httpError(429) };
  await assert.rejects(
    () => answerWithFreeProviders({ question: '¿Cómo trato la sigatoka?' }),
    (error) => error.status === 429,
  );
  console.log('PASS texto: error final conserva status 429');

  console.log('\nTodos los failover de la cascada pasan.');
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
