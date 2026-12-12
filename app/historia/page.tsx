export const revalidate = 0
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import WoodCross from '@/components/WoodCross'
import { getConfigs } from '@/lib/config'
import { prisma } from '@/lib/prisma'
import Image from 'next/image'
import { safeImageSrc } from '@/lib/safeUrl'
import ScrollReveal from '@/components/ScrollReveal'
import { capitulos } from '@/lib/historiaCapitulos'

export default async function Historia() {
  const [cfg, lideres] = await Promise.all([
    getConfigs(),
    prisma.lider.findMany({ where: { ativo: true }, orderBy: { ordem: 'asc' } }).catch(() => []),
  ])

  const paragrafos = [cfg.historia_p1, cfg.historia_p2, cfg.historia_p3].filter(Boolean)
  let usados = 0
  const itens = capitulos
    .map(c => {
      if (c.texto !== null) return { ...c, texto: c.texto }
      const t = paragrafos[usados++]
      return t ? { ...c, texto: t } : null
    })
    .filter((c): c is NonNullable<typeof c> => c !== null)

  return (
    <main className="bg-[#0a0a0a] text-[#f0ede8]">
      <Navbar />
      <div className="relative overflow-hidden pt-40 pb-16 px-6 sm:px-10 lg:px-16 max-w-[900px] mx-auto" style={{ borderBottom: 'none' }}>
        <WoodCross opacity={0.035} />
        <div className="relative z-10">
          <span className="font-body text-[0.62rem] tracking-[0.3em] uppercase text-[#c8b99a] mb-4 block">Nossa História</span>
          <h1 className="font-display font-normal leading-[1.1] text-[#f0ede8] mb-4" style={{ fontSize: 'clamp(2.5rem,5vw,4rem)' }}>
            {cfg.historia_titulo.split(' do ')[0]}<br /><em style={{ color: '#c8b99a' }}>do {cfg.historia_titulo.split(' do ').slice(1).join(' do ')}</em>
          </h1>
        </div>
      </div>

      {/* Linha do tempo */}
      <div className="relative max-w-[1100px] mx-auto px-6 sm:px-10 lg:px-16 pb-16 sm:pb-28">
        <div aria-hidden className="hidden md:block absolute left-1/2 top-0 bottom-24 w-px bg-gradient-to-b from-transparent via-[#c8b99a]/25 to-transparent" />
        <div className="flex flex-col gap-20 md:gap-32">
          {itens.map((c, i) => {
            const foto = safeImageSrc(c.foto)
            const inverso = i % 2 === 1
            return (
              <ScrollReveal key={i}>
                <section className={`grid md:grid-cols-2 gap-8 md:gap-16 items-center ${inverso ? 'md:[&>figure]:order-2' : ''}`}>
                  <figure>
                    <div className={`relative aspect-[4/5] sm:aspect-[4/3] md:aspect-[4/5] rounded-xl overflow-hidden bg-[#111] border border-white/[0.06] shadow-2xl shadow-black/40 ${inverso ? 'md:rotate-[0.8deg]' : 'md:-rotate-[0.8deg]'}`}>
                      {foto ? (
                        <Image src={foto} alt={c.legenda} fill sizes="(min-width:768px) 50vw, 100vw" className="object-cover" unoptimized />
                      ) : (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-[#c8b99a]/50">
                          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="m21 16-5-5-8 8" /></svg>
                          <span className="font-body text-[0.6rem] tracking-[0.3em] uppercase">Foto em breve</span>
                        </div>
                      )}
                    </div>
                    <figcaption className="font-body text-[0.75rem] italic text-[#888480] mt-3 px-1">{c.legenda}</figcaption>
                  </figure>
                  <div>
                    <div className="font-display text-[3rem] sm:text-[4rem] leading-none text-[#c8b99a]/80 mb-3">{c.ano}</div>
                    <h2 className="font-display font-normal text-[1.5rem] sm:text-[1.9rem] leading-[1.2] text-[#f0ede8] mb-5">{c.titulo}</h2>
                    <p className="font-body font-light text-[0.95rem] leading-[1.9] text-[#888480] max-w-[460px]">{c.texto}</p>
                  </div>
                </section>
              </ScrollReveal>
            )
          })}
        </div>
      </div>

      {/* Liderança */}
      {lideres.length > 0 && (
        <div className="max-w-[1200px] mx-auto px-6 sm:px-10 lg:px-16 py-16 sm:py-24 border-t border-white/[0.12]">
          <span className="font-body text-[0.62rem] tracking-[0.3em] uppercase text-[#c8b99a] mb-4 block">Liderança</span>
          <h2 className="font-display font-normal leading-[1.2] text-[#f0ede8] mb-12" style={{ fontSize: 'clamp(1.9rem,5vw,3.2rem)' }}>
            Quem conduz <em style={{ color: '#c8b99a' }}>nossa comunidade</em>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {lideres.map(l => (
              <div key={l.id} className="flex flex-col gap-4">
                <div className="relative h-64 rounded-xl overflow-hidden bg-[#111] border border-white/[0.06]">
                  {safeImageSrc(l.fotoUrl) ? (
                    <Image src={safeImageSrc(l.fotoUrl)!} alt={l.nome} fill className="object-cover" unoptimized />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <div className="w-24 h-24 rounded-full bg-[#c8b99a]/10 flex items-center justify-center text-[#c8b99a] font-display text-[2.5rem]">
                        {l.nome.charAt(0)}
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <div className="font-display text-[1.15rem] text-[#f0ede8]">{l.nome}</div>
                  <div className="font-body text-[0.65rem] tracking-widest uppercase text-[#c8b99a] mt-0.5 mb-2">{l.cargo}</div>
                  {l.bio && <p className="font-body font-light text-[0.85rem] text-[#888480] leading-relaxed">{l.bio}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Footer />
    </main>
  )
}
