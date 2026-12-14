// Resolução de ícones da página /links. Sem dependências: usa a API pública do Iconify (SVG por nome).

const ICONIFY = 'https://api.iconify.design'

// domínio (sem "www.") → ícone do conjunto simple-icons
const DOMINIOS: Record<string, string> = {
  'instagram.com': 'simple-icons:instagram',
  'tiktok.com': 'simple-icons:tiktok',
  'youtube.com': 'simple-icons:youtube',
  'youtu.be': 'simple-icons:youtube',
  'wa.me': 'simple-icons:whatsapp',
  'whatsapp.com': 'simple-icons:whatsapp',
  'api.whatsapp.com': 'simple-icons:whatsapp',
  'chat.whatsapp.com': 'simple-icons:whatsapp',
  'facebook.com': 'simple-icons:facebook',
  'fb.com': 'simple-icons:facebook',
  'fb.me': 'simple-icons:facebook',
  'spotify.com': 'simple-icons:spotify',
  'open.spotify.com': 'simple-icons:spotify',
  'x.com': 'simple-icons:x',
  'twitter.com': 'simple-icons:x',
  't.me': 'simple-icons:telegram',
  'telegram.org': 'simple-icons:telegram',
  'linkedin.com': 'simple-icons:linkedin',
  'deezer.com': 'simple-icons:deezer',
  'music.apple.com': 'simple-icons:applemusic',
  'podcasts.apple.com': 'simple-icons:applepodcasts',
  'soundcloud.com': 'simple-icons:soundcloud',
  'twitch.tv': 'simple-icons:twitch',
  'pinterest.com': 'simple-icons:pinterest',
  'threads.net': 'simple-icons:threads',
  'discord.gg': 'simple-icons:discord',
  'discord.com': 'simple-icons:discord',
  'drive.google.com': 'simple-icons:googledrive',
  'maps.app.goo.gl': 'simple-icons:googlemaps',
  'goo.gl': 'simple-icons:googlemaps',
  'forms.gle': 'simple-icons:googleforms',
  'docs.google.com': 'simple-icons:googledocs',
}

const NOME_ICONIFY = /^[a-z0-9]+(?:-[a-z0-9]+)*:[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Valor especial de `icone`: usa a logo do site (a mesma da splash). */
export const ICONE_LOGO = 'logo'

export type ResolvedIcon =
  | { kind: 'mask'; src: string }  // SVG monocromático, colorido pelo tema via CSS mask
  | { kind: 'img'; src: string }   // imagem HTTPS informada pelo admin
  | { kind: 'generic' }            // ícone padrão de link

export function iconifyUrl(nome: string): string | null {
  return NOME_ICONIFY.test(nome) ? `${ICONIFY}/${nome.replace(':', '/')}.svg` : null
}

/** Valida o valor salvo em `icone`: vazio (automático), nome Iconify ou URL https. */
export function normalizarIcone(v: unknown): string | null | undefined {
  if (v === null || v === '') return null
  if (typeof v !== 'string') return undefined
  const t = v.trim()
  if (t === ICONE_LOGO) return t
  if (NOME_ICONIFY.test(t.toLowerCase())) return t.toLowerCase()
  try {
    const u = new URL(t)
    if (u.protocol === 'https:' && !u.username && !u.password && t.length <= 500) return t
  } catch {}
  return undefined
}

function iconeAutomatico(url: string): string | null {
  const l = url.trim().toLowerCase()
  if (l.startsWith('mailto:')) return 'lucide:mail'
  if (l.startsWith('tel:')) return 'lucide:phone'
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '')
    if (DOMINIOS[host]) return DOMINIOS[host]
    const pai = Object.keys(DOMINIOS).find(d => host.endsWith('.' + d))
    if (pai) return DOMINIOS[pai]
  } catch {}
  return null
}

export function resolverIcone(url: string, icone?: string | null): ResolvedIcon {
  if (icone === ICONE_LOGO) return { kind: 'img', src: '/logo.png' }
  if (icone) {
    const viaNome = iconifyUrl(icone)
    if (viaNome) return { kind: 'mask', src: viaNome }
    if (icone.startsWith('https://')) return { kind: 'img', src: icone }
  }
  const auto = iconeAutomatico(url)
  const src = auto && iconifyUrl(auto)
  return src ? { kind: 'mask', src } : { kind: 'generic' }
}

/** Normaliza a URL digitada: aceita http(s), mailto e tel; sem esquema, assume https. */
export function normalizarUrlLink(v: unknown): string | null {
  if (typeof v !== 'string') return null
  let t = v.trim()
  if (!t || t.length > 1000) return null
  if (/^(mailto|tel):/i.test(t)) return t
  if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = 'https://' + t
  try {
    const u = new URL(t)
    if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.username || u.password || !u.hostname.includes('.')) return null
    return t
  } catch { return null }
}
