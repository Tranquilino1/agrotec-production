# Salud GE — API de orientación sanitaria

Backend determinista de orientación sobre signos de alarma para Guinea
Ecuatorial, dentro de `agrotec-production` (Vercel).

**Invariantes de seguridad**

- **Sin diagnóstico:** nunca afirma qué enfermedad tiene la persona.
- **Sin prescripción:** nunca indica medicamentos, dosis ni tratamientos.
- **Determinista:** mismas entradas ⇒ misma salida. Sin IA.
- Ante la duda, escala el nivel de urgencia.

## Endpoints

### `POST /api/salud`

```json
{
  "sintomas": ["fiebre", "escalofríos"],
  "edad_anos": 4,
  "temperatura_c": 38.6,
  "duracion_dias": 1,
  "provincia": "Bioko Norte",
  "client_id": "android"
}
```

Campos (todos opcionales salvo síntomas/texto o una medición):

| Campo | Tipo | Notas |
|---|---|---|
| `sintomas` | `string[]` | Síntomas en español, p. ej. `["fiebre","diarrea"]` |
| `texto` | `string` | Descripción libre (alternativa a `sintomas`) |
| `edad_anos` / `edad_meses` | `number` | Para reglas de bebés y niños |
| `embarazo` | `boolean` | También se detecta si el texto menciona embarazo |
| `temperatura_c` | `number` | 30–45 |
| `presion_sistolica` / `presion_diastolica` | `number` | mmHg |
| `duracion_dias` | `number` | Duración de los síntomas |
| `provincia` | `string` | Una de las 8 provincias de GE |
| `client_id` | `string` | Para el rate limit |

Respuesta: `nivel` (`emergencia` | `urgente_hoy` | `consulta_pronto` |
`informativo`), `titulo`, `accion_inmediata`, `plazo`, `motivos[]` (signos de
alarma detectados), `fichas_relevantes[]`, `recomendaciones_generales[]`,
`que_no_hacer[]`, `disclaimer`, `version_reglas`, `es_diagnostico: false`,
`es_prescripcion: false`.

### `GET /api/salud`

Catálogo completo de fichas. `GET /api/salud?ficha=paludismo` devuelve una.

Fichas: `paludismo`, `fiebre`, `diarrea`, `tuberculosis`, `hipertension`,
`salud_materna`. Cada una: resumen, contexto GE, prevención, signos de alarma,
qué hacer, qué no hacer y dónde acudir. Sin teléfonos ni direcciones
inventadas: se orienta al centro de salud / hospital más cercano.

## Rate limit

30 peticiones/minuto por IP + `client_id` en POST (60/min en GET), con
`lib/security` (Turso con respaldo en memoria). Al superar: `429` con
`Retry-After: 60`.

## Ejemplos

Emergencia:

```bash
curl -X POST https://agrotec-production.vercel.app/api/salud \
  -H 'Content-Type: application/json' \
  -d '{"sintomas":["convulsiones","fiebre"],"edad_anos":3}'
# -> nivel: "emergencia"
```

Consulta pronto (fiebre infantil):

```bash
curl -X POST https://agrotec-production.vercel.app/api/salud \
  -H 'Content-Type: application/json' \
  -d '{"sintomas":["fiebre","escalofríos"],"edad_anos":4,"temperatura_c":38.6}'
# -> nivel: "consulta_pronto", fichas: fiebre + paludismo
```

Presión alta:

```bash
curl -X POST https://agrotec-production.vercel.app/api/salud \
  -H 'Content-Type: application/json' \
  -d '{"presion_sistolica":185,"presion_diastolica":122}'
# -> nivel: "emergencia", ficha: hipertension
```

Código: `lib/salud.ts` (reglas + fichas) y `app/api/salud/route.ts`.
