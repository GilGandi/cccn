// Mostra o vídeo do Instagram direto, recortando cabeçalho/rodapé do embed oficial.
// O iframe é ampliado e deslocado dentro de uma moldura 9:16 com overflow oculto.
export default function InstagramEmbed({ embedUrl, href, title }: { embedUrl: string; href: string; title: string }) {
  return (
    <div className="relative flex w-full flex-col items-center gap-3 bg-gradient-to-b from-[#1a1713] to-[#0d0c0b] px-6 pb-4 pt-6">
      <div
        className="relative w-full max-w-[300px] overflow-hidden rounded-2xl bg-black shadow-[0_12px_40px_rgba(0,0,0,0.6)] ring-1 ring-[#c8b99a]/25"
        style={{ aspectRatio: '100 / 147', containerType: 'inline-size' }}
      >
        <iframe
          src={embedUrl}
          title={`Publicação do Instagram: ${title}`}
          className="absolute border-0 bg-black"
          style={{ width: '144cqw', height: '175cqw', left: '-22cqw', top: '-21.5cqw' }}
          loading="lazy"
          scrolling="no"
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
        {/* Esconde a faixa branca "Ver mais no Instagram" do embed */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 backdrop-blur-xl"
          style={{
            top: '67%',
            height: '18%',
            background: 'rgba(0,0,0,0.55)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 30%, #000 70%, transparent)',
            maskImage: 'linear-gradient(to bottom, transparent, #000 30%, #000 70%, transparent)',
          }}
        />
      </div>
      <a href={href} target="_blank" rel="noopener noreferrer" className="font-body text-[0.62rem] uppercase tracking-widest text-[#888480] transition-colors hover:text-[#c8b99a]">
        Abrir no Instagram ↗
      </a>
    </div>
  )
}
