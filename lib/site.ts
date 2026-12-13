// Endereço público do site, usado em canonical, sitemap, robots e Open Graph.
// Ao trocar para um domínio próprio, defina NEXT_PUBLIC_SITE_URL no Railway (ex.: https://cccn.com.br).
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://cccn.up.railway.app').replace(/\/+$/, '')

export const SITE_NAME = 'CCCN — Comunidade Cristã de Campos Novos'

// Páginas públicas que devem aparecer no Google (o sitemap usa esta lista).
export const PUBLIC_ROUTES: { path: string; priority: number; changeFrequency: 'daily' | 'weekly' | 'monthly' }[] = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/agenda', priority: 0.9, changeFrequency: 'daily' },
  { path: '/historia', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/lideranca', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/palavras', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/louvor', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/galeria', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/inscricoes', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/doacoes', priority: 0.5, changeFrequency: 'monthly' },
]

// Base do Open Graph: Next substitui (não mescla) o openGraph do layout quando a página define o seu,
// então cada página espalha esta base para manter imagem, idioma e nome do site.
export const OG_BASE = {
  siteName: SITE_NAME,
  locale: 'pt_BR',
  type: 'website' as const,
  images: [{ url: '/logo.png', alt: 'Logo da Comunidade Cristã de Campos Novos (CCCN)' }],
}
