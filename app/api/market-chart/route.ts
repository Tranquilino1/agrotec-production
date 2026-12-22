import { NextResponse } from 'next/server';

// Flujo automatizado de la gráfica de Mercado de Agrotec.
// La app pide este endpoint cada vez que se abre Mercado; si aquí se añade
// un punto nuevo publicado por INEGE, todas las apps se actualizan solas
// sin nueva APK. Solo datos oficiales verificados: nunca rellenar meses
// sin dato (usar -1 = sin dato publicado).
const DATASET = {
  labels: ['dic 25', 'sep 26', 'oct 26', 'nov 26'],
  food: [1.1, 1.8, 2.3, 2.6], // INEGE alimentos
  coffee: [-1, 11.0, 12.1, 13.3], // INEGE café, té y cacao (sin dato dic 25)
  source: 'INEGE',
  updated: 'noviembre 2026',
  sources: [
    'https://inege.org/wp-content/uploads/2026/11/Informe_IPC_Octubre_2026_A.pdf',
    'https://inege.org/wp-content/uploads/2026/01/NOTA-DE-PRENSA-MES-DE-DICIEMBRE-2025.pdf',
  ],
};

export const revalidate = 3600;

export async function GET() {
  // Detección automática de la última publicación IPC del INEGE para saber
  // si hay un dato nuevo pendiente de incorporar (sin inventar valores).
  let latestPublication: string | null = null;
  try {
    const r = await fetch(
      'https://inege.org/wp-json/wp/v2/search?search=IPC&per_page=1',
      { next: { revalidate: 3600 } },
    );
    if (r.ok) {
      const items = (await r.json()) as Array<{ title?: string; url?: string }>;
      if (items[0]?.title) latestPublication = items[0].title;
    }
  } catch {
    // Sin red hacia INEGE: se sirve el último dataset verificado.
  }
  return NextResponse.json(
    { ...DATASET, latestPublication },
    { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } },
  );
}
