import { NextRequest, NextResponse } from 'next/server'
import { requirePermissao } from '@/lib/apiAuth'
import { prisma } from '@/lib/prisma'
import { isValidCuid } from '@/lib/validators'

type Params = Promise<{ id: string; iid: string }>

export async function DELETE(req: NextRequest, { params }: { params: Params }) {
  const auth = await requirePermissao(req, 'inscricoes')
  if (!auth.ok) return auth.response
  const { id, iid } = await params
  if (!isValidCuid(id) || !isValidCuid(iid)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })
  // A inscrição precisa pertencer ao evento da URL
  try {
    const { count } = await prisma.inscricao.deleteMany({ where: { id: iid, eventoId: id } })
    if (!count) return NextResponse.json({ error: 'Inscrição não encontrada.' }, { status: 404 })
    return NextResponse.json({ ok: true })
  } catch { return NextResponse.json({ error: 'Inscrição não encontrada.' }, { status: 404 }) }
}
