import { describe, test, expect, vi, beforeEach } from 'vitest'

const db = vi.hoisted(() => ({
  prisma: { eventoInscricao: { findUnique: vi.fn() } },
  participanteRepository: { findByNomeApenas: vi.fn(), create: vi.fn() },
  inscricaoRepository: { countByEvento: vi.fn(), findDuplicate: vi.fn(), create: vi.fn() },
}))
vi.mock('@/lib/prisma', () => ({ prisma: db.prisma }))
vi.mock('@/lib/repositories/participanteRepository', () => ({ participanteRepository: db.participanteRepository }))
vi.mock('@/lib/repositories/inscricaoRepository', () => ({ inscricaoRepository: db.inscricaoRepository }))

import { executarInscricao } from './inscricaoUseCase'

const futuro = new Date(Date.now() + 86_400_000)
const evento = (extra: Record<string, unknown> = {}) => ({
  id: 'ev1', ativo: true, dataEncerramento: futuro, vagas: null,
  sexoObrig: false, idadeObrig: false, enderecoObrig: false, ...extra,
})

beforeEach(() => {
  vi.resetAllMocks()
  db.prisma.eventoInscricao.findUnique.mockResolvedValue(evento())
  db.inscricaoRepository.countByEvento.mockResolvedValue(0)
  db.participanteRepository.findByNomeApenas.mockResolvedValue(null)
  db.participanteRepository.create.mockResolvedValue({ id: 'p-novo' })
  db.inscricaoRepository.create.mockImplementation(async (pid: string) => ({ id: 'insc1', participante: { id: pid, nome: 'Maria Silva' } }))
})

describe('bloqueios do evento', () => {
  test('evento inexistente → 404', async () => {
    db.prisma.eventoInscricao.findUnique.mockResolvedValue(null)
    expect(await executarInscricao('x', { nome: 'Maria Silva' })).toMatchObject({ ok: false, status: 404 })
  })
  test('evento inativo', async () => {
    db.prisma.eventoInscricao.findUnique.mockResolvedValue(evento({ ativo: false }))
    expect(await executarInscricao('ev1', { nome: 'Maria Silva' })).toMatchObject({ ok: false, error: 'Evento encerrado.' })
  })
  test('prazo encerrado', async () => {
    db.prisma.eventoInscricao.findUnique.mockResolvedValue(evento({ dataEncerramento: new Date(Date.now() - 1000) }))
    expect(await executarInscricao('ev1', { nome: 'Maria Silva' })).toMatchObject({ ok: false, error: 'Período de inscrição encerrado.' })
  })
  test('vagas esgotadas', async () => {
    db.prisma.eventoInscricao.findUnique.mockResolvedValue(evento({ vagas: 5 }))
    db.inscricaoRepository.countByEvento.mockResolvedValue(5)
    expect(await executarInscricao('ev1', { nome: 'Maria Silva' })).toMatchObject({ ok: false, error: 'Vagas esgotadas.' })
    expect(db.inscricaoRepository.create).not.toHaveBeenCalled()
  })
})

describe('validação dos dados', () => {
  test('nome precisa de sobrenome', async () => {
    expect(await executarInscricao('ev1', { nome: 'Maria' })).toMatchObject({ ok: false, status: 400 })
  })
  test('nome que não é string é tratado como vazio', async () => {
    expect(await executarInscricao('ev1', { nome: { $ne: '' } })).toMatchObject({ ok: false, error: 'Nome é obrigatório.' })
  })
  test.each([
    [{ sexoObrig: true }, {}, 'Sexo é obrigatório para este evento.'],
    [{ idadeObrig: true }, { idade: '' }, 'Idade é obrigatória para este evento.'],
    [{ enderecoObrig: true }, { logradouro: 'Rua A', bairro: '  ', cidade: 'X' }, 'Endereço é obrigatório para este evento.'],
    [{}, { sexo: 'X' }, 'Sexo deve ser M ou F.'],
    [{}, { idade: 200 }, 'Idade inválida.'],
  ])('campos obrigatórios/opcionais: %o + %o', async (ev, input, erro) => {
    db.prisma.eventoInscricao.findUnique.mockResolvedValue(evento(ev))
    expect(await executarInscricao('ev1', { nome: 'Maria Silva', ...input })).toMatchObject({ ok: false, status: 400, error: erro })
    expect(db.inscricaoRepository.create).not.toHaveBeenCalled()
  })
})

describe('inscrição', () => {
  test('cria participante novo com dados limpos e não devolve dados pessoais', async () => {
    const r = await executarInscricao('ev1', {
      nome: '  Maria Silva ', sexo: 'F', idade: '30', logradouro: ' Rua A ', numero: '10', bairro: 'Centro', cidade: 'Campos Novos', estado: 'SC',
    })
    expect(db.participanteRepository.findByNomeApenas).toHaveBeenCalledWith('maria silva')
    expect(db.participanteRepository.create).toHaveBeenCalledWith({
      nome: 'Maria Silva', sexo: 'F', idade: 30, logradouro: 'Rua A', numero: '10', bairro: 'Centro', cidade: 'Campos Novos', estado: 'SC',
    })
    expect(db.inscricaoRepository.create).toHaveBeenCalledWith('p-novo', 'ev1', null)
    expect(r).toEqual({ ok: true, inscricao: { participante: { nome: 'Maria Silva' } } })
  })

  test('participante existente é reaproveitado sem alterar seus dados', async () => {
    db.participanteRepository.findByNomeApenas.mockResolvedValue({ id: 'p-antigo' })
    db.inscricaoRepository.findDuplicate.mockResolvedValue(null)
    const r = await executarInscricao('ev1', { nome: 'MARIA SILVA', sexo: 'M', idade: 99 })
    expect(db.participanteRepository.create).not.toHaveBeenCalled()
    expect(db.inscricaoRepository.create).toHaveBeenCalledWith('p-antigo', 'ev1', null)
    expect(r.ok).toBe(true)
  })

  test('inscrição duplicada responde como sucesso sem revelar a existente', async () => {
    db.participanteRepository.findByNomeApenas.mockResolvedValue({ id: 'p-antigo' })
    db.inscricaoRepository.findDuplicate.mockResolvedValue({ id: 'segredo' })
    const r = await executarInscricao('ev1', { nome: 'Maria Silva' })
    // Mesma resposta de uma inscrição nova: não dá para saber se a pessoa já estava inscrita
    expect(r).toEqual({ ok: true, inscricao: { participante: { nome: 'Maria Silva' } } })
    expect(JSON.stringify(r)).not.toContain('segredo')
    expect(db.inscricaoRepository.create).not.toHaveBeenCalled()
  })
})
