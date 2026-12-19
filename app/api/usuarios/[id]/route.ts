import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, canManageRole } from '@/lib/apiAuth'
import { parseJson } from '@/lib/parseJson'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { rateLimit } from '@/lib/rateLimit'
import { isValidCuid } from '@/lib/validators'
import { validarSenha, normalizarEmail } from '@/lib/domain/senha'
import { enviarEmail } from '@/lib/mail'

type Params = Promise<{ id: string }>

export async function PUT(req: NextRequest, { params }: { params: Params }) {
  const auth = await requireAuth(req)
  if (!auth.ok) return auth.response

  const { id } = await params
  if (!isValidCuid(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })

  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true, perfilId: true, username: true, email: true, password: true } })
  if (!target) return NextResponse.json({ error: 'Usuário não encontrado.' }, { status: 404 })

  // EDITOR só pode editar a si próprio
  if (auth.role === 'EDITOR' && id !== auth.userId)
    return NextResponse.json({ error: 'Editores só podem editar o próprio perfil.' }, { status: 403 })

  // ADMIN não pode editar SUPERADMIN nem outro ADMIN
  if (auth.role === 'ADMIN' && !canManageRole(auth.role, target.role) && id !== auth.userId)
    return NextResponse.json({ error: 'Sem permissão para editar este usuário.' }, { status: 403 })

  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const { name, username, password, role, perfilId, email, senhaAtual } = parsed.data

  if (typeof name !== 'string' || !name.trim()) return NextResponse.json({ error: 'Nome é obrigatório.' }, { status: 400 })
  if (typeof username !== 'string' || !username.trim() || !/^[a-z0-9._-]{3,50}$/i.test(username))
    return NextResponse.json({ error: 'Username inválido.' }, { status: 400 })
  const usernameLower = username.toLowerCase().trim()
  const em = email === undefined ? { ok: true as const, email: undefined } : normalizarEmail(email)
  if (!em.ok) return NextResponse.json({ error: em.error }, { status: 400 })
  // Trocar a PRÓPRIA senha ou o PRÓPRIO e-mail exige a senha atual: uma sessão esquecida aberta (ou roubada)
  // não basta para tomar a conta. Sem isso, bastaria trocar o e-mail e pedir "esqueci a senha".
  const trocaEmail = em.email !== undefined && em.email !== target.email
  if ((password || trocaEmail) && id === auth.userId) {
    if (typeof senhaAtual !== 'string' || !senhaAtual || senhaAtual.length > 200)
      return NextResponse.json({ error: password ? 'Informe sua senha atual para definir uma nova.' : 'Informe sua senha atual para trocar o e-mail.' }, { status: 400 })
    if (!rateLimit(`troca-senha:${auth.userId}`, 5, 15 * 60 * 1000))
      return NextResponse.json({ error: 'Muitas tentativas. Tente novamente em 15 minutos.' }, { status: 429 })
    if (!(await bcrypt.compare(senhaAtual, target.password)))
      return NextResponse.json({ error: 'Senha atual incorreta.' }, { status: 400 })
  }
  if (password) {
    const erroSenha = validarSenha(password, { username: usernameLower, email: em.email === undefined ? target.email : em.email })
    if (erroSenha) return NextResponse.json({ error: erroSenha }, { status: 400 })
  }
  if (em.email) {
    const emUso = await prisma.user.findFirst({ where: { email: em.email, NOT: { id } }, select: { id: true } })
    if (emUso) return NextResponse.json({ error: 'E-mail já está em uso.' }, { status: 400 })
  }

  // Verificar conflito de username
  const conflict = await prisma.user.findFirst({ where: { username: usernameLower, NOT: { id } } })
  if (conflict) return NextResponse.json({ error: 'Username já está em uso.' }, { status: 400 })

  const enviouPerfil = role !== undefined || perfilId !== undefined
  if (enviouPerfil && auth.role !== 'SUPERADMIN')
    return NextResponse.json({ error: 'Somente o Super Admin pode alterar perfis de acesso.' }, { status: 403 })

  const data: any = { name: name.trim().slice(0, 100), username: usernameLower }
  if (em.email !== undefined) data.email = em.email
  if (password?.trim()) { data.password = await bcrypt.hash(password, 12); data.passwordChangedAt = new Date() }

  if (enviouPerfil) {
    const proximoRole = role === undefined ? target.role : role
    const proximoPerfilId = perfilId === undefined ? target.perfilId : perfilId
    if (!['SUPERADMIN', 'ADMIN', 'EDITOR'].includes(proximoRole))
      return NextResponse.json({ error: 'Perfil de acesso inválido.' }, { status: 400 })
    if (proximoPerfilId !== null && typeof proximoPerfilId !== 'string')
      return NextResponse.json({ error: 'Perfil de acesso inválido.' }, { status: 400 })

    if (id === auth.userId && (proximoRole !== target.role || proximoPerfilId !== target.perfilId))
      return NextResponse.json({ error: 'Por segurança, você não pode alterar o próprio perfil de acesso.' }, { status: 403 })

    if (proximoPerfilId) {
      const perfil = await prisma.perfil.findUnique({ where: { id: proximoPerfilId }, select: { id: true } })
      if (!perfil) return NextResponse.json({ error: 'O perfil selecionado não existe.' }, { status: 400 })
      const roleEsperado = proximoPerfilId === 'perfil_superadmin' ? 'SUPERADMIN'
        : proximoPerfilId === 'perfil_admin' ? 'ADMIN' : 'EDITOR'
      if (proximoRole !== roleEsperado)
        return NextResponse.json({ error: 'O papel e o perfil selecionados não correspondem.' }, { status: 400 })
    }

    data.role = proximoRole
    data.perfilId = proximoPerfilId
  }

  // Trocar senha ou e-mail invalida links de "esqueci a senha" pendentes: um link enviado ao e-mail
  // antigo não pode continuar valendo depois que a conta mudou de dono/endereço.
  const revogarResets = Boolean(data.password) || trocaEmail
  const [updated] = await prisma.$transaction([
    prisma.user.update({ where: { id }, data }),
    ...(revogarResets ? [prisma.passwordReset.deleteMany({ where: { userId: id } })] : []),
  ])
  // Avisa o endereço antigo (sem bloquear a resposta): o titular percebe se não foi ele
  if (trocaEmail && target.email)
    void enviarEmail(
      target.email,
      'O e-mail da sua conta foi alterado',
      '<p>O e-mail de acesso da sua conta no painel da CCCN foi alterado. Se não foi você nem um administrador a seu pedido, avise a liderança imediatamente.</p>',
      'O e-mail de acesso da sua conta no painel da CCCN foi alterado. Se não foi você nem um administrador a seu pedido, avise a liderança imediatamente.',
    )
  return NextResponse.json({ ok: true, id: updated.id, name: updated.name, username: updated.username, role: updated.role, perfilId: updated.perfilId })
}

export async function DELETE(req: NextRequest, { params }: { params: Params }) {
  const auth = await requireAuth(req)
  if (!auth.ok) return auth.response

  // EDITOR não pode deletar ninguém
  if (auth.role === 'EDITOR')
    return NextResponse.json({ error: 'Editores não podem excluir usuários.' }, { status: 403 })

  const { id } = await params
  if (!isValidCuid(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })

  // Ninguém pode deletar a si próprio
  if (id === auth.userId)
    return NextResponse.json({ error: 'Você não pode deletar sua própria conta.' }, { status: 403 })

  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true, perfilId: true, username: true } })
  if (!target) return NextResponse.json({ error: 'Usuário não encontrado.' }, { status: 404 })

  // SUPERADMIN nunca pode ser excluído
  if (target.role === 'SUPERADMIN')
    return NextResponse.json({ error: 'O Super Admin não pode ser excluído.' }, { status: 403 })

  // ADMIN não pode deletar outro ADMIN
  if (auth.role === 'ADMIN' && target.role === 'ADMIN')
    return NextResponse.json({ error: 'Somente o Super Admin pode excluir administradores.' }, { status: 403 })

  await prisma.user.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
