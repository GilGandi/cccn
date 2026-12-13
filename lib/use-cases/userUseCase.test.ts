import { describe, test, expect, vi, beforeEach } from 'vitest'

const db = vi.hoisted(() => ({
  prisma: { user: { findUnique: vi.fn() }, perfil: { findUnique: vi.fn() } },
  userRepository: { usernameExists: vi.fn(), create: vi.fn() },
}))
vi.mock('@/lib/prisma', () => ({ prisma: db.prisma }))
vi.mock('@/lib/repositories/userRepository', () => ({ userRepository: db.userRepository }))
vi.mock('bcryptjs', () => ({ default: { hash: vi.fn(async (s: string) => `hash(${s})`) } }))

import { criarUsuario } from './userUseCase'

const SENHA = 'Culto2026Domingo'
const base = { name: ' João Souza ', username: 'Joao.Souza', password: SENHA, role: 'EDITOR', actorRole: 'ADMIN' }

beforeEach(() => {
  vi.clearAllMocks()
  db.prisma.user.findUnique.mockResolvedValue(null)
  db.prisma.perfil.findUnique.mockResolvedValue({ id: 'perfil' })
  db.userRepository.usernameExists.mockResolvedValue(false)
  db.userRepository.create.mockImplementation(async (d: object) => ({ id: 'u1', ...d }))
})

describe('validação', () => {
  test('tipos inválidos', async () => {
    expect(await criarUsuario({ ...base, password: 123 as unknown as string })).toMatchObject({ ok: false, error: 'Dados inválidos.' })
  })
  test('username inválido', async () => {
    expect(await criarUsuario({ ...base, username: 'a b' })).toMatchObject({ ok: false, status: 400 })
  })
  test('nome vazio', async () => {
    expect(await criarUsuario({ ...base, name: '  ' })).toMatchObject({ ok: false, error: 'Nome é obrigatório.' })
  })
  test('e-mail inválido', async () => {
    expect(await criarUsuario({ ...base, email: 'nao-e-email' })).toMatchObject({ ok: false, error: 'E-mail inválido.' })
  })
  test('senha fraca ou contendo o username', async () => {
    expect(await criarUsuario({ ...base, password: 'curta1' })).toMatchObject({ ok: false, status: 400 })
    expect(await criarUsuario({ ...base, password: 'joao.souza2026' })).toMatchObject({ ok: false, error: 'A senha não pode conter o nome de usuário.' })
  })
  test('e-mail e username já usados', async () => {
    db.prisma.user.findUnique.mockResolvedValueOnce({ id: 'outro' })
    expect(await criarUsuario({ ...base, email: 'a@b.com' })).toMatchObject({ ok: false, error: 'E-mail já está em uso.' })
    db.userRepository.usernameExists.mockResolvedValueOnce(true)
    expect(await criarUsuario(base)).toMatchObject({ ok: false, error: 'Username já está em uso.' })
  })
})

describe('papéis e perfis', () => {
  test('admin não cria admin: o papel cai para EDITOR', async () => {
    const r = await criarUsuario({ ...base, role: 'ADMIN' })
    expect(r).toMatchObject({ ok: true, user: { role: 'EDITOR' } })
  })
  test('ninguém cria SUPERADMIN pelo formulário', async () => {
    const r = await criarUsuario({ ...base, role: 'SUPERADMIN', actorRole: 'SUPERADMIN' })
    expect(r).toMatchObject({ ok: true, user: { role: 'EDITOR' } })
  })
  test('super admin cria admin', async () => {
    const r = await criarUsuario({ ...base, role: 'ADMIN', actorRole: 'SUPERADMIN' })
    expect(r).toMatchObject({ ok: true, user: { role: 'ADMIN', perfilId: null } })
  })
  test('perfil inexistente ou incompatível com o papel', async () => {
    db.prisma.perfil.findUnique.mockResolvedValueOnce(null)
    expect(await criarUsuario({ ...base, perfilId: 'nao-existe' })).toMatchObject({ ok: false, error: 'O perfil selecionado não existe.' })
    expect(await criarUsuario({ ...base, perfilId: 'perfil_admin' })).toMatchObject({ ok: false, error: 'O papel e o perfil selecionados não correspondem.' })
  })
})

test('grava usuário normalizado e com senha em hash', async () => {
  const r = await criarUsuario({ ...base, email: ' Joao@Igreja.com ' })
  expect(db.userRepository.create).toHaveBeenCalledWith({
    name: 'João Souza', username: 'joao.souza', passwordHash: `hash(${SENHA})`, role: 'EDITOR', perfilId: 'perfil_editor', email: 'joao@igreja.com',
  })
  expect(r.ok).toBe(true)
})
