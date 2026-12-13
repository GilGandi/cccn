// Legibilidade de cores de categoria sobre o fundo escuro do site.
const FUNDO = '#0a0a0a'

function rgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const hex = (c: [number, number, number]) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')

function lum([r, g, b]: [number, number, number]): number {
  const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4) }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

export function contraste(a: string, b: string): number {
  const ca = rgb(a), cb = rgb(b)
  if (!ca || !cb) return 21
  const [l1, l2] = [lum(ca), lum(cb)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

/** Clareia a cor (misturando com branco) até ter contraste mínimo com o fundo escuro. Cores já legíveis não mudam. */
export function corLegivel(cor: string, minimo = 7, fundo = FUNDO): string {
  const c = rgb(cor)
  if (!c) return cor
  let atual = c
  for (let t = 0; t <= 1.0001 && contraste(hex(atual), fundo) < minimo; t += 0.05)
    atual = [c[0] + (255 - c[0]) * t, c[1] + (255 - c[1]) * t, c[2] + (255 - c[2]) * t]
  return hex(atual)
}

/** Texto (preto ou branco) com melhor contraste sobre um fundo da cor dada. */
export function textoSobre(cor: string): string {
  return contraste('#0a0a0a', cor) >= contraste('#ffffff', cor) ? '#0a0a0a' : '#ffffff'
}
