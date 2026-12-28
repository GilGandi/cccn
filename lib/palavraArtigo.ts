import { prisma } from '@/lib/prisma'
import { IMAGEM_SRC, slugify } from '@/lib/artigo'
import { ARTIGO_MAX, cleanArtigo } from '@/lib/richtext'
import { isValidMediaUrl } from '@/lib/validators'

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '') || null

type Campos = { tipo: 'artigo'; resumo: string | null; conteudo: string | null; capaUrl: string | null; categoria: string | null }

/** Valida e normaliza os campos que só os artigos têm. */
export function camposDoArtigo(body: Record<string, unknown>): { ok: true; data: Campos } | { ok: false; error: string } {
  if (typeof body.conteudo === 'string' && body.conteudo.length > ARTIGO_MAX)
    return { ok: false, error: 'O texto ficou longo demais. Divida em dois artigos.' }
  const conteudo = cleanArtigo(body.conteudo)
  // Rascunho pode ficar sem texto; artigo publicado, não.
  if (!conteudo && body.publicado !== false) return { ok: false, error: 'Escreva o texto antes de publicar.' }

  const capaUrl = texto(body.capaUrl, 500)
  if (capaUrl && !IMAGEM_SRC.test(capaUrl) && !isValidMediaUrl(capaUrl)) return { ok: false, error: 'Imagem de capa inválida.' }

  return { ok: true, data: { tipo: 'artigo', resumo: texto(body.resumo, 300), conteudo, capaUrl, categoria: texto(body.categoria, 40) } }
}

/** Endereço livre para um artigo novo: "titulo", "titulo-2", "titulo-3"… */
export async function slugLivre(titulo: string): Promise<string> {
  const base = slugify(titulo)
  for (let n = 1; n <= 20; n++) {
    const slug = n === 1 ? base : `${base}-${n}`
    if (!(await prisma.palavra.findUnique({ where: { slug }, select: { id: true } }))) return slug
  }
  return `${base}-${Date.now()}`
}
