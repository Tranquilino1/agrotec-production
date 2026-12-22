import type { Metadata, Viewport } from 'next';
import './globals.css';
import Splash from './splash';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Agrotec PRO - IA Agrícola Guinea Ecuatorial',
  description: 'Diagnóstico inteligente de cultivos, plagas y enfermedades botánicas para Guinea Ecuatorial con IA Vision y almacenamiento Turso Cloud.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Agrotec'
  },
  openGraph: { title: 'Agrotec PRO', description: 'IA agrícola para Guinea Ecuatorial', images: [{ url: '/icons/logo/agrotec-og.jpg', width: 1200, height: 630, alt: 'Logo oficial de Agrotec' }] },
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
      'url': 'https://agrotec-production.vercel.app'
    },
    {
      '@type': 'FAQPage',
      'mainEntity': [
        {
          '@type': 'Question',
          'name': '¿Cómo diagnosticar enfermedades de plantas en Guinea Ecuatorial?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Con la aplicación Agrotec, solo enfocas la cámara en la hoja o fruto del cultivo (cacao, yuca, plátano, café, palma) y la inteligencia artificial identifica la patología y prescribe tratamientos ecológicos y químicos accesibles en Guinea Ecuatorial.'
          }
        },
        {
          '@type': 'Question',
          'name': '¿Cómo comprar tarjetas prepago de Agrotec en FCFA?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Las tarjetas rasca prepago de Agrotec están disponibles en Francos CFA desde 2.000 FCFA por mes en cooperativas agrícolas y puntos autorizados en Malabo y Bata.'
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
