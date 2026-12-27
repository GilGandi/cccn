export const INSTAGRAM_ORIGIN = 'https://www.instagram.com'

/** Medidas fixas (px) do embed oficial: cabeçalho e tudo que vem abaixo da mídia. */
export const EMBED_CABECALHO = 54
const EMBED_RODAPE = 154

/** O Instagram limita a mídia vertical do embed a 4:5 (altura = 1,25 × largura). */
export const EMBED_PROPORCAO_VERTICAL = 1.25

/**
 * Lê a altura enviada pelo embed oficial do Instagram via postMessage
 * (`{"type":"MEASURE","details":{"height":N}}`, como texto JSON ou objeto).
 * Devolve null para qualquer outra mensagem ou altura fora do razoável.
 */
export function alturaDoEmbed(data: unknown): number | null {
  let msg: any = data
  if (typeof data === 'string') {
    try { msg = JSON.parse(data) } catch { return null }
  }
  if (msg?.type !== 'MEASURE') return null
  const altura = msg.details?.height
  if (typeof altura !== 'number' || !Number.isFinite(altura) || altura < 100 || altura > 3000) return null
  return Math.ceil(altura)
}

/**
 * Diz se dá para mostrar só a mídia do embed. Na mídia vertical, a barra "Ver mais no
 * Instagram" fica logo abaixo dela e sai no recorte. Nas demais (ex.: vídeo horizontal com
 * capa vertical), o Instagram desenha a barra por cima do vídeo e nenhum recorte resolve.
 */
export function midiaRecortavel(altura: number, largura: number): boolean {
  if (largura <= 0) return false
  // Folga para posts sem a linha de curtidas (~24px a menos no rodapé).
  return (altura - EMBED_CABECALHO - EMBED_RODAPE) / largura > 1.1
}
