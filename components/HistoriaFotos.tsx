'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { createPortal } from 'react-dom'
import { safeImageSrc } from '@/lib/safeUrl'

export type FotoHistoria = { src: string; legenda?: string; ano?: string | number }

/** Grade de fotos da história; ao clicar, a foto abre ampliada na mesma página (com setas, Esc e deslize). */
export default function HistoriaFotos({ fotos }: { fotos: FotoHistoria[] }) {
  const [aberta, setAberta] = useState<number | null>(null)
  const gatilho = useRef<HTMLElement | null>(null)
  const fecharRef = useRef<HTMLButtonElement>(null)
  const toqueX = useRef<number | null>(null)

  const total = fotos.length
  const fechar = useCallback(() => setAberta(null), [])
  const ir = useCallback((d: number) => setAberta(i => (i === null ? i : (i + d + total) % total)), [total])

  useEffect(() => {
    if (aberta === null) return
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    fecharRef.current?.focus()
    const aoTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar()
      else if (e.key === 'ArrowRight') ir(1)
      else if (e.key === 'ArrowLeft') ir(-1)
    }
    window.addEventListener('keydown', aoTecla)
    return () => {
      document.body.style.overflow = overflowAnterior
      window.removeEventListener('keydown', aoTecla)
      gatilho.current?.focus()
    }
  }, [aberta === null, fechar, ir]) // eslint-disable-line react-hooks/exhaustive-deps

  const atual = aberta !== null ? fotos[aberta] : null
  const atualSrc = atual ? safeImageSrc(atual.src) : null

  const botaoSeta = 'absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c8b99a] sm:h-12 sm:w-12'

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {fotos.map((f, i) => {
          const src = safeImageSrc(f.src)
          return (
            <figure key={i}>
              <button
                type="button"
                disabled={!src}
                onClick={e => { gatilho.current = e.currentTarget; setAberta(i) }}
                aria-label={`Ampliar foto${f.legenda ? `: ${f.legenda}` : ` ${i + 1}`}`}
                className="group relative block w-full aspect-[4/3] rounded-lg overflow-hidden bg-[#111] border border-white/[0.06] cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c8b99a]"
              >
                {src ? (
                  <Image src={src} alt={f.legenda ?? 'Foto da história da igreja'} fill sizes="(min-width:1024px) 25vw, (min-width:768px) 33vw, 50vw" className="object-cover transition-transform duration-300 group-hover:scale-[1.03]" unoptimized />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-[#c8b99a]/40">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="m21 16-5-5-8 8" /></svg>
                  </div>
                )}
              </button>
              {(f.legenda || f.ano) && (
                <figcaption className="font-body text-[0.75rem] text-[#888480] mt-2">
                  {f.ano && <span className="text-[#c8b99a] mr-1.5">{f.ano}</span>}{f.legenda}
                </figcaption>
              )}
            </figure>
          )
        })}
      </div>

      {/* Portal: o ScrollReveal aplica transform, o que prenderia um elemento fixed dentro dele */}
      {atual && atualSrc && aberta !== null && createPortal(
        <div
          role="dialog" aria-modal="true" aria-label="Foto ampliada"
          className="fixed inset-0 z-[100] flex flex-col bg-black/95"
          onClick={fechar}
          onTouchStart={e => { toqueX.current = e.touches[0].clientX }}
          onTouchEnd={e => {
            if (toqueX.current === null) return
            const dx = e.changedTouches[0].clientX - toqueX.current
            toqueX.current = null
            if (Math.abs(dx) > 50 && total > 1) ir(dx < 0 ? 1 : -1)
          }}
        >
          <header className="flex shrink-0 items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <span className="font-body text-xs text-[#aaa]" aria-live="polite">{aberta + 1} / {total}</span>
            <button ref={fecharRef} type="button" onClick={e => { e.stopPropagation(); fechar() }} aria-label="Fechar foto" className="shrink-0 rounded-full border border-white/20 px-3 py-2 text-sm text-white transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c8b99a]">Fechar <span aria-hidden="true">×</span></button>
          </header>
          <div className="relative min-h-0 flex-1">
            <Image key={atualSrc} src={atualSrc} alt={atual.legenda ?? `Foto ${aberta + 1} da história da igreja`} fill sizes="100vw" className="object-contain px-2 sm:px-16" unoptimized priority />
            {total > 1 && (
              <>
                <button type="button" onClick={e => { e.stopPropagation(); ir(-1) }} aria-label="Foto anterior" className={`${botaoSeta} left-2 sm:left-4`}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 5-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                <button type="button" onClick={e => { e.stopPropagation(); ir(1) }} aria-label="Próxima foto" className={`${botaoSeta} right-2 sm:right-4`}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 5 7 7-7 7" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              </>
            )}
          </div>
          {(atual.legenda || atual.ano) && (
            <p className="shrink-0 px-4 py-3 text-center font-body text-sm text-[#f0ede8] sm:px-6" onClick={e => e.stopPropagation()}>
              {atual.ano && <span className="text-[#c8b99a] mr-2">{atual.ano}</span>}{atual.legenda}
            </p>
          )}
        </div>,
        document.body,
      )}
    </>
  )
}
