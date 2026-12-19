import { prisma } from '@/lib/prisma'
import { normalizarNome } from '@/lib/domain/rules'

interface CreateData {
  nome: string
  sexo?: string | null
  idade?: number | null
  logradouro?: string | null
  numero?: string | null
  bairro?: string | null
  cidade?: string | null
  estado?: string | null
}

interface UpdateData {
  nome?: string
  sexo?: string | null
  idade?: number | null
  logradouro?: string | null
  numero?: string | null
  bairro?: string | null
  cidade?: string | null
  estado?: string | null
}

export const participanteRepository = {
  async search(q: string, take = 50) {
    return prisma.participante.findMany({
      where: { nome: { contains: q, mode: 'insensitive' } },
      orderBy: { nome: 'asc' },
      take,
      include: { _count: { select: { inscricoes: true } } },
    })
  },

  async searchPublic(q: string) {
    return prisma.participante.findMany({
      where: { nome: { contains: q, mode: 'insensitive' } },
      select: { id: true, nome: true },
      orderBy: { nome: 'asc' },
      take: 8,
    })
  },

  async findById(id: string) {
    return prisma.participante.findUnique({
      where: { id },
      include: { inscricoes: { include: { evento: { select: { titulo: true, slug: true, dataEncerramento: true } } } } },
    })
  },

  /**
   * Procura pelo nome normalizado (sem acento, caixa e espaços extras) em TODOS os participantes,
   * em lotes ordenados por id: antes só os 500 primeiros (sem ordem fixa) eram comparados.
   */
  async findByNomeApenas(nomeNorm: string) {
    const LOTE = 1000
    let cursor: string | undefined
    for (;;) {
      const lote = await prisma.participante.findMany({
        select: { id: true, nome: true },
        orderBy: { id: 'asc' },
        take: LOTE,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      })
      const achado = lote.find(p => normalizarNome(p.nome) === nomeNorm)
      if (achado) return achado
      if (lote.length < LOTE) return null
      cursor = lote[lote.length - 1].id
    }
  },

  async create(data: CreateData) {
    return prisma.participante.create({ data })
  },

  async update(id: string, data: UpdateData) {
    return prisma.participante.update({ where: { id }, data })
  },

  async delete(id: string) {
    return prisma.participante.delete({ where: { id } })
  },
}
