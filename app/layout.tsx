import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { getFontKey } from '@/lib/site-settings'
import { SITE_URL, OG_BASE } from '@/lib/site'
import './globals.css'

// Fontes hospedadas no próprio projeto (app/fonts): o build não depende de buscar fontes no Google.
const inter = localFont({
  src: './fonts/inter-latin-wght-normal.woff2',
  weight: '100 900',
  variable: '--font-inter',
  display: 'swap',
})
const arimo = localFont({
  src: './fonts/arimo-latin-wght-normal.woff2',
  weight: '400 700',
  variable: '--font-arimo',
  display: 'swap',
})

const playfair = localFont({
  src: [
    { path: './fonts/playfair-display-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/playfair-display-latin-400-italic.woff2', weight: '400', style: 'italic' },
    { path: './fonts/playfair-display-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: './fonts/playfair-display-latin-500-italic.woff2', weight: '500', style: 'italic' },
    { path: './fonts/playfair-display-latin-700-normal.woff2', weight: '700', style: 'normal' },
    { path: './fonts/playfair-display-latin-700-italic.woff2', weight: '700', style: 'italic' },
  ],
  variable: '--font-playfair',
  display: 'swap',
})

const dmSans = localFont({
  src: [
    { path: './fonts/dm-sans-latin-300-normal.woff2', weight: '300', style: 'normal' },
    { path: './fonts/dm-sans-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/dm-sans-latin-500-normal.woff2', weight: '500', style: 'normal' },
  ],
  variable: '--font-dm',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'CCCN — Comunidade Cristã de Campos Novos | Igreja em Campos Novos – SC',
    template: '%s — CCCN · Comunidade Cristã de Campos Novos',
  },
  description: 'CCCN, Comunidade Cristã de Campos Novos — Ministério Apostólico do Coração de Deus. Igreja evangélica com cultos aos domingos às 19h na Rua João Gonçalves de Araújo, 829, Bairro Aparecida, Campos Novos – SC.',
  keywords: ['CCCN', 'C.C.C.N', 'Comunidade Cristã de Campos Novos', 'igreja Campos Novos', 'igreja evangélica Campos Novos', 'Ministério Apostólico do Coração de Deus', 'culto', 'Campos Novos SC'],
  applicationName: 'CCCN',
  openGraph: {
    ...OG_BASE,
    title: 'CCCN — Comunidade Cristã de Campos Novos',
    description: 'Ministério Apostólico do Coração de Deus. Cultos aos domingos às 19h em Campos Novos – SC.',
    url: '/',
  },
  twitter: { card: 'summary', title: 'CCCN — Comunidade Cristã de Campos Novos', images: ['/logo.png'] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
  // Verificação do Google Search Console (método "Tag HTML"): defina GOOGLE_SITE_VERIFICATION no Railway.
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
  other: {
    'theme-color': '#0a0a0a',
  },
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Church',
      '@id': `${SITE_URL}/#igreja`,
      name: 'Comunidade Cristã de Campos Novos',
      alternateName: ['CCCN', 'C.C.C.N', 'Ministério Apostólico do Coração de Deus'],
      url: SITE_URL,
      logo: `${SITE_URL}/logo.png`,
      image: `${SITE_URL}/logo.png`,
      foundingDate: '2013',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Rua João Gonçalves de Araújo, 829',
        addressLocality: 'Campos Novos',
        addressRegion: 'SC',
        postalCode: '89620-000',
        addressCountry: 'BR',
      },
      openingHours: 'Su 19:00-21:00',
      hasMap: 'https://maps.google.com/?cid=2675944410497490917',
      sameAs: ['https://instagram.com/cccnchurch', 'https://www.facebook.com/cccnchurch/'],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#site`,
      name: 'CCCN — Comunidade Cristã de Campos Novos',
      alternateName: 'CCCN',
      url: SITE_URL,
      inLanguage: 'pt-BR',
      publisher: { '@id': `${SITE_URL}/#igreja` },
    },
  ],
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const fontKey = await getFontKey()

  return (
    <html
      lang="pt-BR"
      data-font={fontKey}
      className={`${playfair.variable} ${dmSans.variable} ${inter.variable} ${arimo.variable}`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
