import { describe, test, expect, beforeEach } from 'vitest'
import { prisma, loginAs, req, params, json, ID } from '@/test/mocks'
import { GET, POST } from './route'
import { PUT, DELETE } from './[id]/route'

const ok = { titulo: 'Fé que move', pregador: 'Pr. João', videoUrl: 'https://youtu.be/abc', data: '2026-03-01' }

describe('GET /api/palavras', () => {
  test('lista só as publicadas', async () => {
    prisma.palavra.findMany.mockResolvedValue([{ id: 1 }])
    const res = await GET()
    expect(await json(res)).toEqual([{ id: 1 }])
    expect(prisma.palavra.findMany.mock.calls[0][0].where).toEqual({ publicado: true })
  })
})

describe('POST /api/palavras', () => {
  beforeEach(() => { prisma.palavra.create.mockImplementation(async ({ data }: any) => ({ id: 'n', ...data })) })

  test('exige login e a permissão palavras', async () => {
    expect((await POST(req('/api/palavras', { body: ok }))).status).toBe(401)
    loginAs('EDITOR', { agenda: true })
    expect((await POST(req('/api/palavras', { body: ok }))).status).toBe(403)
    expect(prisma.palavra.create).not.toHaveBeenCalled()
  })

  test('editor com permissão cria a palavra', async () => {
    loginAs('EDITOR', { palavras: true })
    const res = await POST(req('/api/palavras', { body: { ...ok, descricao: '<p>oi<script>x</script></p>' } }))
    expect(res.status).toBe(200)
    const data = prisma.palavra.create.mock.calls[0][0].data
    expect(data).toMatchObject({ titulo: 'Fé que move', pregador: 'Pr. João', videoUrl: 'https://youtu.be/abc', publicado: true })
    expect(data.descricao).not.toContain('script')
  })

  test.each([
    [{ ...ok, titulo: '  ' }, 'Título'],
    [{ ...ok, videoUrl: 'https://evil.com/x' }, 'Link inválido'],
    [{ ...ok, data: 'ontem' }, 'Data inválida'],
  ])('rejeita dados inválidos %#', async (body, msg) => {
    loginAs('ADMIN')
    const res = await POST(req('/api/palavras', { body }))
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })

  test('aceita link de reel do Instagram e sem vídeo', async () => {
    loginAs('ADMIN')
    expect((await POST(req('/api/palavras', { body: { titulo: 'a', videoUrl: 'https://instagram.com/reel/abc/' } }))).status).toBe(200)
    expect((await POST(req('/api/palavras', { body: { titulo: 'a' } }))).status).toBe(200)
    expect(prisma.palavra.create.mock.calls[1][0].data.videoUrl).toBeNull()
  })

  test('recusa JSON inválido e content-type errado', async () => {
    loginAs('ADMIN')
    expect((await POST(req('/api/palavras', { method: 'POST', raw: '{x', headers: { 'content-type': 'application/json' } }))).status).toBe(400)
    expect((await POST(req('/api/palavras', { method: 'POST', raw: '{}', headers: { 'content-type': 'text/plain' } }))).status).toBe(400)
  })
})

describe('PUT/DELETE /api/palavras/[id]', () => {
  test('exige permissão', async () => {
    expect((await PUT(req('/x', { method: 'PUT', body: ok }), params({ id: ID }))).status).toBe(401)
    expect((await DELETE(req('/x', { method: 'DELETE' }), params({ id: ID }))).status).toBe(401)
  })

  test('id inválido', async () => {
    loginAs('ADMIN')
    expect((await PUT(req('/x', { method: 'PUT', body: ok }), params({ id: 'abc' }))).status).toBe(400)
    expect((await DELETE(req('/x', { method: 'DELETE' }), params({ id: 'abc' }))).status).toBe(400)
  })

  test('atualiza e normaliza os campos', async () => {
    loginAs('ADMIN')
    prisma.palavra.update.mockImplementation(async ({ data }: any) => ({ id: ID, ...data }))
    const res = await PUT(req('/x', { method: 'PUT', body: { ...ok, publicado: false } }), params({ id: ID }))
    expect(res.status).toBe(200)
    expect(prisma.palavra.update.mock.calls[0][0].data).toMatchObject({ titulo: 'Fé que move', publicado: false, videoUrl: 'https://youtu.be/abc' })
  })

  test('limpa o vídeo quando não enviado e ignora data inválida', async () => {
    loginAs('ADMIN')
    prisma.palavra.update.mockResolvedValue({})
    await PUT(req('/x', { method: 'PUT', body: { titulo: 'a', data: 'xx' } }), params({ id: ID }))
    const data = prisma.palavra.update.mock.calls[0][0].data
    expect(data.videoUrl).toBeNull()
    expect(data.data).toBeUndefined()
  })

  test.each([
    [{ titulo: '' }, 'Título'],
    [{ titulo: 'a', videoUrl: 'https://evil.com' }, 'Link inválido'],
  ])('rejeita %#', async (body, msg) => {
    loginAs('ADMIN')
    const res = await PUT(req('/x', { method: 'PUT', body }), params({ id: ID }))
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })

  test('404 quando não existe', async () => {
    loginAs('ADMIN')
    prisma.palavra.update.mockRejectedValue(new Error('P2025'))
    prisma.palavra.delete.mockRejectedValue(new Error('P2025'))
    expect((await PUT(req('/x', { method: 'PUT', body: ok }), params({ id: ID }))).status).toBe(404)
    expect((await DELETE(req('/x', { method: 'DELETE' }), params({ id: ID }))).status).toBe(404)
  })

  test('exclui', async () => {
    loginAs('EDITOR', { palavras: true })
    prisma.palavra.delete.mockResolvedValue({})
    const res = await DELETE(req('/x', { method: 'DELETE' }), params({ id: ID }))
    expect(await json(res)).toEqual({ ok: true })
    expect(prisma.palavra.delete).toHaveBeenCalledWith({ where: { id: ID } })
  })
})
