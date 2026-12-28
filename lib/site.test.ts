import { describe, test, expect, vi } from 'vitest'
import { prisma } from '@/test/mocks'

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }))

import { SITE_URL, SITE_NAME, PUBLIC_ROUTES, OG_BASE } from './site'
import { getFontKey } from './site-settings'
import robots from '../app/robots'
import sitemap from '../app/sitemap'

test('rotas públicas são únicas, começam com / e têm prioridade válida', () => {
  const paths = PUBLIC_ROUTES.map(r => r.path)
  expect(new Set(paths).size).toBe(paths.length)
  for (const r of PUBLIC_ROUTES) {
    expect(r.path.startsWith('/')).toBe(true)
    expect(r.priority).toBeGreaterThan(0)
    expect(r.priority).toBeLessThanOrEqual(1)
  }
  expect(paths).toContain('/')
})

test('SITE_URL não termina com barra', () => { expect(SITE_URL.endsWith('/')).toBe(false) })
test('Open Graph base', () => { expect(OG_BASE).toMatchObject({ siteName: SITE_NAME, locale: 'pt_BR' }) })

test('robots esconde admin, api e /links e aponta o sitemap', () => {
  const r = robots()
  expect(JSON.stringify(r.rules)).toContain('/admin')
  expect(JSON.stringify(r.rules)).toContain('/api/')
  expect(JSON.stringify(r.rules)).toContain('/links')
  expect(r.sitemap).toBe(`${SITE_URL}/sitemap.xml`)
})

test('sitemap lista todas as rotas públicas, e a home sem barra final', async () => {
  prisma.palavra.findMany.mockRejectedValue(new Error('sem banco'))
  const s = await sitemap()
  expect(s).toHaveLength(PUBLIC_ROUTES.length)
  expect(s[0].url).toBe(SITE_URL)
  expect(s.map(x => x.url)).toContain(`${SITE_URL}/agenda`)
  expect(s.some(x => x.url.includes('/admin'))).toBe(false)
})

test('sitemap inclui os artigos publicados', async () => {
  prisma.palavra.findMany.mockResolvedValue([{ slug: 'fe-que-move', updatedAt: new Date('2026-03-01') }])
  const s = await sitemap()
  expect(s.at(-1)?.url).toBe(`${SITE_URL}/palavras/fe-que-move`)
  expect(prisma.palavra.findMany.mock.calls[0][0].where).toMatchObject({ publicado: true, tipo: 'artigo' })
})

describe('getFontKey', () => {
  test('devolve a fonte salva, ou o padrão se inválida ou se o banco falhar', async () => {
    prisma.siteSettings.findUnique.mockResolvedValueOnce({ fontKey: 'playfair' })
    expect(await getFontKey()).toBe('playfair')
    prisma.siteSettings.findUnique.mockResolvedValueOnce({ fontKey: 'zzz' })
    expect(await getFontKey()).toBe('default')
    prisma.siteSettings.findUnique.mockRejectedValueOnce(new Error('db'))
    expect(await getFontKey()).toBe('default')
  })
})
