import { NextRequest, NextResponse } from 'next/server'
import { requirePermissao } from '@/lib/apiAuth'
import { parseJson } from '@/lib/parseJson'
import { prisma } from '@/lib/prisma'
import { normalizarIcone, normalizarUrlLink } from '@/lib/linkIcons'

const MAX_LINKS = 60
const SELECT = { id: true, titulo: true, url: true, icone: true, ativo: true, ordem: true } as const

export async function GET(req: NextRequest) {
  const auth = await requirePermissao(req, 'links')
  if (!auth.ok) return auth.response
  const links = await prisma.linkPagina.findMany({ select: SELECT, orderBy: [{ ordem: 'asc' }, { createdAt: 'asc' }] })
  return NextResponse.json(links)
}

export async function POST(req: NextRequest) {
  const auth = await requirePermissao(req, 'links')
  if (!auth.ok) return auth.response
  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const { titulo, url, icone, ativo } = parsed.data as Record<string, unknown>

  const t = typeof titulo === 'string' ? titulo.trim().slice(0, 80) : ''
  if (!t) return NextResponse.json({ error: 'Informe o título.' }, { status: 400 })
  const u = normalizarUrlLink(url)
  if (!u) return NextResponse.json({ error: 'URL inválida. Use um endereço http(s), mailto: ou tel:.' }, { status: 400 })
  const ic = icone === undefined ? null : normalizarIcone(icone)
  if (ic === undefined) return NextResponse.json({ error: 'Ícone inválido. Use um nome como "mdi:church" ou uma URL https.' }, { status: 400 })

  if ((await prisma.linkPagina.count()) >= MAX_LINKS)
    return NextResponse.json({ error: `Limite de ${MAX_LINKS} links atingido.` }, { status: 400 })

  const ultimo = await prisma.linkPagina.aggregate({ _max: { ordem: true } })
  const link = await prisma.linkPagina.create({
    data: { titulo: t, url: u, icone: ic, ativo: ativo !== false, ordem: (ultimo._max.ordem ?? 0) + 1 },
    select: SELECT,
  })
  return NextResponse.json(link)
}
