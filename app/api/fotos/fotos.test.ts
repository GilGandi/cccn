import { describe, test, expect } from 'vitest'
import { prisma, loginAs, req, params, json, ID } from '@/test/mocks'
import { GET, POST } from './route'
import { DELETE } from './[id]/route'

test('GET lista as fotos', async () => {
  prisma.foto.findMany.mockResolvedValue([{ id: 1 }])
  expect(await json(await GET())).toEqual([{ id: 1 }])
})

describe('POST', () => {
  test('exige permissão galeria', async () => {
    expect((await POST(req('/f', { body: {} }))).status).toBe(401)
    loginAs('EDITOR', { agenda: true })
    expect((await POST(req('/f', { body: {} }))).status).toBe(403)
  })
  test('rejeita URL inválida', async () => {
    loginAs('ADMIN')
    expect((await POST(req('/f', { body: { url: 'http://x.com/a.png' } }))).status).toBe(400)
    expect((await POST(req('/f', { body: {} }))).status).toBe(400)
  })
  test('galeria desconhecida cai em "geral"', async () => {
    loginAs('EDITOR', { galeria: true })
    prisma.foto.create.mockImplementation(async ({ data }: any) => data)
    expect(await json(await POST(req('/f', { body: { url: 'https://x.com/a.png', galeria: 'hack', legenda: ' oi ' } })))).toMatchObject({ galeria: 'geral', legenda: 'oi', categoriaId: null })
    expect((await json(await POST(req('/f', { body: { url: 'https://x.com/a.png', galeria: 'jovens' } })))).galeria).toBe('jovens')
  })
})

describe('DELETE', () => {
  test('sem login, id inválido, 404 e sucesso', async () => {
    expect((await DELETE(req('/f', { method: 'DELETE' }), params({ id: ID }))).status).toBe(401)
    loginAs('EDITOR', { galeria: true })
    expect((await DELETE(req('/f', { method: 'DELETE' }), params({ id: 'x' }))).status).toBe(400)
    prisma.foto.delete.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({})
    expect((await DELETE(req('/f', { method: 'DELETE' }), params({ id: ID }))).status).toBe(404)
    expect((await DELETE(req('/f', { method: 'DELETE' }), params({ id: ID }))).status).toBe(200)
  })
})
