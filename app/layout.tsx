import type { Metadata, Viewport } from 'next';
import { Fraunces, Inter } from 'next/font/google';
import './globals.css';

const fraunces = Fraunces({ subsets: ['latin'], style: ['normal', 'italic'], display: 'swap', variable: '--font-fraunces' });
const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], display: 'swap', variable: '--font-inter' });

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Agrotec - IA Agrícola Guinea Ecuatorial',
  description: 'Diagnóstico inteligente de cultivos, plagas y enfermedades botánicas para Guinea Ecuatorial con IA Vision y almacenamiento Turso Cloud.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Agrotec'
  },
  icons: {
    icon: '/icons/app-icon-3d.png',
    apple: '/icons/app-icon-3d.png'
  }
};

export const viewport: Viewport = {
  themeColor: '#F6F3EA',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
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
        'price': '2000',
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
      'paymentAccepted': 'Tarjetas Prepago Rasca, Efectivo en Cooperativas',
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
      </head>
      <body className={`${fraunces.variable} ${inter.variable} bg-[#F6F3EA] antialiased`}>
        {children}
      </body>
    </html>
  );
}
