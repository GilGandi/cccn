import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { isValidCuid } from '@/lib/validators'

type Params = Promise<{ id: string }>

export async function GET(_req: Request, { params }: { params: Params }) {
  const { id } = await params
  if (!isValidCuid(id)) return new NextResponse(null, { status: 404 })
  const foto = await prisma.historiaFoto.findUnique({ where: { id }, select: { mime: true, dados: true } })
  if (!foto) return new NextResponse(null, { status: 404 })
  return new NextResponse(new Uint8Array(foto.dados), {
    headers: {
      'Content-Type': foto.mime,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
