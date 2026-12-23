import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/admin/', '/auth/', '/auth-callback.html', '/offline.html'],
    },
    sitemap: 'https://agrotec.aidage.tech/sitemap.xml',
    host: 'https://agrotec.aidage.tech',
  };
}
