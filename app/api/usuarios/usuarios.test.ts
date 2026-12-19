import { describe, test, expect, vi, beforeEach } from 'vitest'
import { prisma, loginAs, req, params, json, ID, ID2 } from '@/test/mocks'

const bcrypt = vi.hoisted(() => ({ hash: vi.fn(async (s: string) => `hash(${s})`), compare: vi.fn() }))
vi.mock('bcryptjs', () => ({ default: bcrypt }))
const mail = vi.hoisted(() => ({ enviarEmail: vi.fn(async () => true) }))
vi.mock('@/lib/mail', () => mail)

import { GET, POST } from './route'
import { PUT, DELETE } from './[id]/route'

const SENHA = 'Culto2026Domingo'
beforeEach(() => { bcrypt.hash.mockImplementation(async (s: string) => `hash(${s})`) })

describe('/api/usuarios', () => {
  test('só administradores listam e criam', async () => {
    expect((await GET(req('/u'))).status).toBe(401)
    loginAs('EDITOR', { usuarios: true })
    expect((await GET(req('/u'))).status).toBe(403)
    expect((await POST(req('/u', { body: {} }))).status).toBe(403)
  })

  test('GET lista; erro do banco vira 500', async () => {
    loginAs('ADMIN')
    prisma.user.findMany.mockResolvedValueOnce([{ id: 1 }])
    expect(await json(await GET(req('/u')))).toEqual([{ id: 1 }])
    vi.spyOn(console, 'error').mockImplementation(() => {})
    prisma.user.findMany.mockRejectedValueOnce(new Error('db'))
    expect((await GET(req('/u'))).status).toBe(500)
  })

  test('POST cria usuário', async () => {
    loginAs('ADMIN')
    prisma.user.findUnique.mockResolvedValue(null)
    prisma.user.findFirst.mockResolvedValue(null)
    prisma.user.create.mockImplementation(async ({ data }: any) => ({ id: 'n', ...data }))
    const res = await POST(req('/u', { body: { name: 'João', username: 'joao', password: SENHA, role: 'EDITOR' } }))
    expect(res.status).toBe(200)
    expect(await json(res)).toMatchObject({ username: 'joao', role: 'EDITOR' })
  })

  test('POST devolve o erro de regra do caso de uso', async () => {
    loginAs('ADMIN')
    const res = await POST(req('/u', { body: { name: 'João', username: 'a', password: SENHA } }))
    expect(res.status).toBe(400)
  })

  test('POST traduz erros conhecidos do banco', async () => {
    loginAs('ADMIN')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    prisma.user.findUnique.mockResolvedValue(null)
    prisma.user.findFirst.mockResolvedValue(null)
    const body = { name: 'João', username: 'joao', password: SENHA }
    prisma.user.create.mockRejectedValueOnce({ code: 'P2002' })
    expect((await POST(req('/u', { body }))).status).toBe(400)
    prisma.user.create.mockRejectedValueOnce(new Error('invalid input value for enum "Role"'))
    expect((await json(await POST(req('/u', { body })))).error).toContain('Role inválido')
    prisma.user.create.mockRejectedValueOnce(new Error('???'))
    expect((await POST(req('/u', { body }))).status).toBe(500)
  })
})

describe('PUT /api/usuarios/[id]', () => {
  const alvo = { id: ID, role: 'EDITOR', perfilId: 'perfil_editor', username: 'joao', email: 'j@x.com', password: 'hash' }
  const put = (body: unknown, id = ID) => PUT(req('/u', { method: 'PUT', body }), params({ id }))
  const base = { name: 'João Souza', username: 'joao' }

  beforeEach(() => {
    prisma.user.findUnique.mockResolvedValue(alvo)
    prisma.user.findFirst.mockResolvedValue(null)
    prisma.user.update.mockImplementation(async ({ data }: any) => ({ ...alvo, ...data, id: ID }))
  })

  test('exige login, id válido e usuário existente', async () => {
    expect((await put(base)).status).toBe(401)
    loginAs('ADMIN')
    expect((await put(base, 'x')).status).toBe(400)
    prisma.user.findUnique.mockResolvedValueOnce(null)
    expect((await put(base)).status).toBe(404)
  })

  test('editor só edita a si mesmo', async () => {
    loginAs('EDITOR', {}, ID2)
    expect((await put(base)).status).toBe(403)
    loginAs('EDITOR', {}, ID)
    expect((await put(base)).status).toBe(200)
  })

  test('admin não edita outro admin nem super admin', async () => {
    loginAs('ADMIN')
    prisma.user.findUnique.mockResolvedValue({ ...alvo, role: 'ADMIN' })
    expect((await put(base)).status).toBe(403)
    prisma.user.findUnique.mockResolvedValue({ ...alvo, role: 'SUPERADMIN' })
    expect((await put(base)).status).toBe(403)
  })

  test.each([
    [{ name: ' ', username: 'joao' }, 'Nome'],
    [{ name: 'a', username: 'x' }, 'Username'],
    [{ ...base, email: 'ruim' }, 'E-mail'],
    [{ ...base, password: 'curta' }, 'mínimo'],
  ])('valida %#', async (body, msg) => {
    loginAs('ADMIN')
    const res = await put(body)
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })

  test('e-mail e username em uso', async () => {
    loginAs('ADMIN')
    prisma.user.findFirst.mockResolvedValueOnce({ id: 'outro' })
    expect((await json(await put({ ...base, email: 'novo@x.com' }))).error).toContain('E-mail')
    prisma.user.findFirst.mockResolvedValueOnce({ id: 'outro' })
    expect((await json(await put(base))).error).toContain('Username')
  })

  test('trocar a própria senha exige a senha atual correta', async () => {
    loginAs('EDITOR', {}, ID)
    expect((await json(await put({ ...base, password: SENHA }))).error).toContain('senha atual')
    bcrypt.compare.mockResolvedValueOnce(false)
    expect((await json(await put({ ...base, password: SENHA, senhaAtual: 'errada' }))).error).toContain('incorreta')
    bcrypt.compare.mockResolvedValueOnce(true)
    const res = await put({ ...base, password: SENHA, senhaAtual: 'certa' })
    expect(res.status).toBe(200)
    const data = prisma.user.update.mock.calls[0][0].data
    expect(data.password).toBe(`hash(${SENHA})`)
    expect(data.passwordChangedAt).toBeInstanceOf(Date)
  })

  test('trocar o próprio e-mail também exige a senha atual (evita tomar a conta via "esqueci a senha")', async () => {
    loginAs('EDITOR', {}, ID)
    expect((await json(await put({ ...base, email: 'novo@x.com' }))).error).toContain('senha atual')
    expect((await json(await put({ ...base, email: '' }))).error).toContain('senha atual')
    bcrypt.compare.mockResolvedValueOnce(false)
    expect((await json(await put({ ...base, email: 'novo@x.com', senhaAtual: 'errada' }))).error).toContain('incorreta')
    bcrypt.compare.mockResolvedValueOnce(true)
    expect((await put({ ...base, email: 'novo@x.com', senhaAtual: 'certa' })).status).toBe(200)
    // Reenviar o mesmo e-mail (com outra caixa) não pede senha
    expect((await put({ ...base, email: 'J@X.com' })).status).toBe(200)
  })

  test('admin troca o e-mail de outro usuário sem a senha atual', async () => {
    loginAs('ADMIN')
    expect((await put({ ...base, email: 'novo@x.com' })).status).toBe(200)
  })

  test('troca de senha própria tem limite de tentativas', async () => {
    loginAs('EDITOR', {}, 'c' + 'q1w2e3r4t5y6u7i8o9p0a1s2')
    prisma.user.findUnique.mockResolvedValue({ ...alvo, id: 'c' + 'q1w2e3r4t5y6u7i8o9p0a1s2' })
    bcrypt.compare.mockResolvedValue(false)
    const id = 'c' + 'q1w2e3r4t5y6u7i8o9p0a1s2'
    for (let i = 0; i < 5; i++) await put({ ...base, password: SENHA, senhaAtual: 'x' }, id)
    expect((await put({ ...base, password: SENHA, senhaAtual: 'x' }, id)).status).toBe(429)
  })

  test('troca de senha ou de e-mail revoga links de redefinição pendentes; e-mail antigo é avisado', async () => {
    loginAs('ADMIN')
    await put({ ...base, password: SENHA })
    expect(prisma.passwordReset.deleteMany).toHaveBeenLastCalledWith({ where: { userId: ID } })
    prisma.passwordReset.deleteMany.mockClear(); mail.enviarEmail.mockClear()
    await put({ ...base, email: 'novo@x.com' })
    expect(prisma.passwordReset.deleteMany).toHaveBeenCalledWith({ where: { userId: ID } })
    expect(mail.enviarEmail).toHaveBeenCalledTimes(1)
    expect((mail.enviarEmail.mock.calls[0] as unknown as string[])[0]).toBe(alvo.email)
    prisma.passwordReset.deleteMany.mockClear(); mail.enviarEmail.mockClear()
    await put({ ...base, name: 'Outro Nome' })
    expect(prisma.passwordReset.deleteMany).not.toHaveBeenCalled()
    expect(mail.enviarEmail).not.toHaveBeenCalled()
  })

  test('admin redefine a senha de outro usuário sem a senha atual', async () => {
    loginAs('ADMIN')
    expect((await put({ ...base, password: SENHA })).status).toBe(200)
  })

  test('só o Super Admin altera papel e perfil', async () => {
    loginAs('ADMIN')
    expect((await put({ ...base, role: 'ADMIN' })).status).toBe(403)
    loginAs('SUPERADMIN')
    prisma.perfil.findUnique.mockResolvedValue({ id: 'perfil_admin' })
    const res = await put({ ...base, role: 'ADMIN', perfilId: 'perfil_admin' })
    expect(res.status).toBe(200)
    expect(prisma.user.update.mock.calls[0][0].data).toMatchObject({ role: 'ADMIN', perfilId: 'perfil_admin' })
  })

  test('Super Admin: papel inválido, perfil inexistente ou incompatível, e o próprio acesso', async () => {
    loginAs('SUPERADMIN', {}, ID2)
    expect((await put({ ...base, role: 'DEUS' })).status).toBe(400)
    expect((await put({ ...base, perfilId: 5 })).status).toBe(400)
    prisma.perfil.findUnique.mockResolvedValueOnce(null)
    expect((await json(await put({ ...base, perfilId: 'perfil_x' }))).error).toContain('não existe')
    prisma.perfil.findUnique.mockResolvedValueOnce({ id: 'perfil_admin' })
    expect((await json(await put({ ...base, perfilId: 'perfil_admin' }))).error).toContain('não correspondem')
    loginAs('SUPERADMIN', {}, ID)
    expect((await put({ ...base, role: 'ADMIN' })).status).toBe(403)
  })
})

describe('DELETE /api/usuarios/[id]', () => {
  const del = (id = ID) => DELETE(req('/u', { method: 'DELETE' }), params({ id }))
  test('regras de exclusão', async () => {
    expect((await del()).status).toBe(401)
    loginAs('EDITOR', {}, ID2)
    expect((await del()).status).toBe(403)
    loginAs('ADMIN', {}, ID2)
    expect((await del('x')).status).toBe(400)
    expect((await del(ID2)).status).toBe(403)
    prisma.user.findUnique.mockResolvedValueOnce(null)
    expect((await del()).status).toBe(404)
    prisma.user.findUnique.mockResolvedValueOnce({ id: ID, role: 'SUPERADMIN' })
    expect((await del()).status).toBe(403)
    prisma.user.findUnique.mockResolvedValueOnce({ id: ID, role: 'ADMIN' })
    expect((await json(await del())).error).toContain('Super Admin')
    expect(prisma.user.delete).not.toHaveBeenCalled()
  })
  test('admin exclui editor; super admin exclui admin', async () => {
    loginAs('ADMIN', {}, ID2)
    prisma.user.findUnique.mockResolvedValueOnce({ id: ID, role: 'EDITOR' })
    expect(await json(await del())).toEqual({ ok: true })
    loginAs('SUPERADMIN', {}, ID2)
    prisma.user.findUnique.mockResolvedValueOnce({ id: ID, role: 'ADMIN' })
    expect((await del()).status).toBe(200)
    expect(prisma.user.delete).toHaveBeenCalledTimes(2)
  })
})
