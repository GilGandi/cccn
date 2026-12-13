import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/prisma'
import { timingSafeEqual } from 'crypto'

export type AuthResult =
  | { ok: true; userId: string; role: string; permissoes: Record<string, boolean>; temPerfil: boolean }
  | { ok: false; response: NextResponse }

const ROLE_LEVEL: Record<string, number> = { SUPERADMIN: 3, ADMIN: 2, EDITOR: 1 }

export function roleLevel(role: string): number {
  return ROLE_LEVEL[role] ?? 0
}

export function canManageRole(managerRole: string, targetRole: string): boolean {
  return roleLevel(managerRole) > roleLevel(targetRole)
}

export async function requireAuth(req: NextRequest, opts?: { permitirContaIncompleta?: boolean }): Promise<AuthResult> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  if (!token?.id) return { ok: false, response: NextResponse.json({ error: 'Não autorizado' }, { status: 401 }) }

  // Papel e permissões vêm SEMPRE do banco: o token (válido por até 8 h) pode estar desatualizado
  // (usuário excluído, rebaixado ou com perfil alterado depois do login).
  let user: { id: string; role: string; passwordChangedAt: Date | null; email: string | null; perfil: { permissoes: string } | null } | null = null
  try {
    user = await prisma.user.findUnique({
      where: { id: token.id as string },
      select: { id: true, role: true, passwordChangedAt: true, email: true, perfil: { select: { permissoes: true } } },
    })
  } catch {
    return { ok: false, response: NextResponse.json({ error: 'Erro ao validar sessão.' }, { status: 503 }) }
  }
  if (!user) return { ok: false, response: NextResponse.json({ error: 'Não autorizado' }, { status: 401 }) }
  // Senha trocada/redefinida depois que este login foi emitido: a sessão antiga deixa de valer
  if (user.passwordChangedAt && typeof token.iat === 'number' && token.iat < Math.floor(user.passwordChangedAt.getTime() / 1000))
    return { ok: false, response: NextResponse.json({ error: 'Sessão expirada. Entre novamente.' }, { status: 401 }) }

  // Conta sem e-mail: precisa definir e-mail e senha segura antes de usar qualquer coisa
  if (!user.email && !opts?.permitirContaIncompleta)
    return { ok: false, response: NextResponse.json({ error: 'Complete sua conta (e-mail e nova senha) para continuar.', code: 'CONTA_INCOMPLETA' }, { status: 403 }) }

  let permissoes: Record<string, boolean> = {}
  let temPerfil = false
  if (user.perfil) {
    temPerfil = true
    try { permissoes = JSON.parse(user.perfil.permissoes) || {} } catch { permissoes = {} }
  }
  return { ok: true, userId: user.id, role: user.role, permissoes, temPerfil }
}

export async function requireAdmin(req: NextRequest): Promise<AuthResult> {
  const auth = await requireAuth(req)
  if (!auth.ok) return auth
  if (roleLevel(auth.role) < 2) return { ok: false, response: NextResponse.json({ error: 'Requer privilégios de administrador' }, { status: 403 }) }
  return auth
}

export async function requireSuperAdmin(req: NextRequest): Promise<AuthResult> {
  const auth = await requireAuth(req)
  if (!auth.ok) return auth
  if (auth.role !== 'SUPERADMIN') return { ok: false, response: NextResponse.json({ error: 'Requer Super Admin' }, { status: 403 }) }
  return auth
}

/** Verifica se o usuário tem uma permissão específica do perfil */
export async function requirePermissao(req: NextRequest, permissao: string): Promise<AuthResult> {
  const auth = await requireAuth(req)
  if (!auth.ok) return auth
  // SUPERADMIN sempre tem tudo
  if (auth.role === 'SUPERADMIN' || auth.role === 'ADMIN') return auth
  // Sem perfil associado = sem permissões (negar por padrão). A migration atribui o perfil Editor
  // aos usuários antigos e a criação de usuários já define um perfil.
  if (!auth.permissoes[permissao]) return { ok: false, response: NextResponse.json({ error: `Sem permissão: ${permissao}` }, { status: 403 }) }
  return auth
}

/** Comparação de segredos em tempo constante. */
export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a), bb = Buffer.from(b)
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

/**
 * IP do cliente. Atrás de proxy o ÚLTIMO valor de X-Forwarded-For é o que o proxy da hospedagem
 * acrescentou (o primeiro pode ser forjado pelo cliente). Configure TRUSTED_PROXY_HOPS se houver
 * mais de um proxy na frente (padrão 1).
 */
export function getClientIP(req: NextRequest): string {
  const xff = req.headers.get('x-forwarded-for')
  if (xff) {
    const parts = xff.split(',').map(p => p.trim()).filter(Boolean)
    const hops = Math.max(1, parseInt(process.env.TRUSTED_PROXY_HOPS || '1', 10) || 1)
    if (parts.length) return parts[Math.max(0, parts.length - hops)]
  }
  return req.headers.get('x-real-ip') || 'unknown'
}
