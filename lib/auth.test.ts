import { describe, test, expect, vi, beforeEach } from 'vitest'

const bcrypt = vi.hoisted(() => ({ compare: vi.fn() }))
vi.mock('bcryptjs', () => ({ default: bcrypt }))

import { prisma } from '@/test/mocks'
import { authOptions } from './auth'

const provider: any = (authOptions.providers[0] as any)
const authorize = (provider.options?.authorize ?? provider.authorize) as (c: any, r?: any) => Promise<any>
const ip = (n: number) => ({ headers: { 'x-forwarded-for': `7.7.7.${n}` } })
const dbUser = { id: 'u1', name: 'Ana', username: 'ana', password: 'hash', role: 'ADMIN', perfilId: 'p', email: 'a@b.com', perfil: { nome: 'Admin', permissoes: '{"agenda":true}' } }

beforeEach(() => { bcrypt.compare.mockResolvedValue(true) })

describe('authorize', () => {
  test('rejeita credenciais ausentes, com tipo errado ou grandes demais', async () => {
    expect(await authorize(undefined)).toBeNull()
    expect(await authorize({ username: 'a' })).toBeNull()
    expect(await authorize({ username: 1, password: 2 })).toBeNull()
    expect(await authorize({ username: 'a'.repeat(101), password: 'x' })).toBeNull()
    expect(await authorize({ username: 'a', password: 'x'.repeat(201) })).toBeNull()
    expect(prisma.user.findUnique).not.toHaveBeenCalled()
  })

  test('login válido devolve o usuário com permissões', async () => {
    prisma.user.findUnique.mockResolvedValue(dbUser)
    const u = await authorize({ username: ' ANA ', password: 'senha' }, ip(1))
    expect(prisma.user.findUnique.mock.calls[0][0].where).toEqual({ username: 'ana' })
    expect(u).toMatchObject({ id: 'u1', role: 'ADMIN', perfilNome: 'Admin', permissoes: { agenda: true }, contaIncompleta: false })
  })

  test('conta sem e-mail é marcada como incompleta; sem perfil, sem permissões', async () => {
    prisma.user.findUnique.mockResolvedValue({ ...dbUser, email: null, perfil: null })
    expect(await authorize({ username: 'ana', password: 'x' }, ip(2))).toMatchObject({ contaIncompleta: true, permissoes: {} })
  })

  test('senha errada e usuário inexistente devolvem null (e comparam hash mesmo assim)', async () => {
    prisma.user.findUnique.mockResolvedValue(dbUser)
    bcrypt.compare.mockResolvedValue(false)
    expect(await authorize({ username: 'ana', password: 'x' }, ip(3))).toBeNull()
    prisma.user.findUnique.mockResolvedValue(null)
    bcrypt.compare.mockResolvedValue(true)
    expect(await authorize({ username: 'fantasma', password: 'x' }, ip(3))).toBeNull()
    expect(bcrypt.compare).toHaveBeenCalledTimes(2)
    expect(bcrypt.compare.mock.calls[1][1]).toMatch(/^\$2b\$12\$/)
  })

  test('bloqueia o IP depois de 10 falhas', async () => {
    prisma.user.findUnique.mockResolvedValue(null)
    for (let i = 0; i < 10; i++) expect(await authorize({ username: `u${i}`, password: 'x' }, ip(4))).toBeNull()
    await expect(authorize({ username: 'outro', password: 'x' }, ip(4))).rejects.toThrow('Muitas tentativas')
  })

  test('bloqueia usuário+IP depois de 5 falhas, mas outro IP segue liberado', async () => {
    prisma.user.findUnique.mockResolvedValue(dbUser)
    bcrypt.compare.mockResolvedValue(false)
    for (let i = 0; i < 5; i++) await authorize({ username: 'bloq', password: 'x' }, ip(5))
    await expect(authorize({ username: 'bloq', password: 'x' }, ip(5))).rejects.toThrow('Muitas tentativas')
    bcrypt.compare.mockResolvedValue(true)
    expect(await authorize({ username: 'bloq', password: 'x' }, ip(6))).not.toBeNull()
  })

  test('falhas vindas de vários IPs não travam o login do usuário em outro IP', async () => {
    prisma.user.findUnique.mockResolvedValue(dbUser)
    bcrypt.compare.mockResolvedValue(false)
    for (let n = 20; n < 30; n++) for (let i = 0; i < 4; i++) await authorize({ username: 'superadmin', password: 'x' }, ip(n))
    bcrypt.compare.mockResolvedValue(true)
    expect(await authorize({ username: 'superadmin', password: 'certa' }, ip(99))).not.toBeNull()
  })

  test('aceita X-Forwarded-For em lista e sem cabeçalho', async () => {
    prisma.user.findUnique.mockResolvedValue(dbUser)
    expect(await authorize({ username: 'ana', password: 'x' }, { headers: { 'x-forwarded-for': ['1.1.1.1', '8.8.8.8'] } })).not.toBeNull()
    expect(await authorize({ username: 'ana', password: 'x' }, {})).not.toBeNull()
  })
})

describe('callbacks', () => {
  const cb = authOptions.callbacks!
  test('jwt copia os dados só no login', async () => {
    const t = await cb.jwt!({ token: {}, user: { id: 'u1', username: 'ana', role: 'ADMIN', perfilId: 'p', perfilNome: 'A', permissoes: { x: true }, contaIncompleta: true } } as any)
    expect(t).toMatchObject({ id: 'u1', role: 'ADMIN', permissoes: { x: true }, contaIncompleta: true })
    expect(await cb.jwt!({ token: { id: 'z' } } as any)).toEqual({ id: 'z' })
  })
  test('session expõe os campos do token', async () => {
    const s: any = await cb.session!({ session: { user: { name: 'x' } }, token: { id: 'u1', name: 'Ana', username: 'ana', role: 'ADMIN', permissoes: { a: 1 } } } as any)
    expect(s.user).toMatchObject({ id: 'u1', name: 'Ana', username: 'ana', role: 'ADMIN', permissoes: { a: 1 } })
    expect(await cb.session!({ session: {}, token: {} } as any)).toEqual({})
  })
  test('configuração de sessão e cookies', () => {
    expect(authOptions.session).toMatchObject({ strategy: 'jwt', maxAge: 8 * 3600 })
    expect(authOptions.pages?.signIn).toBe('/admin/login')
    expect(authOptions.cookies?.sessionToken?.options?.httpOnly).toBe(true)
  })
})
