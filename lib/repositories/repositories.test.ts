import { describe, test, expect } from 'vitest'
import { prisma } from '@/test/mocks'
import { inscricaoRepository } from './inscricaoRepository'
import { participanteRepository } from './participanteRepository'
import { userRepository } from './userRepository'

describe('inscricaoRepository', () => {
  test('consultas', async () => {
    await inscricaoRepository.findByEvento('e1')
    expect(prisma.inscricao.findMany.mock.calls[0][0]).toMatchObject({ where: { eventoId: 'e1' }, orderBy: { createdAt: 'asc' }, take: 1000 })
    await inscricaoRepository.findDuplicate('p1', 'e1')
    expect(prisma.inscricao.findUnique).toHaveBeenCalledWith({ where: { participanteId_eventoId: { participanteId: 'p1', eventoId: 'e1' } } })
    await inscricaoRepository.countByEvento('e1')
    expect(prisma.inscricao.count).toHaveBeenCalledWith({ where: { eventoId: 'e1' } })
  })
  test('create inclui anexo só quando informado; delete', async () => {
    await inscricaoRepository.create('p1', 'e1')
    expect(prisma.inscricao.create.mock.calls[0][0].data).toEqual({ participanteId: 'p1', eventoId: 'e1' })
    await inscricaoRepository.create('p1', 'e1', 'https://x.com/a.pdf')
    expect(prisma.inscricao.create.mock.calls[1][0].data).toEqual({ participanteId: 'p1', eventoId: 'e1', anexoUrl: 'https://x.com/a.pdf' })
    await inscricaoRepository.delete('i1')
    expect(prisma.inscricao.delete).toHaveBeenCalledWith({ where: { id: 'i1' } })
  })
})

describe('participanteRepository', () => {
  test('busca ignora maiúsculas e limita resultados', async () => {
    await participanteRepository.search('ana')
    expect(prisma.participante.findMany.mock.calls[0][0]).toMatchObject({ where: { nome: { contains: 'ana', mode: 'insensitive' } }, take: 50 })
    await participanteRepository.search('ana', 5)
    expect(prisma.participante.findMany.mock.calls[1][0].take).toBe(5)
    await participanteRepository.searchPublic('ana')
    expect(prisma.participante.findMany.mock.calls[2][0]).toMatchObject({ select: { id: true, nome: true }, take: 8 })
  })
  test('findByNomeApenas compara nomes normalizados (sem acento e caixa)', async () => {
    prisma.participante.findMany.mockResolvedValue([{ id: '1', nome: 'João  da Silva' }, { id: '2', nome: 'Maria' }])
    expect(await participanteRepository.findByNomeApenas('joao da silva')).toEqual({ id: '1', nome: 'João  da Silva' })
    expect(await participanteRepository.findByNomeApenas('ninguem')).toBeNull()
  })
  test('findByNomeApenas percorre todos os participantes em lotes ordenados', async () => {
    const lote1 = Array.from({ length: 1000 }, (_, i) => ({ id: `a${String(i).padStart(4, '0')}`, nome: `Pessoa ${i}` }))
    prisma.participante.findMany.mockReset()
    prisma.participante.findMany.mockResolvedValueOnce(lote1).mockResolvedValueOnce([{ id: 'b1', nome: 'Zé Ninguém' }])
    expect(await participanteRepository.findByNomeApenas('ze ninguem')).toEqual({ id: 'b1', nome: 'Zé Ninguém' })
    expect(prisma.participante.findMany.mock.calls[0][0]).toMatchObject({ orderBy: { id: 'asc' }, take: 1000 })
    expect(prisma.participante.findMany.mock.calls[1][0]).toMatchObject({ cursor: { id: 'a0999' }, skip: 1 })
  })
  test('findById, create, update, delete', async () => {
    await participanteRepository.findById('p1')
    expect(prisma.participante.findUnique.mock.calls[0][0].where).toEqual({ id: 'p1' })
    await participanteRepository.create({ nome: 'A B' })
    expect(prisma.participante.create).toHaveBeenCalledWith({ data: { nome: 'A B' } })
    await participanteRepository.update('p1', { idade: 3 })
    expect(prisma.participante.update).toHaveBeenCalledWith({ where: { id: 'p1' }, data: { idade: 3 } })
    await participanteRepository.delete('p1')
    expect(prisma.participante.delete).toHaveBeenCalledWith({ where: { id: 'p1' } })
  })
})

describe('userRepository', () => {
  test('usernames são sempre minúsculos', async () => {
    await userRepository.findByUsername('ANA')
    expect(prisma.user.findUnique.mock.calls[0][0].where).toEqual({ username: 'ana' })
    await userRepository.usernameExists('ANA')
    expect(prisma.user.findFirst.mock.calls[0][0].where).toEqual({ username: 'ana' })
    await userRepository.usernameExists('ANA', 'u1')
    expect(prisma.user.findFirst.mock.calls[1][0].where).toEqual({ username: 'ana', NOT: { id: 'u1' } })
  })
  test('listagens nunca selecionam o hash da senha', async () => {
    await userRepository.findById('u1')
    await userRepository.findAll()
    for (const call of [prisma.user.findUnique.mock.calls[0], prisma.user.findMany.mock.calls[0]])
      expect(call[0].select).not.toHaveProperty('password')
    expect(prisma.user.findMany.mock.calls[0][0]).toMatchObject({ orderBy: { createdAt: 'asc' }, take: 500 })
  })
  test('create grava o hash e devolve sem a senha; update; delete', async () => {
    await userRepository.create({ name: 'A', username: 'ANA', passwordHash: 'h', role: 'EDITOR' })
    const c = prisma.user.create.mock.calls[0][0]
    expect(c.data).toEqual({ name: 'A', username: 'ana', password: 'h', email: null, role: 'EDITOR', perfilId: null })
    expect(c.select).not.toHaveProperty('password')
    await userRepository.update('u1', { name: 'B' })
    expect(prisma.user.update.mock.calls[0][0].select).not.toHaveProperty('password')
    await userRepository.delete('u1')
    expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 'u1' } })
  })
})
