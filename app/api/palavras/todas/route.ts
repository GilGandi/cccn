import { NextRequest, NextResponse } from 'next/server'
import { requirePermissao } from '@/lib/apiAuth'
import { prisma } from '@/lib/prisma'

/** Lista do painel: inclui rascunhos e não traz o texto dos artigos. */
export async function GET(req: NextRequest) {
  const auth = await requirePermissao(req, 'palavras')
  if (!auth.ok) return auth.response
  const palavras = await prisma.palavra.findMany({
    omit: { conteudo: true },
    orderBy: [{ data: 'desc' }, { createdAt: 'desc' }],
    take: 500,
  })
  return NextResponse.json(palavras, { headers: { 'Cache-Control': 'no-store' } })
}
