import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { parseJson } from '@/lib/parseJson'
import { rateLimit } from '@/lib/rateLimit'
import { validarSenha, normalizarEmail } from '@/lib/domain/senha'

// Primeiro acesso de quem não tem e-mail: define e-mail + nova senha segura.
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { permitirContaIncompleta: true })
  if (!auth.ok) return auth.response
  if (!rateLimit(`conta-completar:${auth.userId}`, 10, 15 * 60 * 1000))
    return NextResponse.json({ error: 'Muitas tentativas. Tente novamente em 15 minutos.' }, { status: 429 })

  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const { email, senhaAtual, novaSenha } = parsed.data ?? {}

  const em = normalizarEmail(email)
  if (!em.ok || !em.email) return NextResponse.json({ error: 'Informe um e-mail válido.' }, { status: 400 })
  if (typeof senhaAtual !== 'string' || senhaAtual.length > 200) return NextResponse.json({ error: 'Informe sua senha atual.' }, { status: 400 })

  const user = await prisma.user.findUnique({ where: { id: auth.userId }, select: { id: true, username: true, password: true, email: true } })
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (user.email) return NextResponse.json({ ok: true, jaCompleta: true })

  if (!(await bcrypt.compare(senhaAtual, user.password)))
    return NextResponse.json({ error: 'Senha atual incorreta.' }, { status: 400 })
  const erro = validarSenha(novaSenha, { username: user.username, email: em.email })
  if (erro) return NextResponse.json({ error: erro }, { status: 400 })
  if (novaSenha === senhaAtual) return NextResponse.json({ error: 'A nova senha deve ser diferente da atual.' }, { status: 400 })
  if (await prisma.user.findFirst({ where: { email: em.email, NOT: { id: user.id } }, select: { id: true } }))
    return NextResponse.json({ error: 'E-mail já está em uso.' }, { status: 400 })

  await prisma.user.update({
    where: { id: user.id },
    data: { email: em.email, password: await bcrypt.hash(novaSenha, 12), passwordChangedAt: new Date() },
  })
  // A sessão atual deixa de valer (senha trocada): o cliente volta ao login
  return NextResponse.json({ ok: true })
}
