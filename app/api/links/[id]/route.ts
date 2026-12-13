import { NextRequest, NextResponse } from 'next/server'
import { requirePermissao } from '@/lib/apiAuth'
import { parseJson } from '@/lib/parseJson'
import { prisma } from '@/lib/prisma'
import { isValidCuid } from '@/lib/validators'
import { normalizarIcone, normalizarUrlLink } from '@/lib/linkIcons'

type Params = Promise<{ id: string }>
const SELECT = { id: true, titulo: true, url: true, icone: true, ativo: true, ordem: true } as const

export async function PATCH(req: NextRequest, { params }: { params: Params }) {
  const auth = await requirePermissao(req, 'links')
  if (!auth.ok) return auth.response
  const { id } = await params
  if (!isValidCuid(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })
  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const { titulo, url, icone, ativo, ordem } = parsed.data as Record<string, unknown>

  const data: { titulo?: string; url?: string; icone?: string | null; ativo?: boolean; ordem?: number } = {}
  if (titulo !== undefined) {
    const t = typeof titulo === 'string' ? titulo.trim().slice(0, 80) : ''
    if (!t) return NextResponse.json({ error: 'Informe o título.' }, { status: 400 })
    data.titulo = t
  }
  if (url !== undefined) {
    const u = normalizarUrlLink(url)
    if (!u) return NextResponse.json({ error: 'URL inválida. Use um endereço http(s), mailto: ou tel:.' }, { status: 400 })
    data.url = u
  }
  if (icone !== undefined) {
    const ic = normalizarIcone(icone)
    if (ic === undefined) return NextResponse.json({ error: 'Ícone inválido. Use um nome como "mdi:church" ou uma URL https.' }, { status: 400 })
    data.icone = ic
  }
  if (typeof ativo === 'boolean') data.ativo = ativo
  if (typeof ordem === 'number' && Number.isFinite(ordem)) data.ordem = Math.trunc(ordem)

  try {
    return NextResponse.json(await prisma.linkPagina.update({ where: { id }, data, select: SELECT }))
  } catch {
    return NextResponse.json({ error: 'Link não encontrado.' }, { status: 404 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Params }) {
  const auth = await requirePermissao(req, 'links')
  if (!auth.ok) return auth.response
  const { id } = await params
  if (!isValidCuid(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })
  try {
    await prisma.linkPagina.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Link não encontrado.' }, { status: 404 })
  }
}
