import { describe, test, expect, vi } from 'vitest'
import { prisma, loginAs, req, params, json, ID } from '@/test/mocks'
import { GET, POST } from './route'
import { GET as GET_ID, PUT, DELETE } from './[id]/route'

const asAdmin = () => loginAs('EDITOR', { participantes: true })

describe('/api/participantes', () => {
  test('exige permissão', async () => {
    expect((await GET(req('/p'))).status).toBe(401)
    expect((await POST(req('/p', { body: {} }))).status).toBe(401)
    loginAs('EDITOR', {})
    expect((await GET(req('/p'))).status).toBe(403)
  })

  test('GET busca pelo termo e trata erro do banco', async () => {
    asAdmin()
    prisma.participante.findMany.mockResolvedValueOnce([{ id: 1 }])
    expect(await json(await GET(req('/p?q= maria ')))).toEqual([{ id: 1 }])
    expect(prisma.participante.findMany.mock.calls[0][0].where).toEqual({ nome: { contains: 'maria', mode: 'insensitive' } })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    prisma.participante.findMany.mockRejectedValueOnce(new Error('db'))
    expect((await GET(req('/p'))).status).toBe(500)
  })

  test('POST cadastra normalizando os campos', async () => {
    asAdmin()
    prisma.participante.create.mockImplementation(async ({ data }: any) => data)
    const r = await json(await POST(req('/p', { body: { nome: ' Maria Silva ', sexo: 'F', idade: '30', logradouro: ' Rua A ', numero: '', cidade: 'X' } })))
    expect(r).toEqual({ nome: 'Maria Silva', sexo: 'F', idade: 30, logradouro: 'Rua A', numero: null, bairro: null, cidade: 'X', estado: null })
    expect(await json(await POST(req('/p', { body: { nome: 'Ana Souza' } })))).toMatchObject({ sexo: null, idade: null })
  })

  test.each([
    [{ nome: 'Maria' }, 'sobrenome'],
    [{ nome: 'Maria Silva', sexo: 'X' }, 'Sexo'],
    [{ nome: 'Maria Silva', idade: 200 }, 'Idade'],
    [{ nome: 'Maria Silva', idade: 'a' }, 'Idade'],
  ])('POST rejeita %#', async (body, msg) => {
    asAdmin()
    const res = await POST(req('/p', { body }))
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })

  test('POST trata erro do banco', async () => {
    asAdmin()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    prisma.participante.create.mockRejectedValue(new Error('db'))
    expect((await POST(req('/p', { body: { nome: 'Maria Silva' } }))).status).toBe(500)
  })
})

describe('/api/participantes/[id]', () => {
  const put = (body: unknown, id = ID) => PUT(req('/p', { method: 'PUT', body }), params({ id }))
  const del = (id = ID) => DELETE(req('/p', { method: 'DELETE' }), params({ id }))

  test('sem login ou id inválido', async () => {
    expect((await GET_ID(req('/p'), params({ id: ID }))).status).toBe(401)
    expect((await put({})).status).toBe(401)
    expect((await del()).status).toBe(401)
    asAdmin()
    expect((await GET_ID(req('/p'), params({ id: 'x' }))).status).toBe(400)
    expect((await put({}, 'x')).status).toBe(400)
    expect((await del('x')).status).toBe(400)
  })

  test('GET: 404, sucesso e erro', async () => {
    asAdmin()
    prisma.participante.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: ID })
    expect((await GET_ID(req('/p'), params({ id: ID }))).status).toBe(404)
    expect((await GET_ID(req('/p'), params({ id: ID }))).status).toBe(200)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    prisma.participante.findUnique.mockRejectedValueOnce(new Error('db'))
    expect((await GET_ID(req('/p'), params({ id: ID }))).status).toBe(500)
  })

  test('PUT atualiza só o que veio e limita a idade', async () => {
    asAdmin()
    prisma.participante.update.mockImplementation(async ({ data }: any) => data)
    expect(await json(await put({ nome: ' Maria Silva ', sexo: '', idade: 999, bairro: ' B ', numero: null, estado: '', cidade: 'C', logradouro: 'L' })))
      .toEqual({ nome: 'Maria Silva', sexo: null, idade: 150, bairro: 'B', numero: null, estado: null, cidade: 'C', logradouro: 'L' })
    expect(await json(await put({ idade: null }))).toEqual({ idade: null })
  })

  test('PUT rejeita nome sem sobrenome e sexo inválido', async () => {
    asAdmin()
    expect((await put({ nome: 'Maria' })).status).toBe(400)
    expect((await put({ sexo: 'Z' })).status).toBe(400)
  })

  test('PUT/DELETE: P2025 vira 404; outros erros 500', async () => {
    asAdmin()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    prisma.participante.update.mockRejectedValueOnce({ code: 'P2025' }).mockRejectedValueOnce(new Error('db'))
    prisma.participante.delete.mockRejectedValueOnce({ code: 'P2025' }).mockRejectedValueOnce(new Error('db')).mockResolvedValueOnce({})
    expect((await put({ nome: 'Maria Silva' })).status).toBe(404)
    expect((await put({ nome: 'Maria Silva' })).status).toBe(500)
    expect((await del()).status).toBe(404)
    expect((await del()).status).toBe(500)
    expect(await json(await del())).toEqual({ ok: true })
  })
})
