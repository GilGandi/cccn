'use client'
import { useEffect, useRef, useState } from 'react'
import { EMBED_CABECALHO, EMBED_PROPORCAO_VERTICAL, INSTAGRAM_ORIGIN, alturaDoEmbed, midiaRecortavel } from '@/lib/instagramEmbed'

// Mostra a capa inteira do post e, quando dá, troca pelo player do Instagram recortado
// exatamente na mídia (sem cabeçalho nem a barra "Ver mais no Instagram").
// - Vídeo vertical: toca aqui mesmo.
// - Outros formatos: o Instagram põe a barra em cima do vídeo; fica a capa, que abre o post.
// - Capa indisponível e mídia não recortável: embed oficial completo.
export default function InstagramEmbed({ postUrl, href, title }: { postUrl: string; href: string; title: string }) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const capaRef = useRef<HTMLImageElement>(null)
  const [montado, setMontado] = useState(false)
  const [medida, setMedida] = useState<{ altura: number; recortavel: boolean } | null>(null)
  const [semCapa, setSemCapa] = useState(false)
  const [proporcao, setProporcao] = useState(16 / 9) // altura / largura da capa

  const lerCapa = (img: HTMLImageElement) => {
    if (img.naturalWidth) setProporcao(Math.min(16 / 9, img.naturalHeight / img.naturalWidth))
    else setSemCapa(true)
  }

  useEffect(() => {
    const aoReceber = (e: MessageEvent) => {
      const iframe = iframeRef.current
      if (!iframe || e.origin !== INSTAGRAM_ORIGIN || e.source !== iframe.contentWindow) return
      const altura = alturaDoEmbed(e.data)
      if (altura) setMedida({ altura, recortavel: midiaRecortavel(altura, iframe.offsetWidth) })
    }
    window.addEventListener('message', aoReceber)
    // A capa pode ter carregado (ou falhado) antes da hidratação.
    if (capaRef.current?.complete) lerCapa(capaRef.current)
    // O iframe só entra depois do listener, para não perder a primeira medida.
    setMontado(true)
    return () => window.removeEventListener('message', aoReceber)
  }, [])

  const recortado = medida?.recortavel ?? false
  const completo = semCapa && medida !== null && !recortado
  // Largura que faz a mídia do embed cobrir a moldura, com 1% de sobra contra arredondamento.
  const larguraIframe = Math.max(100, (proporcao / EMBED_PROPORCAO_VERTICAL) * 100) * 1.01

  return (
    <div className="flex w-full justify-center bg-gradient-to-b from-[#111] to-[#0a0a0a] px-6 pb-4 pt-6">
      <div
        className="relative w-full max-w-[300px] overflow-hidden rounded-xl bg-black shadow-[0_12px_40px_rgba(0,0,0,0.6)] ring-1 ring-[#c8b99a]/25"
        style={{ containerType: 'inline-size', ...(completo ? { height: medida.altura } : { aspectRatio: `1 / ${proporcao}` }) }}
      >
        {!recortado && !completo && (
          <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Abrir no Instagram: ${title}`} className="group absolute inset-0 z-10 block">
            {!semCapa && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                ref={capaRef}
                src={`${postUrl}media/?size=l`}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                onLoad={e => lerCapa(e.currentTarget)}
                onError={() => setSemCapa(true)}
                className="h-full w-full object-cover"
              />
            )}
            <svg aria-hidden="true" viewBox="0 0 24 24" className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 fill-white/90 drop-shadow-lg transition-transform group-hover:scale-110">
              <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" />
            </svg>
          </a>
        )}
        {montado && (
          <iframe
            ref={iframeRef}
            src={`${postUrl}embed/`}
            title={`Publicação do Instagram: ${title}`}
            className={`absolute max-w-none border-0 ${recortado || completo ? '' : 'invisible'}`}
            style={completo
              ? { inset: 0, width: '100%', height: '100%' }
              : {
                  width: `${larguraIframe}cqw`,
                  height: `calc(${larguraIframe * EMBED_PROPORCAO_VERTICAL}cqw + ${EMBED_CABECALHO}px)`,
                  left: `${(100 - larguraIframe) / 2}cqw`,
                  top: -(EMBED_CABECALHO + 1),
                }}
            loading="lazy"
            scrolling="no"
            allow="encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        )}
      </div>
    </div>
  )
}
