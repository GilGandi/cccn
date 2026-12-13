import { describe, test, expect, vi } from 'vitest'
import { prisma, loginAs, req, params, json, ID } from '@/test/mocks'
import { GET, POST } from './route'
import { GET as GET_ID, PUT, DELETE } from './[id]/route'
import { GET as LISTA, POST as INSCREVER } from './[id]/inscricoes/route'
import { DELETE as DEL_INSCRICAO } from './[id]/inscricoes/[iid]/route'

const ok = { titulo: 'Retiro de Jovens', dataEncerramento: '2026-12-01' }

describe('GET /api/eventos-inscricao', () => {
  test('visitante vê só os ativos; quem gerencia vê todos', async () => {
    prisma.eventoInscricao.findMany.mockResolvedValue([])
    await GET(req('/e'))
    expect(prisma.eventoInscricao.findMany.mock.calls[0][0].where).toEqual({ ativo: true })
    loginAs('EDITOR', { inscricoes: true })
    await GET(req('/e'))
    expect(prisma.eventoInscricao.findMany.mock.calls[1][0].where).toEqual({})
  })
})

describe('POST /api/eventos-inscricao', () => {
  const post = (body: unknown) => POST(req('/e', { body }))
  test('exige permissão', async () => {
    expect((await post(ok)).status).toBe(401)
    loginAs('EDITOR', {})
    expect((await post(ok)).status).toBe(403)
  })
  test('cria com slug sem acentos e limita as vagas', async () => {
    loginAs('EDITOR', { inscricoes: true })
    prisma.eventoInscricao.findFirst.mockResolvedValue(null)
    prisma.eventoInscricao.create.mockImplementation(async ({ data }: any) => data)
    const r = await json(await post({ ...ok, titulo: 'Retiro São João!', vagas: 1_000_000, sexoObrig: 1, datas: ['a'] }))
    expect(r).toMatchObject({ slug: 'retiro-sao-joao', vagas: 99999, sexoObrig: true, idadeObrig: false, datas: '["a"]' })
    expect((await json(await post(ok))).vagas).toBeNull()
  })
  test('slug repetido recebe sufixo', async () => {
    loginAs('ADMIN')
    prisma.eventoInscricao.findFirst.mockResolvedValue({ id: 'x' })
    prisma.eventoInscricao.create.mockImplementation(async ({ data }: any) => data)
    expect((await json(await post(ok))).slug).toMatch(/^retiro-de-jovens-\d+$/)
  })
  test.each([
    [{ dataEncerramento: '2026-01-01' }, 'Título'],
    [{ titulo: 'a' }, 'encerramento é obrigatória'],
    [{ titulo: 'a', dataEncerramento: 'x' }, 'inválida'],
    [{ ...ok, fotoUrl: 'http://x.com/a.png' }, 'foto'],
  ])('rejeita %#', async (body, msg) => {
    loginAs('ADMIN')
    const res = await post(body)
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })
})

describe('/api/eventos-inscricao/[id]', () => {
  const get = (id: string) => GET_ID(req('/e'), params({ id }))
  const put = (body: unknown, id = ID) => PUT(req('/e', { method: 'PUT', body }), params({ id }))

  test('GET busca por id ou slug e esconde eventos inativos de visitantes', async () => {
    prisma.eventoInscricao.findFirst.mockResolvedValueOnce(null)
    expect((await get('nao-existe')).status).toBe(404)
    expect(prisma.eventoInscricao.findFirst.mock.calls[0][0].where).toEqual({ slug: 'nao-existe' })
    prisma.eventoInscricao.findFirst.mockResolvedValue({ id: ID, ativo: false })
    expect((await get(ID)).status).toBe(404)
    expect(prisma.eventoInscricao.findFirst.mock.calls[1][0].where).toEqual({ id: ID })
    loginAs('EDITOR', { inscricoes: true })
    expect((await get(ID)).status).toBe(200)
    prisma.eventoInscricao.findFirst.mockResolvedValue({ id: ID, ativo: true })
    loginAs(null)
    expect((await get(ID)).status).toBe(200)
  })

  test('PUT exige permissão e id válido', async () => {
    expect((await put({})).status).toBe(401)
    loginAs('ADMIN')
    expect((await put({}, 'x')).status).toBe(400)
  })
  test('PUT atualiza só os campos enviados', async () => {
    loginAs('ADMIN')
    prisma.eventoInscricao.update.mockResolvedValue({})
    await put({ titulo: ' T ', descricao: '<p>a</p>', fotoUrl: '', datas: ['a', 'b'], dataEncerramento: '2026-05-01', sexoObrig: true, idadeObrig: false, ativo: false, vagas: 0 })
    const d = prisma.eventoInscricao.update.mock.calls[0][0].data
    expect(d).toMatchObject({ titulo: 'T', fotoUrl: null, datas: '["a","b"]', sexoObrig: true, idadeObrig: false, ativo: false, vagas: null })
    await put({ vagas: 10 })
    expect(prisma.eventoInscricao.update.mock.calls[1][0].data).toEqual({ vagas: 10 })
  })
  test('PUT rejeita foto e data inválidas e devolve 404', async () => {
    loginAs('ADMIN')
    expect((await put({ fotoUrl: 'http://x' })).status).toBe(400)
    expect((await put({ dataEncerramento: 'x' })).status).toBe(400)
    prisma.eventoInscricao.update.mockRejectedValue(new Error('x'))
    expect((await put({ titulo: 'a' })).status).toBe(404)
  })
  test('DELETE', async () => {
    const del = (id = ID) => DELETE(req('/e', { method: 'DELETE' }), params({ id }))
    expect((await del()).status).toBe(401)
    loginAs('ADMIN')
    expect((await del('x')).status).toBe(400)
    prisma.eventoInscricao.delete.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({})
    expect((await del()).status).toBe(404)
    expect((await del()).status).toBe(200)
  })
})

describe('inscrições de um evento', () => {
  test('GET lista exige permissão e id válido', async () => {
    expect((await LISTA(req('/i'), params({ id: ID }))).status).toBe(401)
    loginAs('EDITOR', { inscricoes: true })
    expect((await LISTA(req('/i'), params({ id: 'x' }))).status).toBe(400)
    prisma.inscricao.findMany.mockResolvedValue([{ id: 1 }])
    expect(await json(await LISTA(req('/i'), params({ id: ID })))).toEqual([{ id: 1 }])
  })

  test('POST público inscreve e limita 5 por IP', async () => {
    prisma.eventoInscricao.findUnique.mockResolvedValue({ id: ID, ativo: true, dataEncerramento: new Date(Date.now() + 1e9), vagas: null })
    prisma.inscricao.count.mockResolvedValue(0)
    prisma.participante.findMany.mockResolvedValue([])
    prisma.participante.create.mockResolvedValue({ id: 'p' })
    prisma.inscricao.create.mockResolvedValue({ id: 'i', participante: { nome: 'Maria Silva' } })
    const ip = { 'x-forwarded-for': '10.1.1.1' }
    const go = () => INSCREVER(req('/i', { body: { nome: 'Maria Silva' }, headers: ip }), params({ id: ID }))
    for (let i = 0; i < 5; i++) expect((await go()).status).toBe(200)
    const bloqueado = await go()
    expect(bloqueado.status).toBe(429)
  })

  test('POST valida id, corpo e regras do evento', async () => {
    const h = (n: number) => ({ 'x-forwarded-for': `10.2.2.${n}` })
    expect((await INSCREVER(req('/i', { body: {}, headers: h(1) }), params({ id: 'x' }))).status).toBe(400)
    expect((await INSCREVER(req('/i', { raw: '{x', method: 'POST', headers: { ...h(2), 'content-type': 'application/json' } }), params({ id: ID }))).status).toBe(400)
    prisma.eventoInscricao.findUnique.mockResolvedValue(null)
    const res = await INSCREVER(req('/i', { body: { nome: 'Maria Silva' }, headers: h(3) }), params({ id: ID }))
    expect(res.status).toBe(404)
  })

  test('DELETE de uma inscrição', async () => {
    const del = (iid = ID) => DEL_INSCRICAO(req('/i', { method: 'DELETE' }), params({ id: ID, iid }))
    expect((await del()).status).toBe(401)
    loginAs('EDITOR', { inscricoes: true })
    expect((await del('x')).status).toBe(400)
    prisma.inscricao.deleteMany.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({ count: 0 }).mockResolvedValueOnce({ count: 1 })
    expect((await del()).status).toBe(404)
    expect((await del()).status).toBe(404)
    expect((await del()).status).toBe(200)
    // Só apaga se a inscrição for do evento da URL
    expect(prisma.inscricao.deleteMany).toHaveBeenLastCalledWith({ where: { id: ID, eventoId: ID } })
  })
})
