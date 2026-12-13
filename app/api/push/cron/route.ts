import { NextRequest, NextResponse } from 'next/server'
import { rateLimit } from '@/lib/rateLimit'
import { getClientIP, safeEqual } from '@/lib/apiAuth'
import { prisma } from '@/lib/prisma'
// @ts-ignore
import webpush from 'web-push'

if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails('mailto:admin@cccn.com.br', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY)
}

const BRT_OFFSET_H = 3 // America/Sao_Paulo = UTC-3 (sem horário de verão desde 2019)
const JANELA_MS = 2 * 60 * 60 * 1000 // tolera atraso do cron; o dedupe evita reenvio

/** Instante (UTC) em que o aviso deve sair, interpretando os horários em Brasília. */
function calcularHoraEnvio(dataEvento: Date, horario: string): Date {
  const match = horario.match(/(\d{1,2})/)
  const horaEvento = match ? parseInt(match[1]) : 19
  const y = dataEvento.getUTCFullYear(), m = dataEvento.getUTCMonth(), d = dataEvento.getUTCDate()
  if (horaEvento >= 18) return new Date(Date.UTC(y, m, d, 12 + BRT_OFFSET_H, 30))
  if (horaEvento >= 8) return new Date(Date.UTC(y, m, d, 8 + BRT_OFFSET_H, 0))
  return new Date(Date.UTC(y, m, d - 1, 20 + BRT_OFFSET_H, 0))
}

export async function GET(req: NextRequest) {
  const ip = getClientIP(req)
  if (!rateLimit(`push-cron:${ip}`, 10, 60 * 1000)) {
    return NextResponse.json({ error: 'Muitas requisições.' }, { status: 429 })
  }

  // Sem CRON_SECRET configurado a rota fica fechada (antes "Bearer undefined" passava)
  const secret = process.env.CRON_SECRET
  if (!secret || !safeEqual(req.headers.get('authorization') ?? '', `Bearer ${secret}`)) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  }

  const agora = new Date()
  const brt = new Date(agora.getTime() - BRT_OFFSET_H * 3600 * 1000)
  const hoje = new Date(Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), brt.getUTCDate()))
  const limite = new Date(hoje.getTime() + 2 * 24 * 3600 * 1000)

  const [eventos, subscriptions] = await Promise.all([
    prisma.evento.findMany({ where: { data: { gte: hoje, lte: limite } }, take: 50 }),
    prisma.pushSubscription.findMany(),
  ])

  if (subscriptions.length === 0) return NextResponse.json({ enviados: 0 })

  let enviados = 0
  const promises: Promise<any>[] = []

  for (const evento of eventos) {
    const horaEnvio = calcularHoraEnvio(evento.data, evento.horario)
    if (horaEnvio > agora || agora.getTime() - horaEnvio.getTime() > JANELA_MS) continue

    // Dedupe sem migration: marca o evento como avisado na tabela Config
    const chave = `push_enviado:${evento.id}:${evento.data.toISOString().slice(0, 10)}`
    const ja = await prisma.config.findUnique({ where: { id: chave } })
    if (ja) continue
    await prisma.config.create({ data: { id: chave, valor: agora.toISOString() } }).catch(() => null)

    const diasAte = Math.round((evento.data.getTime() - hoje.getTime()) / (24 * 3600 * 1000))
    const quando = diasAte <= 0 ? 'Hoje' : diasAte === 1 ? 'Amanhã' : 'Em breve'
    const dataFormatada = evento.data.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', timeZone: 'UTC' })
    const payload = JSON.stringify({ titulo: evento.titulo, corpo: `${quando}, ${evento.horario} — ${dataFormatada}`, url: '/agenda' })

    for (const sub of subscriptions) {
      const p = webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload
      ).then(() => { enviados++ })
       .catch(async (err: any) => {
         if (err.statusCode === 410 || err.statusCode === 404) {
           await prisma.pushSubscription.deleteMany({ where: { endpoint: sub.endpoint } })
         }
       })
      promises.push(p)
    }
  }

  await Promise.allSettled(promises)
  // Limpa marcações antigas (> 7 dias)
  await prisma.config.deleteMany({ where: { id: { startsWith: 'push_enviado:' }, valor: { lt: new Date(agora.getTime() - 7 * 24 * 3600 * 1000).toISOString() } } }).catch(() => null)
  return NextResponse.json({ enviados })
}
