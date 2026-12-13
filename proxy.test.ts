import { describe, test, expect, vi } from 'vitest'
import { NextRequest } from 'next/server'

const jwt = vi.hoisted(() => ({ getToken: vi.fn() }))
vi.mock('next-auth/jwt', () => jwt)

import { proxy, config } from './proxy'

const go = (path: string) => proxy(new NextRequest(`http://localhost:3000${path}`))
const location = (r: Response) => r.headers.get('location') ? new URL(r.headers.get('location')!).pathname + new URL(r.headers.get('location')!).search : null
const passa = (r: Response) => r.headers.get('x-middleware-next') === '1'

describe('páginas públicas do login', () => {
  test.each(['/admin/login', '/admin/esqueci-senha', '/admin/redefinir-senha', '/api/eventos'])('%s passa sem token', async p => {
    expect(passa(await go(p))).toBe(true)
    expect(jwt.getToken).not.toHaveBeenCalled()
  })
})

describe('visitante', () => {
  test('é mandado ao login, guardando a página pedida', async () => {
    jwt.getToken.mockResolvedValue(null)
    expect(location(await go('/admin/agenda'))).toBe('/admin/login?callbackUrl=%2Fadmin%2Fagenda')
  })
  test('em /admin (sem barra final) não há callbackUrl', async () => {
    jwt.getToken.mockResolvedValue(null)
    expect(location(await go('/admin'))).toBe('/admin/login')
  })
})

describe('usuário logado', () => {
  test('editor não entra nas áreas de administrador', async () => {
    jwt.getToken.mockResolvedValue({ role: 'EDITOR' })
    for (const p of ['/admin/usuarios', '/admin/usuarios/novo', '/admin/configuracoes', '/admin/home', '/admin/perfis'])
      expect(location(await go(p))).toBe('/admin/agenda')
  })
  test('editor acessa as demais áreas; prefixo parecido não é bloqueado', async () => {
    jwt.getToken.mockResolvedValue({ role: 'EDITOR' })
    expect(passa(await go('/admin/agenda'))).toBe(true)
    expect(passa(await go('/admin/usuarios-antigos'))).toBe(true)
  })
  test('admin e super admin acessam tudo', async () => {
    for (const role of ['ADMIN', 'SUPERADMIN']) {
      jwt.getToken.mockResolvedValue({ role })
      expect(passa(await go('/admin/usuarios'))).toBe(true)
    }
  })
  test('conta sem e-mail só vê a tela de completar a conta', async () => {
    jwt.getToken.mockResolvedValue({ role: 'ADMIN', contaIncompleta: true })
    expect(location(await go('/admin/agenda'))).toBe('/admin/completar-conta')
    expect(passa(await go('/admin/completar-conta'))).toBe(true)
  })
  test('token sem papel é tratado como sem privilégios extras', async () => {
    jwt.getToken.mockResolvedValue({})
    expect(passa(await go('/admin/agenda'))).toBe(true)
  })
})

test('só atua em /admin', () => { expect(config.matcher).toEqual(['/admin/:path*']) })
