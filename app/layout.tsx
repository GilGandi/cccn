import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { getFontKey } from '@/lib/site-settings'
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
  title: 'Comunidade Cristã de Campos Novos — C.C.C.N',
  description: 'C.C.C.N Ministério Apostólico do Coração de Deus. Cultos aos domingos das 19h às 21h. Rua João Gonçalves de Araújo, 829 — Bairro Aparecida, Campos Novos – SC.',
  keywords: ['igreja', 'Campos Novos', 'comunidade cristã', 'CCCN', 'culto', 'evangélica'],
  metadataBase: new URL('https://cccn.up.railway.app'),
  openGraph: {
    title: 'Comunidade Cristã de Campos Novos',
    description: 'Ministério Apostólico do Coração de Deus. Cultos aos domingos das 19h às 21h.',
    locale: 'pt_BR',
    type: 'website',
  },
  other: {
    'theme-color': '#0a0a0a',
  },
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Church',
  name: 'Comunidade Cristã de Campos Novos',
  alternateName: 'CCCN',
  url: 'https://cccn.up.railway.app',
  telephone: '+554991529414',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Rua João Gonçalves de Araújo, 829',
    addressLocality: 'Campos Novos',
    addressRegion: 'SC',
    postalCode: '89620-000',
    addressCountry: 'BR',
  },
  openingHours: 'Su 19:00-21:00',
  sameAs: ['https://instagram.com/cccnchurch'],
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
