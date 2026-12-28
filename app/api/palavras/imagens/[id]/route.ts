import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { isValidCuid } from '@/lib/validators'

type Params = Promise<{ id: string }>

export async function GET(req: Request, { params }: { params: Params }) {
  const { id } = await params
  if (!isValidCuid(id)) return new NextResponse(null, { status: 404 })
  // Imagem do id nunca muda: responde 304 sem ler os bytes do banco
  const etag = `"pi-${id}"`
  if (req.headers.get('if-none-match') === etag)
    return new NextResponse(null, { status: 304, headers: { ETag: etag, 'Cache-Control': 'public, max-age=31536000, immutable' } })
  const imagem = await prisma.palavraImagem.findUnique({ where: { id }, select: { mime: true, dados: true } })
  if (!imagem) return new NextResponse(null, { status: 404 })
  return new NextResponse(new Uint8Array(imagem.dados), {
    headers: {
      'Content-Type': imagem.mime,
      ETag: etag,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
