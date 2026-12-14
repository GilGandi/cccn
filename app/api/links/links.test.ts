import { describe, test, expect, vi } from 'vitest'
import { prisma, loginAs, req, params, json, ID } from '@/test/mocks'
import { GET, POST } from './route'
import { PATCH, DELETE } from './[id]/route'
import { GET as ICONES } from './icones/route'
import { GET as PERFIL_GET, PUT as PERFIL_PUT } from './perfil/route'

const asLinks = () => loginAs('EDITOR', { links: true })

describe('/api/links', () => {
  test('GET exige permissão', async () => {
    expect((await GET(req('/l'))).status).toBe(401)
    asLinks()
    prisma.linkPagina.findMany.mockResolvedValue([{ id: 1 }])
    expect(await json(await GET(req('/l')))).toEqual([{ id: 1 }])
  })

  test('POST cria com ordem sequencial e URL normalizada', async () => {
    asLinks()
    prisma.linkPagina.count.mockResolvedValue(3)
    prisma.linkPagina.aggregate.mockResolvedValue({ _max: { ordem: 7 } })
    prisma.linkPagina.create.mockImplementation(async ({ data }: any) => data)
    const r = await json(await POST(req('/l', { body: { titulo: ' Insta ', url: 'instagram.com/cccn' } })))
    expect(r).toEqual({ titulo: 'Insta', url: 'https://instagram.com/cccn', icone: null, ativo: true, ordem: 8 })
  })

  test('POST sem links anteriores começa em 1 e aceita ícone', async () => {
    asLinks()
    prisma.linkPagina.count.mockResolvedValue(0)
    prisma.linkPagina.aggregate.mockResolvedValue({ _max: { ordem: null } })
    prisma.linkPagina.create.mockImplementation(async ({ data }: any) => data)
    const r = await json(await POST(req('/l', { body: { titulo: 'a', url: 'a.com', icone: 'lucide:Star', ativo: false } })))
    expect(r).toMatchObject({ ordem: 1, icone: 'lucide:star', ativo: false })
  })

  test.each([
    [{ url: 'a.com' }, 'título'],
    [{ titulo: 'a', url: 'javascript:alert(1)' }, 'URL'],
    [{ titulo: 'a', url: 'a.com', icone: '<x>' }, 'Ícone'],
  ])('POST rejeita %#', async (body, msg) => {
    asLinks()
    const res = await POST(req('/l', { body }))
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })

  test('POST respeita o limite de 60 links', async () => {
    asLinks()
    prisma.linkPagina.count.mockResolvedValue(60)
    const res = await POST(req('/l', { body: { titulo: 'a', url: 'a.com' } }))
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain('60')
  })
})

describe('/api/links/[id]', () => {
  const patch = (body: unknown, id = ID) => PATCH(req('/l', { method: 'PATCH', body }), params({ id }))

  test('PATCH: sem login, id inválido', async () => {
    expect((await patch({})).status).toBe(401)
    asLinks()
    expect((await patch({}, 'x')).status).toBe(400)
  })
  test('PATCH atualiza apenas o que veio', async () => {
    asLinks()
    prisma.linkPagina.update.mockResolvedValue({ id: ID })
    await patch({ titulo: ' T ', url: 'x.com', icone: '', ativo: false, ordem: 4.7, lixo: 1 })
    expect(prisma.linkPagina.update.mock.calls[0][0].data).toEqual({ titulo: 'T', url: 'https://x.com', icone: null, ativo: false, ordem: 4 })
  })
  test.each([
    [{ titulo: ' ' }, 'título'],
    [{ url: 'javascript:1' }, 'URL'],
    [{ icone: 5 }, 'Ícone'],
  ])('PATCH rejeita %#', async (body, msg) => {
    asLinks()
    const res = await patch(body)
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })
  test('PATCH e DELETE: 404 e sucesso', async () => {
    asLinks()
    prisma.linkPagina.update.mockRejectedValue(new Error('x'))
    prisma.linkPagina.delete.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({})
    expect((await patch({ ativo: true })).status).toBe(404)
    expect((await DELETE(req('/l', { method: 'DELETE' }), params({ id: ID }))).status).toBe(404)
    expect((await DELETE(req('/l', { method: 'DELETE' }), params({ id: ID }))).status).toBe(200)
    expect((await DELETE(req('/l', { method: 'DELETE' }), params({ id: 'x' }))).status).toBe(400)
  })
  test('DELETE exige login', async () => {
    expect((await DELETE(req('/l', { method: 'DELETE' }), params({ id: ID }))).status).toBe(401)
  })
})

describe('/api/links/icones', () => {
  test('exige permissão e ignora buscas curtas', async () => {
    expect((await ICONES(req('/i?q=ab'))).status).toBe(401)
    asLinks()
    expect(await json(await ICONES(req('/i?q=a')))).toEqual({ icons: [] })
  })
  test('filtra nomes inválidos vindos do Iconify', async () => {
    asLinks()
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ icons: ['mdi:church', '../x', 5, 'a:b'] }))))
    expect(await json(await ICONES(req('/i?q=igreja')))).toEqual({ icons: ['mdi:church', 'a:b'] })
    vi.unstubAllGlobals()
  })
  test('502 quando o Iconify falha', async () => {
    asLinks()
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })))
    expect((await ICONES(req('/i?q=igreja'))).status).toBe(502)
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('rede') }))
    expect((await ICONES(req('/i?q=igreja'))).status).toBe(502)
    vi.unstubAllGlobals()
  })
  test('resposta sem lista de ícones vira lista vazia', async () => {
    asLinks()
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')))
    expect(await json(await ICONES(req('/i?q=igreja')))).toEqual({ icons: [] })
    vi.unstubAllGlobals()
  })
})

describe('/api/links/perfil', () => {
  test('GET devolve vazios quando não há perfil', async () => {
    expect((await PERFIL_GET(req('/p'))).status).toBe(401)
    asLinks()
    prisma.linksPerfil.findUnique.mockResolvedValue(null)
    expect(await json(await PERFIL_GET(req('/p')))).toEqual({ nome: '', frase: '', fotoUrl: '', splashUrl: '' })
    prisma.linksPerfil.findUnique.mockResolvedValue({ nome: 'N', frase: 'F', fotoUrl: '/a.png' })
    expect(await json(await PERFIL_GET(req('/p')))).toEqual({ nome: 'N', frase: 'F', fotoUrl: '/a.png', splashUrl: '' })
  })
  test('PUT salva com upsert e valida a foto', async () => {
    expect((await PERFIL_PUT(req('/p', { method: 'PUT', body: {} }))).status).toBe(401)
    asLinks()
    prisma.linksPerfil.upsert.mockResolvedValue({})
    expect((await PERFIL_PUT(req('/p', { method: 'PUT', body: { nome: ' N ', frase: ' F ', fotoUrl: 'https://x.com/a.png' } }))).status).toBe(200)
    expect(prisma.linksPerfil.upsert.mock.calls[0][0].update).toEqual({ nome: 'N', frase: 'F', fotoUrl: 'https://x.com/a.png', splashUrl: null })
    await PERFIL_PUT(req('/p', { method: 'PUT', body: { nome: 5 } }))
    expect(prisma.linksPerfil.upsert.mock.calls[1][0].update).toEqual({ nome: null, frase: null, fotoUrl: null, splashUrl: null })
    expect((await PERFIL_PUT(req('/p', { method: 'PUT', body: { fotoUrl: 'http://x.com/a.png' } }))).status).toBe(400)
    expect((await PERFIL_PUT(req('/p', { method: 'PUT', body: { splashUrl: 'http://x.com/a.png' } }))).status).toBe(400)
  })
})
