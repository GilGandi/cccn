import sanitizeHtml from 'sanitize-html'
import { looksLikeHtml, plainToHtml, semCoresIlegiveis } from './richtext-shared'
import { IMAGEM_SRC } from './artigo'

/** Limite (em caracteres de HTML) dos campos com formatação. */
export const RICH_MAX = 20000
/** Limite do texto dos artigos (o corpo da requisição aceita até 100 KB). */
export const ARTIGO_MAX = 80000

const HEX = /^#[0-9a-f]{3,8}$/i
const RGB = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*[\d.]+\s*)?\)$/i
const SIZE = /^(0?\.[5-9]\d?|[12](\.\d{1,2})?|3)(em|rem)$/
const ALIGN = /^(left|center|right|justify)$/

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'a', 'span'],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
    p: ['style'], h2: ['style'], h3: ['style'], li: ['style'], blockquote: ['style'], span: ['style'],
  },
  // Sem font-family de propósito: a fonte é uma só, definida em Configurações > Aparência.
  // Fontes escolhidas em textos antigos são descartadas aqui, na exibição e ao gravar.
  allowedStyles: {
    '*': {
      color: [HEX, RGB],
      'font-size': [SIZE],
      'text-align': [ALIGN],
    },
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: { href: attribs.href ?? '', target: '_blank', rel: 'noopener noreferrer nofollow' },
    }),
  },
}

/** Artigos aceitam também linha divisória e imagens, estas só as enviadas pelo painel. */
const OPTIONS_ARTIGO: sanitizeHtml.IOptions = {
  ...OPTIONS,
  allowedTags: [...(OPTIONS.allowedTags as string[]), 'hr', 'img'],
  allowedAttributes: { ...(OPTIONS.allowedAttributes as Record<string, string[]>), img: ['src', 'alt'] },
  exclusiveFilter: f => f.tag === 'img' && !IMAGEM_SRC.test(f.attribs.src ?? ''),
}

/** Sanitiza e descarta cores de texto que sumiriam no fundo escuro (ex.: preto colado do Word). */
function sanitizar(html: string, options = OPTIONS): string {
  return semCoresIlegiveis(sanitizeHtml(html, options))
}

/**
 * Quebra de linha (Shift+Enter) dentro de um parágrafo vira um novo parágrafo na exibição,
 * para que recuo e espaçamento valham também nesses casos. Quebras seguidas contam como uma só;
 * parágrafos sem <br> (inclusive os vazios do editor) ficam como estão. Só mexe na exibição:
 * o que está gravado no banco não muda.
 */
export function quebrasEmParagrafos(html: string): string {
  // Linhas em branco do editor (parágrafos vazios) e <br> sobrando no fim de títulos são removidos na
  // exibição: o espaço entre parágrafos agora é automático e o vazio extra deixava buracos irregulares.
  html = html
    .replace(/<p(?:\s[^>]*)?>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, '')
    .replace(/(?:<br\s*\/?>\s*)+(<\/h[23]>)/gi, '$1')
  return html.replace(/<p(\s[^>]*)?>([\s\S]*?)<\/p>/g, (todo, attrs = '', miolo: string) => {
    if (!/<br\s*\/?>/i.test(miolo)) return todo
    const partes = miolo.split(/(?:<br\s*\/?>\s*)+/i).map(p => p.trim()).filter(Boolean)
    return partes.length ? partes.map(p => `<p${attrs}>${p}</p>`).join('') : todo
  })
}

/** Acima disso (em caracteres), um "título" é na verdade um parágrafo. */
const TITULO_MAX = 200

/**
 * Texto corrido marcado por engano como Título/Subtítulo (com linha em branco no meio ou longo demais)
 * volta a parágrafo na exibição, para não destoar dos outros textos. Títulos de verdade não mudam.
 */
export function titulosLongosEmParagrafos(html: string): string {
  return html.replace(/<(h[23])(\s[^>]*)?>([\s\S]*?)<\/\1>/gi, (todo, _tag, attrs = '', miolo: string) => {
    const linhaEmBranco = /\S\s*<br\s*\/?>(?:\s|&nbsp;|<\/?span[^>]*>)*<br\s*\/?>(?:\s|&nbsp;|<[^>]*>)*[^\s<]/i.test(miolo)
    return linhaEmBranco || richToText(miolo).length > TITULO_MAX ? `<p${attrs}>${miolo}</p>` : todo
  })
}

/** Texto simples (legado) ou HTML → HTML seguro para exibir. */
export function toSafeHtml(v: string | null | undefined): string {
  if (!v) return ''
  const html = looksLikeHtml(v) ? v : plainToHtml(v)
  return quebrasEmParagrafos(titulosLongosEmParagrafos(sanitizar(html)))
}

/** Texto de artigo → HTML seguro para exibir. O texto alternativo da imagem também vira legenda. */
export function toSafeArticleHtml(v: string | null | undefined): string {
  if (!v) return ''
  const html = sanitizar(looksLikeHtml(v) ? v : plainToHtml(v), OPTIONS_ARTIGO)
  return quebrasEmParagrafos(titulosLongosEmParagrafos(html)).replace(/<img src="([^"]*)"(?: alt="([^"]*)")?\s*\/?>/g,
    (_t, src: string, alt = '') => `<figure><img src="${src}" alt="${alt}" loading="lazy" decoding="async" />${alt ? `<figcaption>${alt}</figcaption>` : ''}</figure>`)
}

/** HTML → texto simples (para .ics, push, e-mail etc.). Aceita texto simples. */
export function richToText(v: string | null | undefined): string {
  if (!v) return ''
  if (!looksLikeHtml(v)) return v.trim()
  const withBreaks = v.replace(/<\/(p|h[1-6]|li|blockquote)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n')
  const text = sanitizeHtml(withBreaks, { allowedTags: [], allowedAttributes: {} })
  return text
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n').trim()
}

/**
 * Prepara um campo rico para gravar: sanitiza, limita o tamanho sem quebrar tags
 * e devolve null quando o conteúdo está vazio. Texto simples é mantido como está.
 */
export function cleanRich(v: unknown, max = RICH_MAX): string | null {
  if (typeof v !== 'string') return null
  if (!looksLikeHtml(v)) return v.trim().slice(0, max) || null
  let html = sanitizar(v)
  if (html.length > max) html = sanitizar(html.slice(0, max))
  return richToText(html) ? html : null
}

/** Prepara o texto de um artigo para gravar. Quem chama confere ARTIGO_MAX antes: artigo não é cortado em silêncio. */
export function cleanArtigo(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const html = sanitizar(looksLikeHtml(v) ? v : plainToHtml(v), OPTIONS_ARTIGO)
  return richToText(html) || /<img /.test(html) ? html : null
}
