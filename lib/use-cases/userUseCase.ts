import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { userRepository } from '@/lib/repositories/userRepository'
import { validateUsername } from '@/lib/domain/rules'
import { validarSenha, normalizarEmail } from '@/lib/domain/senha'

export async function criarUsuario(data: {
  name: string
  username: string
  password: string
  role: string
  perfilId?: string | null
  email?: unknown
  actorRole: string
}) {
  if (typeof data.username !== 'string' || typeof data.password !== 'string' || typeof data.name !== 'string')
    return { ok: false, error: 'Dados inválidos.', status: 400 }
  const usernameError = validateUsername(data.username)
  if (usernameError) return { ok: false, error: usernameError, status: 400 }

  if (!data.name?.trim()) return { ok: false, error: 'Nome é obrigatório.', status: 400 }
  const em = normalizarEmail(data.email)
  if (!em.ok) return { ok: false, error: em.error, status: 400 }
  const erroSenha = validarSenha(data.password, { username: data.username, email: em.email })
  if (erroSenha) return { ok: false, error: erroSenha, status: 400 }
  if (em.email && await prisma.user.findUnique({ where: { email: em.email }, select: { id: true } }))
    return { ok: false, error: 'E-mail já está em uso.', status: 400 }

  const allowedRoles = ['EDITOR', ...(data.actorRole === 'SUPERADMIN' ? ['ADMIN'] : [])]
  const role = allowedRoles.includes(data.role) ? data.role : 'EDITOR'

  if (data.actorRole === 'ADMIN' && role === 'ADMIN')
    return { ok: false, error: 'Somente o Super Admin pode criar administradores.', status: 403 }

  if (data.perfilId != null) {
    if (typeof data.perfilId !== 'string') return { ok: false, error: 'Perfil de acesso inválido.', status: 400 }
    const perfil = await prisma.perfil.findUnique({ where: { id: data.perfilId }, select: { id: true } })
    if (!perfil) return { ok: false, error: 'O perfil selecionado não existe.', status: 400 }
    const esperado = data.perfilId === 'perfil_superadmin' ? 'SUPERADMIN' : data.perfilId === 'perfil_admin' ? 'ADMIN' : 'EDITOR'
    if (esperado !== role) return { ok: false, error: 'O papel e o perfil selecionados não correspondem.', status: 400 }
  }

  const exists = await userRepository.usernameExists(data.username)
  if (exists) return { ok: false, error: 'Username já está em uso.', status: 400 }

  const passwordHash = await bcrypt.hash(data.password, 12)
  const user = await userRepository.create({ name: data.name.trim().slice(0, 100), username: data.username.toLowerCase(), passwordHash, role, perfilId: data.perfilId ?? (role === 'EDITOR' ? 'perfil_editor' : null), email: em.email })
  return { ok: true, user }
}

