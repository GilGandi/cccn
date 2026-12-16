// Utilitários de texto rico seguros para o navegador (sem dependências).

/** Fontes disponíveis no editor (já carregadas via next/font no layout). */
export const RICH_FONTS = [
  { label: 'Padrão do site', value: '' },
  { label: 'Playfair (títulos)', value: 'var(--font-playfair), serif' },
  { label: 'DM Sans', value: 'var(--font-dm), sans-serif' },
  { label: 'Inter', value: 'var(--font-inter), sans-serif' },
  { label: 'Arimo', value: 'var(--font-arimo), sans-serif' },
] as const

export const RICH_SIZES = [
  { label: 'Pequeno', value: '0.85em' },
  { label: 'Normal', value: '' },
  { label: 'Grande', value: '1.25em' },
  { label: 'Muito grande', value: '1.6em' },
] as const

/** Paleta pensada para o fundo escuro do site. */
export const RICH_COLORS = [
  '#f0ede8', '#c8b99a', '#888480', '#e6b800', '#ff8a65',
  '#ef5350', '#f48fb1', '#b39ddb', '#4fc3f7', '#66bb6a',
] as const

export const EMOJIS = [
  '🙏','✝️','❤️','🕊️','🔥','✨','📖','🎶','🎵','🙌','🙂','😊','😍','🥰','😇','🤗',
  '👏','👍','💪','🌟','⭐','🌿','🌱','🌹','🌻','☀️','🌈','🌙','🎉','🎊','🎁','🎂',
  '📅','⏰','📍','📞','💬','📢','🔔','🏠','⛪','🍞','🍷','🕯️','👨‍👩‍👧‍👦','👶','🧒','👫',
  '🤝','💛','💙','💜','💚','🧡','🤍','➕','➡️','✅','❗','❓','🙋','🎤','🎸','🥁',
]

const TAG_RE = /<\/?(p|br|h[1-6]|ul|ol|li|strong|b|em|i|u|s|span|a|blockquote|div)(\s[^>]*)?\/?>/i

export function looksLikeHtml(v: string): boolean {
  return TAG_RE.test(v)
}

export function escapeHtml(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Converte texto simples (legado) em HTML preservando parágrafos e quebras de linha. */
export function plainToHtml(v: string): string {
  return v
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map(p => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

/** Valor (texto simples ou HTML) → HTML para alimentar o editor. */
export function toEditorHtml(v: string | null | undefined): string {
  if (!v) return ''
  return looksLikeHtml(v) ? semCoresIlegiveis(v) : plainToHtml(v)
}

/** Fundo do site (--black). Cores de texto são avaliadas contra ele. */
const FUNDO_LUMINANCIA = 0.003

function luminancia(r: number, g: number, b: number): number {
  const c = [r, g, b].map(v => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

function parseCor(cor: string): [number, number, number] | null {
  const v = cor.trim().toLowerCase()
  if (v === 'black' || v === 'windowtext') return [0, 0, 0]
  let m = v.match(/^#([0-9a-f]{3,8})$/)
  if (m) {
    let h = m[1]
    if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split('').map(x => x + x).join('')
    if (h.length !== 6 && h.length !== 8) return null
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
  }
  m = v.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/)
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])]
  return null
}

/**
 * true quando a cor some no fundo escuro do site (contraste abaixo de 4,5:1, o mínimo do WCAG
 * para texto). É o caso do preto que vem junto ao colar texto do Word ou do Google Docs.
 */
export function corIlegivel(cor: string): boolean {
  const rgb = parseCor(cor)
  if (!rgb) return false
  return (luminancia(...rgb) + 0.05) / (FUNDO_LUMINANCIA + 0.05) < 4.5
}

/**
 * Tira de atributos style as cores de texto ilegíveis no fundo escuro, para que o texto
 * volte à cor padrão do site (branca). As demais propriedades ficam como estão.
 */
export function semCoresIlegiveis(html: string): string {
  return html.replace(/\sstyle="([^"]*)"/gi, (todo, estilo: string) => {
    const decl = estilo.split(';').map(d => d.trim()).filter(Boolean)
    const ficam = decl.filter(d => {
      const i = d.indexOf(':')
      if (i < 0) return true
      return !(d.slice(0, i).trim().toLowerCase() === 'color' && corIlegivel(d.slice(i + 1)))
    })
    if (ficam.length === decl.length) return todo
    return ficam.length ? ` style="${ficam.join(';')}"` : ''
  })
}
