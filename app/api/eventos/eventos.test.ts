import { describe, test, expect, vi, afterEach } from 'vitest'
import { prisma, loginAs, req, params, json, ID, ID2 } from '@/test/mocks'
import { GET, POST } from './route'
import { PUT, DELETE } from './[id]/route'
import { DELETE as MANUTENCAO } from './manutencao/route'
import { POST as COPIAR } from './copiar-mes/route'

afterEach(() => vi.useRealTimers())

const base = { titulo: 'Culto', data: '2026-03-01', horario: '19:00' }

describe('GET /api/eventos', () => {
  test('por padrão filtra de hoje a 6 meses; com ?todos=true traz tudo', async () => {
    prisma.evento.findMany.mockResolvedValue([])
    await GET(req('/e'))
    expect(prisma.evento.findMany.mock.calls[0][0].where.data).toHaveProperty('gte')
    await GET(req('/e?todos=true'))
    expect(prisma.evento.findMany.mock.calls[1][0].where).toEqual({})
  })
})

describe('POST /api/eventos', () => {
  const post = (body: unknown) => POST(req('/e', { body }))

  test('exige permissão agenda', async () => {
    expect((await post(base)).status).toBe(401)
    loginAs('EDITOR', {})
    expect((await post(base)).status).toBe(403)
  })

  test('cria um evento avulso', async () => {
    loginAs('EDITOR', { agenda: true })
    prisma.evento.create.mockImplementation((a: any) => a.data)
    const res = await post({ ...base, descricao: '<p>x</p>', categoriaId: ID })
    expect(await json(res)).toEqual({ criados: 1 })
    expect(prisma.evento.create.mock.calls[0][0].data).toMatchObject({ titulo: 'Culto', horario: '19:00', categoriaId: ID, recorrencia: 'NENHUMA', dataFim: null })
  })

  test('recorrência semanal gera várias ocorrências', async () => {
    loginAs('ADMIN')
    prisma.evento.create.mockImplementation((a: any) => a.data)
    const res = await post({ ...base, recorrencia: 'SEMANAL', recorrenciaFim: '2026-03-29' })
    expect(await json(res)).toEqual({ criados: 5 })
  })

  test('recorrência desconhecida vira NENHUMA', async () => {
    loginAs('ADMIN')
    prisma.evento.create.mockImplementation((a: any) => a.data)
    expect(await json(await post({ ...base, recorrencia: 'DIARIA' }))).toEqual({ criados: 1 })
  })

  test('evento de vários dias', async () => {
    loginAs('ADMIN')
    prisma.evento.create.mockImplementation((a: any) => a.data)
    await post({ ...base, dataFim: '2026-03-03', horarioFim: '12:00' })
    const d = prisma.evento.create.mock.calls[0][0].data
    expect(d.dataFim.toISOString().slice(0, 10)).toBe('2026-03-03')
    expect(d.horarioFim).toBe('12:00')
  })

  test.each([
    [{ ...base, titulo: '' }, 'Título'],
    [{ ...base, horario: '7pm' }, 'Horário'],
    [{ ...base, data: 'x' }, 'Data inválida'],
    [{ ...base, data: undefined }, 'Data inválida'],
    [{ ...base, dataFim: '2026-02-01' }, ''],
    [{ ...base, categoriaId: 'x' }, 'Categoria'],
    [{ ...base, recorrencia: 'SEMANAL', recorrenciaFim: 'x' }, 'recorrência'],
  ])('rejeita %#', async (body, msg) => {
    loginAs('ADMIN')
    const res = await post(body)
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })
})

describe('PUT/DELETE /api/eventos/[id]', () => {
  const put = (body: unknown, id = ID) => PUT(req('/e', { method: 'PUT', body }), params({ id }))
  const del = (id = ID) => DELETE(req('/e', { method: 'DELETE' }), params({ id }))

  test('sem login e id inválido', async () => {
    expect((await put(base)).status).toBe(401)
    expect((await del()).status).toBe(401)
    loginAs('ADMIN')
    expect((await put(base, 'x')).status).toBe(400)
    expect((await del('x')).status).toBe(400)
  })

  test('atualiza sem mexer no fim quando não enviado', async () => {
    loginAs('ADMIN')
    prisma.evento.update.mockResolvedValue({ id: ID })
    expect((await put(base)).status).toBe(200)
    expect(prisma.evento.update.mock.calls[0][0].data).not.toHaveProperty('dataFim')
  })

  test('atualiza o fim quando enviado e limpa quando nulo', async () => {
    loginAs('ADMIN')
    prisma.evento.update.mockResolvedValue({ id: ID })
    await put({ ...base, dataFim: '2026-03-02', horarioFim: '10:00' })
    expect(prisma.evento.update.mock.calls[0][0].data.dataFim.toISOString().slice(0, 10)).toBe('2026-03-02')
    await put({ ...base, dataFim: null })
    expect(prisma.evento.update.mock.calls[1][0].data.dataFim).toBeNull()
  })

  test.each([
    [{ ...base, titulo: ' ' }, 'Título'],
    [{ ...base, horario: '' }, 'Horário'],
    [{ ...base, data: 'x' }, 'Data'],
    [{ ...base, categoriaId: 'x' }, 'Categoria'],
    [{ ...base, dataFim: '2020-01-01' }, ''],
  ])('rejeita %#', async (body, msg) => {
    loginAs('ADMIN')
    const res = await put(body)
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })

  test('404 e exclusão', async () => {
    loginAs('ADMIN')
    prisma.evento.update.mockRejectedValue(new Error('x'))
    prisma.evento.delete.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({})
    expect((await put(base)).status).toBe(404)
    expect((await del()).status).toBe(404)
    expect(await json(await del())).toEqual({ ok: true })
  })
})

describe('DELETE /api/eventos/manutencao', () => {
  test('só admin; apaga eventos com mais de 1 mês', async () => {
    expect((await MANUTENCAO(req('/m', { method: 'DELETE' }))).status).toBe(401)
    loginAs('EDITOR', { agenda: true })
    expect((await MANUTENCAO(req('/m', { method: 'DELETE' }))).status).toBe(403)
    loginAs('ADMIN')
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-06-15T12:00:00Z'))
    prisma.evento.deleteMany.mockResolvedValue({ count: 7 })
    expect(await json(await MANUTENCAO(req('/m', { method: 'DELETE' })))).toEqual({ removidos: 7 })
    expect(prisma.evento.deleteMany.mock.calls[0][0].where.data.lt.toISOString()).toBe('2026-05-15T00:00:00.000Z')
  })
})

describe('POST /api/eventos/copiar-mes', () => {
  const post = (body: unknown) => COPIAR(req('/c', { body }))
  const origem = { id: ID, titulo: 'Culto', descricao: '<p>x</p>', data: new Date('2026-03-01T00:00:00Z'), dataFim: new Date('2026-03-03T00:00:00Z'), horario: '19:00', horarioFim: '21:00', categoriaId: null, destaque: true }

  test('exige permissão agenda', async () => {
    expect((await post({})).status).toBe(401)
    loginAs('EDITOR', {})
    expect((await post({})).status).toBe(403)
  })

  test.each([
    [{}, 'Nada selecionado'],
    [{ itens: [] }, 'Nada selecionado'],
    [{ itens: [{ eventoId: 'x', datas: [] }] }, 'Item inválido'],
    [{ itens: [{ eventoId: ID, datas: 'x' }] }, 'Item inválido'],
    [{ itens: [{ eventoId: ID, datas: ['31/03/2026'] }] }, 'Data inválida'],
    [{ itens: [{ eventoId: ID, datas: ['2026-02-30'] }] }, 'Data inválida'],
    [{ itens: [{ eventoId: ID, datas: ['1999-01-01'] }] }, 'Data inválida'],
    [{ itens: [{ eventoId: ID, datas: [5] }] }, 'Data inválida'],
    [{ itens: [{ eventoId: ID, datas: [] }] }, 'entre 1 e'],
    [{ itens: Array.from({ length: 101 }, () => ({ eventoId: ID, datas: ['2026-04-01'] })) }, 'Itens demais'],
  ])('valida a entrada %#', async (body, msg) => {
    loginAs('ADMIN')
    const res = await post(body)
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })

  test('limita a 300 datas', async () => {
    loginAs('ADMIN')
    const datas = Array.from({ length: 301 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10))
    expect((await json(await post({ itens: [{ eventoId: ID, datas }] }))).error).toContain('300')
  })

  test('copia mantendo a duração e ignora duplicados', async () => {
    loginAs('ADMIN')
    prisma.evento.findMany
      .mockResolvedValueOnce([origem])
      .mockResolvedValueOnce([{ titulo: 'Culto', data: new Date('2026-04-05T00:00:00Z'), horario: '19:00' }])
    prisma.evento.createMany.mockResolvedValue({ count: 1 })
    const res = await post({ itens: [{ eventoId: ID, datas: ['2026-04-05', '2026-04-12', '2026-04-12'] }, { eventoId: ID2, datas: ['2026-04-12'] }] })
    expect(await json(res)).toEqual({ criados: 1, ignorados: 1 })
    const [c] = prisma.evento.createMany.mock.calls[0][0].data
    expect(c).toMatchObject({ titulo: 'Culto', horario: '19:00', horarioFim: '21:00', recorrencia: 'NENHUMA', destaque: true })
    expect(c.data.toISOString().slice(0, 10)).toBe('2026-04-12')
    expect(c.dataFim.toISOString().slice(0, 10)).toBe('2026-04-14')
  })

  test('evento sem fim copia sem data final; nada a criar não grava', async () => {
    loginAs('ADMIN')
    prisma.evento.findMany.mockResolvedValueOnce([{ ...origem, dataFim: null }]).mockResolvedValueOnce([])
    await post({ itens: [{ eventoId: ID, datas: ['2026-05-01'] }] })
    expect(prisma.evento.createMany.mock.calls[0][0].data[0].dataFim).toBeNull()
    prisma.evento.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([])
    expect(await json(await post({ itens: [{ eventoId: ID, datas: ['2026-05-01'] }] }))).toEqual({ criados: 0, ignorados: 0 })
    expect(prisma.evento.createMany).toHaveBeenCalledTimes(1)
  })
})
