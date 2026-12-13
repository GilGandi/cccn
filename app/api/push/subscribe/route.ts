import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { rateLimit } from '@/lib/rateLimit'
import { getClientIP } from '@/lib/apiAuth'

// Só serviços de push dos navegadores: impede usar o servidor para enviar requisições a URLs arbitrárias
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^[a-z0-9.-]+\.notify\.windows\.com$/,
  /^web\.push\.apple\.com$/, /^[a-z0-9.-]+\.push\.apple\.com$/, /^push\.services\.mozilla\.com$/]
const MAX_SUBSCRIPTIONS = 5000

function endpointPermitido(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string') return false
  try {
    const u = new URL(endpoint)
    return u.protocol === 'https:' && !u.port && !u.username && PUSH_HOSTS.some(r => r.test(u.hostname))
  } catch { return false }
}

export async function POST(req: NextRequest) {
  const ip = getClientIP(req)
  if (!rateLimit(`push:${ip}`, 5, 60 * 1000)) {
    return NextResponse.json({ error: 'Muitas tentativas.' }, { status: 429 })
  }
  let body: any
  try { body = await req.json() } catch {
    return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 })
  }
  const { endpoint, keys } = body ?? {}
  if (!endpointPermitido(endpoint) || typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string') {
    return NextResponse.json({ error: 'Subscription inválida.' }, { status: 400 })
  }
  // Limitar tamanho dos campos
  if (endpoint.length > 500 || keys.p256dh.length > 200 || keys.auth.length > 100) {
    return NextResponse.json({ error: 'Subscription com campos muito grandes.' }, { status: 400 })
  }
  if ((await prisma.pushSubscription.count()) >= MAX_SUBSCRIPTIONS)
    return NextResponse.json({ error: 'Limite de inscrições atingido.' }, { status: 503 })
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    update: { p256dh: keys.p256dh.slice(0, 200), auth: keys.auth.slice(0, 100) },
    create: { endpoint: endpoint.slice(0, 500), p256dh: keys.p256dh.slice(0, 200), auth: keys.auth.slice(0, 100) },
  })
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  if (!rateLimit(`push-del:${getClientIP(req)}`, 10, 60 * 1000))
    return NextResponse.json({ error: 'Muitas tentativas.' }, { status: 429 })
  let body: any
  try { body = await req.json() } catch {
    return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 })
  }
  if (typeof body?.endpoint !== 'string' || !body.endpoint) return NextResponse.json({ error: 'Endpoint obrigatório.' }, { status: 400 })
  await prisma.pushSubscription.deleteMany({ where: { endpoint: body.endpoint } })
  return NextResponse.json({ ok: true })
}
