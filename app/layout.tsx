import type { Metadata, Viewport } from 'next';
import './globals.css';
import Splash from './splash';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  metadataBase: new URL('https://agrotec.aidage.tech'),
  title: 'Agrotec PRO - IA Agrícola Guinea Ecuatorial',
  description: 'Diagnóstico inteligente de cultivos, plagas y enfermedades de plantas para Guinea Ecuatorial con inteligencia artificial. Escanea una hoja o fruto y recibe orientación agrícola.',
  keywords: ['Agrotec', 'IA agrícola', 'Guinea Ecuatorial', 'diagnóstico de cultivos', 'plagas', 'cacao', 'yuca', 'plátano', 'agricultura'],
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Agrotec'
  },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'Agrotec',
    locale: 'es_GQ',
    title: 'Agrotec PRO - IA Agrícola Guinea Ecuatorial',
    description: 'Diagnóstico inteligente de cultivos, plagas y enfermedades de plantas para Guinea Ecuatorial con inteligencia artificial.',
    images: [{ url: '/icons/logo/agrotec-og.jpg', width: 1200, height: 630, alt: 'Logo oficial de Agrotec' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Agrotec PRO - IA Agrícola Guinea Ecuatorial',
    description: 'Diagnóstico inteligente de cultivos, plagas y enfermedades de plantas para Guinea Ecuatorial con inteligencia artificial.',
    images: [{ url: '/icons/logo/agrotec-og.jpg', width: 1200, height: 630, alt: 'Logo oficial de Agrotec' }],
  },
  icons: {
    icon: [{ url: '/favicon.ico', sizes: '16x16 32x32 48x48' }, { url: '/icons/logo/favicon-32.png', sizes: '32x32', type: 'image/png' }],
    apple: '/icons/logo/apple-touch-icon.png'
  }
};

export const viewport: Viewport = {
  themeColor: '#F6F1E7',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'SoftwareApplication',
      'name': 'Agrotec',
      'operatingSystem': 'Android, Web, PWA',
      'applicationCategory': 'BusinessApplication',
      'url': 'https://agrotec.aidage.tech',
      'image': 'https://agrotec.aidage.tech/icons/logo/agrotec-og.jpg',
      'offers': {
        '@type': 'Offer',
        'price': '0',
        'priceCurrency': 'XAF'
      },
      'description': 'Sistema de diagnóstico fitosanitario con Inteligencia Artificial para agricultores y cooperativas de Guinea Ecuatorial.'
    },
    {
      '@type': 'LocalBusiness',
      'name': 'Agrotec Guinea Ecuatorial',
      'areaServed': {
        '@type': 'Country',
        'name': 'Equatorial Guinea'
      },
      'currenciesAccepted': 'XAF',
      'paymentAccepted': 'Gratuito por ahora',
      'url': 'https://agrotec.aidage.tech'
    },
    {
      '@type': 'FAQPage',
      'mainEntity': [
        {
          '@type': 'Question',
          'name': '¿Cómo diagnosticar enfermedades de plantas en Guinea Ecuatorial?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Con la aplicación Agrotec, solo enfocas la cámara en la hoja o fruto del cultivo (cacao, yuca, plátano, café, palma) y la inteligencia artificial ayuda a identificar posibles patologías y ofrece orientación sobre tratamientos y cuidados para el cultivo en Guinea Ecuatorial.'
          }
        }
      ]
    }
  ]
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "if(/Android/i.test(navigator.userAgent)&&(location.search.indexOf('code=')>-1||location.hash.indexOf('access_token=')>-1)){location.replace('agrotec://auth-callback'+location.search+location.hash);}",
          }}
        />
      </head>
      <body className="bg-[#F6F1E7] antialiased">
        <Splash />
        {children}
      </body>
    </html>
  );
}
