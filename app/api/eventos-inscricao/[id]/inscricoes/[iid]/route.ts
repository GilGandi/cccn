import { NextRequest, NextResponse } from 'next/server'
import { requirePermissao } from '@/lib/apiAuth'
import { prisma } from '@/lib/prisma'
import { isValidCuid } from '@/lib/validators'

type Params = Promise<{ id: string; iid: string }>

export async function DELETE(req: NextRequest, { params }: { params: Params }) {
  const auth = await requirePermissao(req, 'inscricoes')
  if (!auth.ok) return auth.response
  const { iid } = await params
  if (!isValidCuid(iid)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })
  try {
    await prisma.inscricao.delete({ where: { id: iid } })
    return NextResponse.json({ ok: true })
  } catch { return NextResponse.json({ error: 'Inscrição não encontrada.' }, { status: 404 }) }
}
