import { describe, test, expect } from 'vitest'
import { prisma, loginAs, req, params, json, ID } from '@/test/mocks'
import { GET, POST } from './route'
import { PUT, DELETE } from './[id]/route'

test('GET lista só líderes ativos', async () => {
  prisma.lider.findMany.mockResolvedValue([])
  await GET()
  expect(prisma.lider.findMany.mock.calls[0][0].where).toEqual({ ativo: true })
})

describe('POST', () => {
  test('exige permissão lideres', async () => {
    expect((await POST(req('/l', { body: {} }))).status).toBe(401)
    loginAs('EDITOR', {})
    expect((await POST(req('/l', { body: {} }))).status).toBe(403)
  })
  test('cria e limita a ordem entre 0 e 9999', async () => {
    loginAs('EDITOR', { lideres: true })
    prisma.lider.create.mockImplementation(async ({ data }: any) => data)
    const a = await json(await POST(req('/l', { body: { nome: ' Ana ', cargo: 'Pastora', ordem: 123456.7, fotoUrl: 'https://x.com/a.png' } })))
    expect(a).toMatchObject({ nome: 'Ana', cargo: 'Pastora', ordem: 9999, fotoUrl: 'https://x.com/a.png' })
    const b = await json(await POST(req('/l', { body: { nome: 'B', cargo: 'C', ordem: -5 } })))
    expect(b.ordem).toBe(0)
    const c = await json(await POST(req('/l', { body: { nome: 'B', cargo: 'C' } })))
    expect(c).toMatchObject({ ordem: 0, fotoUrl: null })
  })
  test.each([
    [{ cargo: 'x' }, 'Nome'],
    [{ nome: 'x' }, 'Cargo'],
    [{ nome: 'x', cargo: 'y', fotoUrl: 'javascript:1' }, 'foto'],
    [{ nome: 'x', cargo: 'y', ordem: 'abc' }, 'Ordem'],
  ])('rejeita %#', async (body, msg) => {
    loginAs('ADMIN')
    const res = await POST(req('/l', { body }))
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })
})

describe('PUT / DELETE', () => {
  test('sem login ou id inválido', async () => {
    expect((await PUT(req('/l', { method: 'PUT', body: {} }), params({ id: ID }))).status).toBe(401)
    expect((await DELETE(req('/l', { method: 'DELETE' }), params({ id: ID }))).status).toBe(401)
    loginAs('ADMIN')
    expect((await PUT(req('/l', { method: 'PUT', body: {} }), params({ id: 'x' }))).status).toBe(400)
    expect((await DELETE(req('/l', { method: 'DELETE' }), params({ id: 'x' }))).status).toBe(400)
  })
  test('atualiza só os campos válidos', async () => {
    loginAs('ADMIN')
    prisma.lider.update.mockResolvedValue({ id: ID })
    const res = await PUT(req('/l', { method: 'PUT', body: { nome: ' N ', cargo: 'C', bio: '<p>x</p>', fotoUrl: '', ordem: 3.9, ativo: false, lixo: 1 } }), params({ id: ID }))
    expect(res.status).toBe(200)
    expect(prisma.lider.update.mock.calls[0][0].data).toEqual({ nome: 'N', cargo: 'C', bio: '<p>x</p>', fotoUrl: null, ordem: 3, ativo: false })
  })
  test('rejeita corpo vazio e foto inválida', async () => {
    loginAs('ADMIN')
    expect((await PUT(req('/l', { method: 'PUT', body: { lixo: 1 } }), params({ id: ID }))).status).toBe(400)
    expect((await PUT(req('/l', { method: 'PUT', body: { fotoUrl: 'http://x' } }), params({ id: ID }))).status).toBe(400)
  })
  test('404 e exclusão', async () => {
    loginAs('ADMIN')
    prisma.lider.update.mockRejectedValue(new Error('x'))
    prisma.lider.delete.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({})
    expect((await PUT(req('/l', { method: 'PUT', body: { nome: 'a' } }), params({ id: ID }))).status).toBe(404)
    expect((await DELETE(req('/l', { method: 'DELETE' }), params({ id: ID }))).status).toBe(404)
    expect((await DELETE(req('/l', { method: 'DELETE' }), params({ id: ID }))).status).toBe(200)
  })
})
