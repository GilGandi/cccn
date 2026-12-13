import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { parseJson } from '@/lib/parseJson'
import { rateLimit } from '@/lib/rateLimit'
import { getClientIP } from '@/lib/apiAuth'
import { validarSenha } from '@/lib/domain/senha'

export async function POST(req: NextRequest) {
  const ip = getClientIP(req)
  if (!rateLimit(`senha-redefinir:ip:${ip}`, 10, 15 * 60 * 1000))
    return NextResponse.json({ error: 'Muitas tentativas. Tente novamente em 15 minutos.' }, { status: 429 })

  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const { token, senha } = parsed.data ?? {}
  if (typeof token !== 'string' || token.length < 20 || token.length > 100)
    return NextResponse.json({ error: 'Link inválido ou expirado.' }, { status: 400 })

  const tokenHash = createHash('sha256').update(token).digest('hex')
  const reset = await prisma.passwordReset.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, username: true, email: true } } },
  })
  if (!reset || reset.usedAt || reset.expiresAt < new Date())
    return NextResponse.json({ error: 'Link inválido ou expirado. Peça um novo.' }, { status: 400 })

  const erro = validarSenha(senha, { username: reset.user.username, email: reset.user.email })
  if (erro) return NextResponse.json({ error: erro }, { status: 400 })

  const hash = await bcrypt.hash(senha, 12)
  await prisma.$transaction([
    prisma.user.update({ where: { id: reset.userId }, data: { password: hash, passwordChangedAt: new Date() } }),
    prisma.passwordReset.deleteMany({ where: { userId: reset.userId } }),
  ])
  return NextResponse.json({ ok: true })
}
