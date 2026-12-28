// Regras dos artigos (postagens de blog) da seção Palavras. Sem dependências: serve ao navegador e ao servidor.

/** Endereço de uma imagem enviada pelo painel. */
export const IMAGEM_SRC = /^\/api\/palavras\/imagens\/c[a-z0-9]{24}$/

export function slugify(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-+|-+$/g, '') || 'artigo'
}

/** Ids das imagens usadas em um artigo (texto e capa). */
export function idsDeImagens(...campos: (string | null | undefined)[]): string[] {
  const ids = campos.flatMap(c => [...(c ?? '').matchAll(/\/api\/palavras\/imagens\/(c[a-z0-9]{24})/g)].map(m => m[1]))
  return [...new Set(ids)]
}

/** Minutos de leitura, a 200 palavras por minuto (mínimo 1). */
export function minutosDeLeitura(texto: string): number {
  return Math.max(1, Math.round(texto.split(/\s+/).filter(Boolean).length / 200))
}

/** Começo do texto, cortado em palavra inteira. */
export function resumir(texto: string, max = 180): string {
  const t = texto.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  return t.slice(0, max).replace(/\s+\S*$/, '').replace(/[.,;:!?\s]+$/, '') + '…'
}

export function dataExtenso(d: Date | string): string {
  return new Date(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}
