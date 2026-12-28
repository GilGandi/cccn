'use client'
import { useState } from 'react'

const botao = 'inline-flex items-center gap-2 rounded-full border border-white/[0.12] px-4 py-2 font-body text-[0.75rem] text-[#c9c5be] transition-colors hover:border-[#c8b99a]/60 hover:text-[#c8b99a]'

export default function Compartilhar({ url, titulo }: { url: string; titulo: string }) {
  const [copiado, setCopiado] = useState(false)
  const copiar = async () => {
    try { await navigator.clipboard.writeText(url); setCopiado(true); setTimeout(() => setCopiado(false), 2500) }
    catch { window.prompt('Copie o link:', url) }
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="font-body text-[0.75rem] uppercase tracking-[0.16em] text-[#888480]">Compartilhar</span>
      <a className={botao} href={`https://wa.me/?text=${encodeURIComponent(`${titulo} ${url}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <a className={botao} href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Facebook</a>
      <button type="button" className={botao} onClick={copiar} aria-live="polite">{copiado ? 'Link copiado ✓' : 'Copiar link'}</button>
    </div>
  )
}
