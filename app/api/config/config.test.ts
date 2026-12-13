import { describe, test, expect } from 'vitest'
import { prisma, loginAs, req, json } from '@/test/mocks'
import { GET, POST } from './route'
import { getConfigs, setConfig } from '@/lib/config'

describe('lib/config', () => {
  test('mistura padrões com o banco e esconde chaves internas e removidas', async () => {
    prisma.config.findMany.mockResolvedValue([
      { id: 'nome_curto', valor: 'CCCN' }, { id: 'push_enviado:1', valor: 'x' }, { id: 'telefone', valor: '123' }, { id: 'extra', valor: 'e' },
    ])
    const c = await getConfigs()
    expect(c.nome_curto).toBe('CCCN')
    expect(c.nome_igreja).toBeTruthy()
    expect(c.extra).toBe('e')
    expect(c).not.toHaveProperty('push_enviado:1')
    expect(c).not.toHaveProperty('telefone')
  })
  test('setConfig faz upsert', async () => {
    await setConfig('a', 'b')
    expect(prisma.config.upsert).toHaveBeenCalledWith({ where: { id: 'a' }, update: { valor: 'b' }, create: { id: 'a', valor: 'b' } })
  })
})

test('GET público devolve as configurações', async () => {
  prisma.config.findMany.mockResolvedValue([])
  expect((await json(await GET())).nome_igreja).toBeTruthy()
})

describe('POST /api/config', () => {
  const post = (body: unknown) => POST(req('/c', { body }))
  test('só administradores', async () => {
    expect((await post({})).status).toBe(401)
    loginAs('EDITOR', { configuracoes: true })
    expect((await post({})).status).toBe(403)
  })
  test('ignora chaves desconhecidas e valores que não são texto; sanitiza', async () => {
    loginAs('ADMIN')
    expect(await json(await post({
      subtitulo: 'Novo', cep: '89.620-000abc', historia_p1: '<p>ok<script>x</script></p>', hack: 'x', cidade: 5, home_historia: 'a'.repeat(3000),
    }))).toEqual({ ok: true, updated: 4 })
    const calls = Object.fromEntries(prisma.config.upsert.mock.calls.map((c: any) => [c[0].where.id, c[0].update.valor]))
    expect(calls.subtitulo).toBe('Novo')
    expect(calls.cep).toBe('89620-000')
    expect(calls.historia_p1).not.toContain('script')
    expect(calls.home_historia).toHaveLength(2000)
    expect(calls).not.toHaveProperty('hack')
  })
  test.each([
    [{ instagram: 'https://facebook.com/x' }, 'Instagram'],
    [{ facebook: 'http://facebook.com/x' }, 'Facebook'],
    [{ tiktok: 'https://x.com' }, 'TikTok'],
    [{ maps_link: 'https://evil.com' }, 'Maps'],
    [{ instagram_handle: '@bad handle' }, 'usuário'],
  ])('valida %#', async (body, msg) => {
    loginAs('ADMIN')
    const res = await post(body)
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
    expect(prisma.config.upsert).not.toHaveBeenCalled()
  })
  test('aceita valores válidos e vazios', async () => {
    loginAs('SUPERADMIN')
    expect(await json(await post({ instagram: 'https://instagram.com/cccn', facebook: 'https://facebook.com/cccn', tiktok: '', maps_link: 'https://maps.app.goo.gl/x', instagram_handle: 'cccn' })))
      .toEqual({ ok: true, updated: 5 })
  })
})
