import { NextResponse } from 'next/server';

// Transcripción de respaldo de notas de voz de la app Agrotec.
// Solo se usa si el reconocedor del teléfono no dio texto: el audio real
// (m4a) se transcribe con Gemini y el texto va al Agrónomo. La burbuja de
// la app nunca muestra la transcripción (como WhatsApp).
export async function POST(req: Request) {
  try {
    const { audio, mime, lang } = await req.json();
    if (!audio || typeof audio !== 'string' || audio.length > 8_000_000) {
      return NextResponse.json({ error: 'audio inválido' }, { status: 400 });
    }
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'sin proveedor' }, { status: 503 });
    const model = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(apiKey);
    const generativeModel = genAI.getGenerativeModel({
      model,
      generationConfig: { temperature: 0 },
    });
    const result = await generativeModel.generateContent([
      `Transcribe este audio en su idioma original (${lang || 'es-GQ'}). Devuelve solo la transcripción literal, sin comentarios.`,
      { inlineData: { data: audio, mimeType: mime || 'audio/mp4' } },
    ]);
    const text = result.response.text().trim();
    if (!text) return NextResponse.json({ error: 'sin texto' }, { status: 422 });
    return NextResponse.json({ text });
  } catch (e) {
    return NextResponse.json({ error: 'transcripción fallida' }, { status: 502 });
  }
}
