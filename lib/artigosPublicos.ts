import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { minutosDeLeitura, resumir } from '@/lib/artigo'
import { richToText } from '@/lib/richtext'

export type ArtigoCartao = {
  id: string; slug: string; titulo: string; resumo: string; capaUrl: string | null
  categoria: string | null; pregador: string | null; data: Date; minutos: number
}

/** Artigos publicados, do mais novo ao mais antigo, prontos para os cartões da listagem. */
export async function artigosPublicados(take: number, filtro: Prisma.PalavraWhereInput = {}): Promise<ArtigoCartao[]> {
  const lista = await prisma.palavra.findMany({
    where: { publicado: true, tipo: 'artigo', slug: { not: null }, ...filtro },
    orderBy: [{ data: 'desc' }, { createdAt: 'desc' }],
    take,
  })
  return lista.map(p => {
    const texto = richToText(p.conteudo)
    return {
      id: p.id, slug: p.slug!, titulo: p.titulo, resumo: p.resumo || resumir(texto), capaUrl: p.capaUrl,
      categoria: p.categoria, pregador: p.pregador, data: p.data, minutos: minutosDeLeitura(texto),
    }
  })
}
