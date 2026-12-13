'use client'
import { useState } from 'react'

export default function InstagramEmbed({ embedUrl, href, title }: { embedUrl: string; href: string; title: string }) {
  const [ativo, setAtivo] = useState(false)

  return (
    <div className="relative flex w-full justify-center bg-gradient-to-b from-[#161412] to-[#0d0c0b] px-4 py-6 sm:px-6">
      {ativo ? (
        <div className="w-full max-w-[380px] overflow-hidden rounded-2xl border border-white/10 bg-white shadow-[0_10px_40px_rgba(0,0,0,0.5)]" style={{ aspectRatio: '380 / 780' }}>
          <iframe
            src={embedUrl}
            title={`Publicação do Instagram: ${title}`}
            className="h-full w-full border-0"
            allow="encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      ) : (
        <div className="flex w-full max-w-[380px] flex-col items-center justify-center gap-5 rounded-2xl border border-[#c8b99a]/20 bg-[#0a0a0a]/60 px-6 text-center" style={{ aspectRatio: '380 / 480' }}>
          <span className="font-body text-[0.62rem] uppercase tracking-[0.3em] text-[#c8b99a]">Instagram</span>
          <p className="font-display text-[1.15rem] leading-snug text-[#f0ede8] line-clamp-3">{title}</p>
          <button
            type="button"
            onClick={() => setAtivo(true)}
            className="inline-flex items-center gap-2 rounded-full border border-[#c8b99a] px-6 py-3 font-body text-[0.68rem] uppercase tracking-widest text-[#c8b99a] transition-colors hover:bg-[#c8b99a] hover:text-[#0a0a0a]"
          >
            <span aria-hidden="true">▶</span> Reproduzir aqui
          </button>
          <a href={href} target="_blank" rel="noopener noreferrer" className="font-body text-[0.65rem] uppercase tracking-widest text-[#888480] transition-colors hover:text-[#f0ede8]">
            Abrir no Instagram ↗
          </a>
        </div>
      )}
    </div>
  )
}
