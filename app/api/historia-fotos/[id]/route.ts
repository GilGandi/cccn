import { NextRequest, NextResponse } from 'next/server'
import { requirePermissao } from '@/lib/apiAuth'
import { parseJson } from '@/lib/parseJson'
import { prisma } from '@/lib/prisma'
import { isValidCuid } from '@/lib/validators'

type Params = Promise<{ id: string }>

export async function PATCH(req: NextRequest, { params }: { params: Params }) {
  const auth = await requirePermissao(req, 'galeria')
  if (!auth.ok) return auth.response
  const { id } = await params
  if (!isValidCuid(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })
  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const { legenda, ano, ordem } = parsed.data as Record<string, unknown>

  const data: { legenda?: string | null; ano?: string | null; ordem?: number } = {}
  if (typeof legenda === 'string') data.legenda = legenda.trim().slice(0, 200) || null
  if (typeof ano === 'string') data.ano = ano.trim().slice(0, 20) || null
  if (typeof ordem === 'number' && Number.isFinite(ordem)) data.ordem = Math.trunc(ordem)

  try {
    const foto = await prisma.historiaFoto.update({ where: { id }, data, select: { id: true, legenda: true, ano: true, ordem: true } })
    return NextResponse.json(foto)
  } catch {
    return NextResponse.json({ error: 'Foto não encontrada.' }, { status: 404 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Params }) {
  const auth = await requirePermissao(req, 'galeria')
  if (!auth.ok) return auth.response
  const { id } = await params
  if (!isValidCuid(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })
  try {
    await prisma.historiaFoto.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Foto não encontrada.' }, { status: 404 })
  }
}
