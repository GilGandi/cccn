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
  return looksLikeHtml(v) ? v : plainToHtml(v)
}
