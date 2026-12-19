import { describe, test, expect, vi, beforeEach } from 'vitest'
import { createHash } from 'crypto'
import { prisma, loginAs, req, json } from '@/test/mocks'

const bcrypt = vi.hoisted(() => ({ hash: vi.fn(async (s: string) => `hash(${s})`), compare: vi.fn() }))
const mail = vi.hoisted(() => ({ enviarEmail: vi.fn(async () => true) }))
vi.mock('bcryptjs', () => ({ default: bcrypt }))
vi.mock('@/lib/mail', () => mail)

import { POST as ESQUECI } from './esqueci/route'
import { POST as REDEFINIR } from './redefinir/route'
import { POST as COMPLETAR } from '../conta/completar/route'

const ipN = (() => { let n = 0; return () => ({ 'x-forwarded-for': `20.0.0.${++n}` }) })()
beforeEach(() => { bcrypt.hash.mockImplementation(async (s: string) => `hash(${s})`) })

describe('POST /api/senha/esqueci', () => {
  const go = (body: unknown, headers = ipN()) => ESQUECI(req('/s', { body, headers }))

  test('exige o identificador', async () => {
    expect((await go({})).status).toBe(400)
    expect((await go({ identificador: '  ' })).status).toBe(400)
  })

  test('usuário com e-mail recebe link com token de uso único (só o hash vai ao banco)', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'u1', name: 'Ana <b>', email: 'ana@x.com' })
    const res = await go({ identificador: ' ANA@x.com ' })
    expect(res.status).toBe(200)
    expect(prisma.user.findFirst.mock.calls[0][0].where).toEqual({ email: 'ana@x.com' })
    expect(prisma.passwordReset.deleteMany).toHaveBeenCalled()
    const [para, assunto, html, texto] = mail.enviarEmail.mock.calls[0] as unknown as string[]
    const token = html.match(/token=([\w-]+)/)![1]
    expect(para).toBe('ana@x.com')
    expect(assunto).toContain('Redefinir')
    expect(html).not.toContain('<b>')
    expect(texto).toContain(token)
    expect(prisma.passwordReset.create.mock.calls[0][0].data.tokenHash).toBe(createHash('sha256').update(token).digest('hex'))
    expect(JSON.stringify(prisma.passwordReset.create.mock.calls[0])).not.toContain(token)
  })

  test('responde sem esperar o envio do e-mail (tempo não revela se a conta existe)', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'u1', name: 'Ana', email: 'ana@x.com' })
    mail.enviarEmail.mockImplementationOnce(() => new Promise<boolean>(() => {}))
    const res = await go({ identificador: 'ana-lenta@x.com' })
    expect(res.status).toBe(200)
    expect(mail.enviarEmail).toHaveBeenCalled()
  })

  test('mesma resposta exista a conta ou não (não revela cadastros)', async () => {
    prisma.user.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'u', name: 'A', email: null })
    const a = await json(await go({ identificador: 'fantasma' }))
    const b = await json(await go({ identificador: 'sememail' }))
    expect(a).toEqual(b)
    expect(prisma.user.findFirst.mock.calls[0][0].where).toEqual({ username: 'fantasma' })
    expect(mail.enviarEmail).not.toHaveBeenCalled()
  })

  test('limita pedidos por IP (429) e por conta (resposta neutra)', async () => {
    prisma.user.findFirst.mockResolvedValue(null)
    const ip = ipN()
    for (let i = 0; i < 5; i++) expect((await go({ identificador: `u${i}` }, ip)).status).toBe(200)
    expect((await go({ identificador: 'x' }, ip)).status).toBe(429)
    for (let i = 0; i < 3; i++) await go({ identificador: 'mesma' })
    prisma.user.findFirst.mockClear()
    expect((await go({ identificador: 'mesma' })).status).toBe(200)
    expect(prisma.user.findFirst).not.toHaveBeenCalled()
  })

  test('link usa NEXTAUTH_URL, nunca o Host da requisição', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'u1', name: 'Ana', email: 'ana@x.com' })
    vi.stubEnv('NEXTAUTH_URL', 'https://site.oficial/')
    await go({ identificador: 'ana@x.com' }, { ...ipN(), host: 'atacante.com' } as any)
    expect((mail.enviarEmail.mock.calls[0] as unknown as string[])[2]).toContain('https://site.oficial/admin/redefinir-senha?token=')
    vi.unstubAllEnvs()
  })

  test('em produção sem NEXTAUTH_URL não envia o e-mail (resposta neutra)', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 'u1', name: 'Ana', email: 'ana@x.com' })
    vi.stubEnv('NEXTAUTH_URL', '')
    vi.stubEnv('NODE_ENV', 'production')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await go({ identificador: 'ana@x.com' })
    vi.unstubAllEnvs()
    expect(res.status).toBe(200)
    expect(mail.enviarEmail).not.toHaveBeenCalled()
    expect(prisma.passwordReset.create).not.toHaveBeenCalled()
  })

  test('JSON inválido', async () => {
    expect((await ESQUECI(req('/s', { method: 'POST', raw: 'x', headers: { ...ipN(), 'content-type': 'application/json' } }))).status).toBe(400)
  })
})

describe('POST /api/senha/redefinir', () => {
  const TOKEN = 'a'.repeat(43)
  const go = (body: unknown, headers = ipN()) => REDEFINIR(req('/s', { body, headers }))
  const reset = (extra: Record<string, unknown> = {}) => ({ userId: 'u1', usedAt: null, expiresAt: new Date(Date.now() + 60_000), user: { id: 'u1', username: 'ana', email: 'ana@x.com' }, ...extra })

  test.each([[{}], [{ token: 'curto' }], [{ token: 'x'.repeat(101) }]])('token inválido %#', async body => {
    expect((await go(body)).status).toBe(400)
    expect(prisma.passwordReset.findUnique).not.toHaveBeenCalled()
  })

  test('link inexistente, usado ou expirado', async () => {
    prisma.passwordReset.findUnique.mockResolvedValueOnce(null)
    expect((await go({ token: TOKEN, senha: 'Culto2026Domingo' })).status).toBe(400)
    prisma.passwordReset.findUnique.mockResolvedValueOnce(reset({ usedAt: new Date() }))
    expect((await go({ token: TOKEN, senha: 'Culto2026Domingo' })).status).toBe(400)
    prisma.passwordReset.findUnique.mockResolvedValueOnce(reset({ expiresAt: new Date(Date.now() - 1) }))
    expect((await go({ token: TOKEN, senha: 'Culto2026Domingo' })).status).toBe(400)
  })

  test('senha fraca é recusada', async () => {
    prisma.passwordReset.findUnique.mockResolvedValue(reset())
    expect((await json(await go({ token: TOKEN, senha: 'ana12345678' }))).error).toContain('usuário')
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  test('redefine a senha, invalida sessões antigas e apaga os tokens', async () => {
    prisma.passwordReset.findUnique.mockResolvedValue(reset())
    expect(await json(await go({ token: TOKEN, senha: 'Culto2026Domingo' }))).toEqual({ ok: true })
    expect(prisma.passwordReset.findUnique.mock.calls[0][0].where.tokenHash).toBe(createHash('sha256').update(TOKEN).digest('hex'))
    const upd = prisma.user.update.mock.calls[0][0]
    expect(upd.data.password).toBe('hash(Culto2026Domingo)')
    expect(upd.data.passwordChangedAt).toBeInstanceOf(Date)
    expect(prisma.passwordReset.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } })
  })

  test('limita tentativas por IP', async () => {
    const ip = ipN()
    prisma.passwordReset.findUnique.mockResolvedValue(null)
    for (let i = 0; i < 10; i++) await go({ token: TOKEN, senha: 'x' }, ip)
    expect((await go({ token: TOKEN, senha: 'x' }, ip)).status).toBe(429)
  })
})

describe('POST /api/conta/completar', () => {
  const go = (body: unknown) => COMPLETAR(req('/c', { body }))
  const uid = (n: number) => `cusuario${String(n).padStart(17, '0')}`
  const ok = { email: 'Ana@X.com', senhaAtual: 'antiga', novaSenha: 'Culto2026Domingo' }
  const conta = { id: 'u1', username: 'ana', password: 'hash', email: null }
  beforeEach(() => { bcrypt.compare.mockResolvedValue(true); prisma.user.findUnique.mockResolvedValue(conta); prisma.user.findFirst.mockResolvedValue(null) })

  test('exige login', async () => { expect((await go(ok)).status).toBe(401) })

  test('completa a conta com e-mail normalizado e nova senha', async () => {
    loginAs('EDITOR', {}, uid(1))
    expect(await json(await go(ok))).toEqual({ ok: true })
    const d = prisma.user.update.mock.calls[0][0].data
    expect(d).toMatchObject({ email: 'ana@x.com', password: 'hash(Culto2026Domingo)' })
    expect(d.passwordChangedAt).toBeInstanceOf(Date)
  })

  test('conta que já tem e-mail não muda', async () => {
    loginAs('EDITOR', {}, uid(2))
    prisma.user.findUnique.mockResolvedValue({ ...conta, email: 'a@b.com' })
    expect(await json(await go(ok))).toEqual({ ok: true, jaCompleta: true })
    expect(prisma.user.update).not.toHaveBeenCalled()
  })

  test.each([
    [{ ...ok, email: 'ruim' }, 'e-mail válido'],
    [{ ...ok, senhaAtual: 5 }, 'senha atual'],
    [{ ...ok, novaSenha: 'curta' }, 'mínimo'],
    [{ ...ok, novaSenha: 'antiga' }, 'mínimo'],
  ])('valida %#', async (body, msg) => {
    loginAs('EDITOR', {}, uid(3))
    const res = await go(body)
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })

  test('senha atual errada, mesma senha e e-mail em uso', async () => {
    loginAs('EDITOR', {}, uid(4))
    bcrypt.compare.mockResolvedValueOnce(false)
    expect((await json(await go(ok))).error).toContain('incorreta')
    expect((await json(await go({ ...ok, senhaAtual: 'Culto2026Domingo' }))).error).toContain('diferente')
    prisma.user.findFirst.mockResolvedValueOnce({ id: 'outro' })
    expect((await json(await go(ok))).error).toContain('já está em uso')
  })

  test('usuário apagado → 401; limite de tentativas → 429', async () => {
    loginAs('EDITOR', {}, uid(5))
    prisma.user.findUnique.mockResolvedValueOnce(null)
    expect((await go(ok)).status).toBe(401)
    loginAs('EDITOR', {}, uid(6))
    for (let i = 0; i < 10; i++) await go(ok)
    expect((await go(ok)).status).toBe(429)
  })
})
