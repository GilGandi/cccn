import { NextRequest, NextResponse } from 'next/server'
import { createHash, randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'
import { parseJson } from '@/lib/parseJson'
import { rateLimit } from '@/lib/rateLimit'
import { getClientIP } from '@/lib/apiAuth'
import { enviarEmail } from '@/lib/mail'

const RESPOSTA = { ok: true, mensagem: 'Se existir uma conta com esse e-mail ou usuário, enviamos um link para redefinir a senha.' }
const VALIDADE_MIN = 30

export async function POST(req: NextRequest) {
  const ip = getClientIP(req)
  if (!rateLimit(`senha-esqueci:ip:${ip}`, 5, 15 * 60 * 1000))
    return NextResponse.json({ error: 'Muitas tentativas. Tente novamente em 15 minutos.' }, { status: 429 })

  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const ident = typeof parsed.data?.identificador === 'string' ? parsed.data.identificador.trim().toLowerCase().slice(0, 200) : ''
  if (!ident) return NextResponse.json({ error: 'Informe seu e-mail ou usuário.' }, { status: 400 })

  // No máximo 3 pedidos por conta a cada hora (evita encher a caixa de entrada de alguém)
  if (!rateLimit(`senha-esqueci:id:${ident}`, 3, 60 * 60 * 1000)) return NextResponse.json(RESPOSTA)

  const user = await prisma.user.findFirst({
    where: ident.includes('@') ? { email: ident } : { username: ident },
    select: { id: true, name: true, email: true },
  })

  // Resposta idêntica exista a conta ou não, para não revelar quem tem cadastro
  if (user?.email) {
    // O endereço do link vem SEMPRE da configuração: usar o Host da requisição permitiria a um atacante
    // fazer o e-mail apontar para um site dele e capturar o token. Em produção, sem NEXTAUTH_URL, não envia.
    const configurada = process.env.NEXTAUTH_URL
    if (!configurada && process.env.NODE_ENV === 'production') {
      console.error('[senha/esqueci] NEXTAUTH_URL não configurada: e-mail de redefinição não enviado')
      return NextResponse.json(RESPOSTA)
    }
    const token = randomBytes(32).toString('base64url')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    await prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } })
    await prisma.passwordReset.create({
      data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + VALIDADE_MIN * 60 * 1000) },
    })
    const base = (configurada || req.nextUrl.origin).replace(/\/$/, '')
    const link = `${base}/admin/redefinir-senha?token=${token}`
    const nome = user.name.replace(/[<>&"]/g, '')
    // Sem await: esperar o envio deixaria a resposta mais lenta só quando a conta existe,
    // e essa diferença de tempo revelaria quem tem cadastro. enviarEmail não lança (loga a falha).
    void enviarEmail(
      user.email,
      'Redefinir sua senha',
      `<p>Olá, ${nome}.</p><p>Recebemos um pedido para redefinir sua senha. O link vale por ${VALIDADE_MIN} minutos e só pode ser usado uma vez:</p><p><a href="${link}">Redefinir minha senha</a></p><p>Se não foi você, ignore este e-mail: sua senha continua a mesma.</p>`,
      `Olá, ${nome}.\n\nPara redefinir sua senha (link válido por ${VALIDADE_MIN} minutos, uso único):\n${link}\n\nSe não foi você, ignore este e-mail.`,
    )
  }
  return NextResponse.json(RESPOSTA)
}
