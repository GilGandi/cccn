import { describe, test, expect, vi } from 'vitest'
import { NextRequest } from 'next/server'

vi.unmock('@/lib/apiAuth')
const jwt = vi.hoisted(() => ({ getToken: vi.fn() }))
vi.mock('next-auth/jwt', () => jwt)

import { prisma } from '@/test/mocks'
import { requireAuth, requireAdmin, requireSuperAdmin, requirePermissao, roleLevel, canManageRole, safeEqual, getClientIP } from './apiAuth'

const r = (headers: Record<string, string> = {}) => new NextRequest('http://localhost/x', { headers })
const usuario = (extra: Record<string, unknown> = {}) => ({ id: 'u1', role: 'EDITOR', passwordChangedAt: null, email: 'a@b.com', perfil: { permissoes: '{"agenda":true}' }, ...extra })
const logado = (u: unknown, token: Record<string, unknown> = {}) => {
  jwt.getToken.mockResolvedValue({ id: 'u1', iat: 1000, ...token })
  prisma.user.findUnique.mockResolvedValue(u)
}

describe('papéis', () => {
  test('níveis e quem gerencia quem', () => {
    expect(roleLevel('SUPERADMIN')).toBe(3)
    expect(roleLevel('???')).toBe(0)
    expect(canManageRole('SUPERADMIN', 'ADMIN')).toBe(true)
    expect(canManageRole('ADMIN', 'ADMIN')).toBe(false)
  })
})

describe('requireAuth', () => {
  test('sem token → 401', async () => {
    jwt.getToken.mockResolvedValue(null)
    const a = await requireAuth(r())
    expect(a.ok).toBe(false)
    if (!a.ok) expect(a.response.status).toBe(401)
  })
  test('usuário apagado depois do login → 401', async () => {
    logado(null)
    const a = await requireAuth(r())
    expect(!a.ok && a.response.status).toBe(401)
  })
  test('banco indisponível → 503', async () => {
    jwt.getToken.mockResolvedValue({ id: 'u1' })
    prisma.user.findUnique.mockRejectedValue(new Error('db'))
    const a = await requireAuth(r())
    expect(!a.ok && a.response.status).toBe(503)
  })
  test('senha trocada depois do login invalida a sessão', async () => {
    logado(usuario({ passwordChangedAt: new Date(2_000_000) }), { iat: 1000 })
    const a = await requireAuth(r())
    expect(!a.ok && a.response.status).toBe(401)
    logado(usuario({ passwordChangedAt: new Date(2_000_000) }), { iat: 3000 })
    expect((await requireAuth(r())).ok).toBe(true)
  })
  test('conta sem e-mail só passa com permitirContaIncompleta', async () => {
    logado(usuario({ email: null }))
    const a = await requireAuth(r())
    expect(!a.ok && a.response.status).toBe(403)
    expect((await requireAuth(r(), { permitirContaIncompleta: true })).ok).toBe(true)
  })
  test('carrega papel e permissões do banco (não do token)', async () => {
    logado(usuario({ role: 'ADMIN' }), { role: 'SUPERADMIN' })
    expect(await requireAuth(r())).toMatchObject({ ok: true, role: 'ADMIN', permissoes: { agenda: true }, temPerfil: true })
  })
  test('perfil com JSON quebrado ou ausente vira sem permissões', async () => {
    logado(usuario({ perfil: { permissoes: '{quebrado' } }))
    expect(await requireAuth(r())).toMatchObject({ ok: true, permissoes: {}, temPerfil: true })
    logado(usuario({ perfil: null }))
    expect(await requireAuth(r())).toMatchObject({ ok: true, permissoes: {}, temPerfil: false })
  })
})

describe('requireAdmin / requireSuperAdmin', () => {
  test('editor não passa como admin', async () => {
    logado(usuario())
    const a = await requireAdmin(r())
    expect(!a.ok && a.response.status).toBe(403)
  })
  test('admin passa em requireAdmin mas não em requireSuperAdmin', async () => {
    logado(usuario({ role: 'ADMIN' }))
    expect((await requireAdmin(r())).ok).toBe(true)
    const a = await requireSuperAdmin(r())
    expect(!a.ok && a.response.status).toBe(403)
  })
  test('super admin passa em tudo; visitante é barrado', async () => {
    logado(usuario({ role: 'SUPERADMIN' }))
    expect((await requireAdmin(r())).ok).toBe(true)
    expect((await requireSuperAdmin(r())).ok).toBe(true)
    jwt.getToken.mockResolvedValue(null)
    expect((await requireAdmin(r())).ok).toBe(false)
    expect((await requireSuperAdmin(r())).ok).toBe(false)
  })
})

describe('requirePermissao', () => {
  test('editor só com a permissão do perfil', async () => {
    logado(usuario())
    expect((await requirePermissao(r(), 'agenda')).ok).toBe(true)
    const a = await requirePermissao(r(), 'galeria')
    expect(!a.ok && a.response.status).toBe(403)
  })
  test('editor sem perfil não tem nada (nega por padrão)', async () => {
    logado(usuario({ perfil: null }))
    expect((await requirePermissao(r(), 'agenda')).ok).toBe(false)
  })
  test('admin e super admin sempre têm', async () => {
    logado(usuario({ role: 'ADMIN', perfil: null }))
    expect((await requirePermissao(r(), 'qualquer')).ok).toBe(true)
    logado(usuario({ role: 'SUPERADMIN', perfil: null }))
    expect((await requirePermissao(r(), 'qualquer')).ok).toBe(true)
  })
  test('visitante é barrado', async () => {
    jwt.getToken.mockResolvedValue(null)
    expect((await requirePermissao(r(), 'agenda')).ok).toBe(false)
  })
})

test('safeEqual compara em tempo constante e rejeita tamanhos diferentes', () => {
  expect(safeEqual('abc', 'abc')).toBe(true)
  expect(safeEqual('abc', 'abd')).toBe(false)
  expect(safeEqual('abc', 'abcd')).toBe(false)
})

describe('getClientIP', () => {
  const orig = process.env.TRUSTED_PROXY_HOPS
  test('usa o último IP do X-Forwarded-For (o primeiro pode ser forjado)', () => {
    delete process.env.TRUSTED_PROXY_HOPS
    expect(getClientIP(r({ 'x-forwarded-for': '6.6.6.6, 1.1.1.1' }))).toBe('1.1.1.1')
  })
  test('respeita TRUSTED_PROXY_HOPS e não passa do início da lista', () => {
    process.env.TRUSTED_PROXY_HOPS = '2'
    expect(getClientIP(r({ 'x-forwarded-for': '6.6.6.6, 1.1.1.1, 2.2.2.2' }))).toBe('1.1.1.1')
    process.env.TRUSTED_PROXY_HOPS = '9'
    expect(getClientIP(r({ 'x-forwarded-for': '6.6.6.6, 1.1.1.1' }))).toBe('6.6.6.6')
    process.env.TRUSTED_PROXY_HOPS = orig
    if (orig === undefined) delete process.env.TRUSTED_PROXY_HOPS
  })
  test('cai para x-real-ip e depois "unknown"', () => {
    expect(getClientIP(r({ 'x-real-ip': '9.9.9.9' }))).toBe('9.9.9.9')
    expect(getClientIP(r())).toBe('unknown')
  })
})
