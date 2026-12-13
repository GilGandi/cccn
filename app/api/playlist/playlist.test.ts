import { describe, test, expect } from 'vitest'
import { prisma, loginAs, req, params, json, ID } from '@/test/mocks'
import { GET, POST } from './route'
import { PUT, DELETE } from './[id]/route'

test('GET lista playlists ativas', async () => {
  prisma.playlist.findMany.mockResolvedValue([])
  await GET()
  expect(prisma.playlist.findMany.mock.calls[0][0].where).toEqual({ ativo: true })
})

describe('POST', () => {
  test('exige permissão louvor', async () => {
    expect((await POST(req('/p', { body: {} }))).status).toBe(401)
    loginAs('EDITOR', {})
    expect((await POST(req('/p', { body: {} }))).status).toBe(403)
  })
  test.each([
    ['https://open.spotify.com/playlist/1', 'spotify'],
    ['https://music.youtube.com/playlist?list=1', 'youtube'],
    ['https://youtu.be/abc', 'youtube'],
  ])('detecta o tipo pelo host de %s', async (url, tipo) => {
    loginAs('EDITOR', { louvor: true })
    prisma.playlist.create.mockImplementation(async ({ data }: any) => data)
    expect((await json(await POST(req('/p', { body: { titulo: 'Louvores', url } })))).tipo).toBe(tipo)
  })
  test.each([
    [{ url: 'https://youtu.be/a' }, 'Título'],
    [{ titulo: 'a' }, 'URL é obrigatória'],
    [{ titulo: 'a', url: 'https://deezer.com/x' }, 'inválida'],
  ])('rejeita %#', async (body, msg) => {
    loginAs('ADMIN')
    const res = await POST(req('/p', { body }))
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })
})

describe('PUT / DELETE', () => {
  const put = (body: unknown, id = ID) => PUT(req('/p', { method: 'PUT', body }), params({ id }))
  test('sem login / id inválido', async () => {
    expect((await put({})).status).toBe(401)
    expect((await DELETE(req('/p', { method: 'DELETE' }), params({ id: ID }))).status).toBe(401)
    loginAs('ADMIN')
    expect((await put({}, 'x')).status).toBe(400)
    expect((await DELETE(req('/p', { method: 'DELETE' }), params({ id: 'x' }))).status).toBe(400)
  })
  test('atualiza recalculando o tipo', async () => {
    loginAs('ADMIN')
    prisma.playlist.update.mockResolvedValue({})
    await put({ titulo: ' T ', url: 'https://open.spotify.com/x', ativo: false })
    expect(prisma.playlist.update.mock.calls[0][0].data).toEqual({ titulo: 'T', url: 'https://open.spotify.com/x', tipo: 'spotify', ativo: false })
    await put({ url: '' })
    expect(prisma.playlist.update.mock.calls[1][0].data).toEqual({ url: '' })
  })
  test('rejeita URL inválida e corpo vazio', async () => {
    loginAs('ADMIN')
    expect((await put({ url: 'https://evil.com' })).status).toBe(400)
    expect((await put({})).status).toBe(400)
  })
  test('404 e sucesso', async () => {
    loginAs('ADMIN')
    prisma.playlist.update.mockRejectedValue(new Error('x'))
    prisma.playlist.delete.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({})
    expect((await put({ ativo: true })).status).toBe(404)
    expect((await DELETE(req('/p', { method: 'DELETE' }), params({ id: ID }))).status).toBe(404)
    expect((await DELETE(req('/p', { method: 'DELETE' }), params({ id: ID }))).status).toBe(200)
  })
})
