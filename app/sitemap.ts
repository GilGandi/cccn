import type { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'
import { SITE_URL, PUBLIC_ROUTES } from '@/lib/site'

// Renovado de hora em hora, para incluir os artigos novos.
export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date()
  // Sem banco (ex.: durante o build) o sitemap sai só com as páginas fixas.
  const artigos = await prisma.palavra.findMany({
    where: { publicado: true, tipo: 'artigo', slug: { not: null } },
    select: { slug: true, updatedAt: true },
    orderBy: { data: 'desc' },
    take: 1000,
  }).catch(() => [])
  return [
    ...PUBLIC_ROUTES.map(r => ({
      url: `${SITE_URL}${r.path === '/' ? '' : r.path}`,
      lastModified,
      changeFrequency: r.changeFrequency,
      priority: r.priority,
    })),
    ...artigos.map(a => ({ url: `${SITE_URL}/palavras/${a.slug}`, lastModified: a.updatedAt, changeFrequency: 'monthly' as const, priority: 0.6 })),
  ]
}
