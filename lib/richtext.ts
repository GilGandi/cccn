import sanitizeHtml from 'sanitize-html'
import { looksLikeHtml, plainToHtml } from './richtext-shared'

/** Limite (em caracteres de HTML) dos campos com formatação. */
export const RICH_MAX = 20000

const HEX = /^#[0-9a-f]{3,8}$/i
const RGB = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*[\d.]+\s*)?\)$/i
const FONT = /^var\(--font-(playfair|dm|inter|arimo)\)(\s*,\s*[a-z-]+)?$/i
const SIZE = /^(0?\.[5-9]\d?|[12](\.\d{1,2})?|3)(em|rem)$/
const ALIGN = /^(left|center|right|justify)$/

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'a', 'span'],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
    p: ['style'], h2: ['style'], h3: ['style'], li: ['style'], blockquote: ['style'], span: ['style'],
  },
  allowedStyles: {
    '*': {
      color: [HEX, RGB],
      'font-family': [FONT],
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

/** Texto simples (legado) ou HTML → HTML seguro para exibir. */
export function toSafeHtml(v: string | null | undefined): string {
  if (!v) return ''
  const html = looksLikeHtml(v) ? v : plainToHtml(v)
  return sanitizeHtml(html, OPTIONS)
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
  let html = sanitizeHtml(v, OPTIONS)
  if (html.length > max) html = sanitizeHtml(html.slice(0, max), OPTIONS)
  return richToText(html) ? html : null
}
