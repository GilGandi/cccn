import { describe, test, expect } from 'vitest'
import { prisma, loginAs, req, params, json, ID } from '@/test/mocks'
import { GET, POST } from './route'
import { PUT, DELETE } from './[id]/route'

test('GET lista categorias por nome', async () => {
  prisma.categoria.findMany.mockResolvedValue([{ id: 1 }])
  expect(await json(await GET())).toEqual([{ id: 1 }])
})

describe('POST', () => {
  test('exige permissão agenda', async () => {
    expect((await POST(req('/c', { body: { nome: 'x' } }))).status).toBe(401)
    loginAs('EDITOR', { galeria: true })
    expect((await POST(req('/c', { body: { nome: 'x' } }))).status).toBe(403)
  })
  test('cria com cor padrão', async () => {
    loginAs('EDITOR', { agenda: true })
    prisma.categoria.create.mockImplementation(async ({ data }: any) => data)
    const res = await POST(req('/c', { body: { nome: '  Culto  ' } }))
    expect(await json(res)).toEqual({ nome: 'Culto', cor: '#c8b99a', fotoUrl: null })
  })
  test.each([
    [{ nome: ' ' }, 'Nome'],
    [{ nome: 'a', cor: 'vermelho' }, 'Cor'],
    [{ nome: 'a', fotoUrl: 'http://x.com/a.png' }, 'foto'],
  ])('rejeita %#', async (body, msg) => {
    loginAs('ADMIN')
    const res = await POST(req('/c', { body }))
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })
})

describe('PUT / DELETE', () => {
  test('validações', async () => {
    loginAs('ADMIN')
    expect((await PUT(req('/c', { method: 'PUT', body: { nome: 'a' } }), params({ id: 'x' }))).status).toBe(400)
    expect((await PUT(req('/c', { method: 'PUT', body: { nome: '' } }), params({ id: ID }))).status).toBe(400)
    expect((await PUT(req('/c', { method: 'PUT', body: { nome: 'a', cor: 'x' } }), params({ id: ID }))).status).toBe(400)
    expect((await PUT(req('/c', { method: 'PUT', body: { nome: 'a', fotoUrl: 'ftp://x' } }), params({ id: ID }))).status).toBe(400)
    expect((await DELETE(req('/c', { method: 'DELETE' }), params({ id: 'x' }))).status).toBe(400)
  })
  test('atualiza, exclui e devolve 404', async () => {
    loginAs('ADMIN')
    prisma.categoria.update.mockResolvedValueOnce({ id: ID })
    expect((await PUT(req('/c', { method: 'PUT', body: { nome: 'a', cor: '#ffffff', fotoUrl: 'https://x.com/a.png' } }), params({ id: ID }))).status).toBe(200)
    prisma.categoria.delete.mockResolvedValueOnce({})
    expect(await json(await DELETE(req('/c', { method: 'DELETE' }), params({ id: ID })))).toEqual({ ok: true })
    prisma.categoria.update.mockRejectedValueOnce(new Error('x'))
    prisma.categoria.delete.mockRejectedValueOnce(new Error('x'))
    expect((await PUT(req('/c', { method: 'PUT', body: { nome: 'a' } }), params({ id: ID }))).status).toBe(404)
    expect((await DELETE(req('/c', { method: 'DELETE' }), params({ id: ID }))).status).toBe(404)
  })
  test('sem login', async () => {
    expect((await PUT(req('/c', { method: 'PUT', body: {} }), params({ id: ID }))).status).toBe(401)
    expect((await DELETE(req('/c', { method: 'DELETE' }), params({ id: ID }))).status).toBe(401)
  })
})
