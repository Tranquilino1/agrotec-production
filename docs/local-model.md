# Modelo local de respaldo en Vercel

Cuando la cascada gratuita (Gemini → OpenRouter → Groq → Cloudflare) falla o
agota cuota, `/api/diagnose` ejecuta un clasificador ONNX alojado en el propio
despliegue de Vercel, sin claves ni coste por escaneo, y no descuenta cuota.

- Modelo: `DrUkachi/ktt-crop-disease-classifier` (Hugging Face), licencia MIT.
- Arquitectura: MobileNetV3-Small INT8 ONNX, 4,34 MB, entrada 224×224 RGB
  con normalización ImageNet.
- Clases (5): mancha angular del frijol, mosaico de la yuca, hoja sana,
  tizón norteño del maíz, roya común del maíz.
- SHA-256: `d00355a27089622d486d6de379474f7b99b424928be5c7ac96bf8f7953ff74c8`
- Datos de entrenamiento (créditos del autor): PlantVillage, Cassava Leaf
  Disease e iBeans (Makerere AI Lab).

## Por qué no un VLM grande en Vercel

Vercel Functions (Hobby) ofrece ~2 GB RAM, 1 vCPU y bundle sin comprimir de
250 MB por función. Un VLM de visión-lenguaje (p. ej. SmolVLM-256M GGUF
~279 MB + runtime) no cabe con margen en el bundle ni rinde bien en 1 vCPU
serverless con arranques en frío. El clasificador ligero sí cabe, responde
en milisegundos y cubre yuca, cultivo clave en Guinea Ecuatorial.

## Alcance y honestidad

El modelo local NO diagnostica cacao, plátano, café ni enfermedades fuera de
sus 5 clases. Si la probabilidad máxima es < 0,80, o el órgano no es hoja, devuelve
«Diagnóstico local no concluyente» en vez de inventar una enfermedad.
La confianza se limita a 0,78 y la respuesta lleva
`diagnosis_mode: "local_model"`.

Verificación: `POST /api/diagnose` con `is_demo=true&force_local=true`
fuerza el modelo local (solo en demo).
