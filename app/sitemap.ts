import type { MetadataRoute } from 'next';

const BASE = 'https://agrotec.aidage.tech';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${BASE}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${BASE}/descargar.html`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE}/ios.html`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE}/privacidad.html`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${BASE}/terminos.html`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${BASE}/derechos-autor.html`, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${BASE}/licencias.html`, changeFrequency: 'yearly', priority: 0.4 },
  ];
}
