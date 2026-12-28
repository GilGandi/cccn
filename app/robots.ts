import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: ['/', '/api/palavras/imagens/'], disallow: ['/admin', '/api/', '/links'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
