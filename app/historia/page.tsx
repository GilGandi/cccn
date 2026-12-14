export const revalidate = 0
import type { Metadata } from 'next'
import { OG_BASE } from '@/lib/site'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import WoodCross from '@/components/WoodCross'
import { getConfigs } from '@/lib/config'
import { prisma } from '@/lib/prisma'
import Image from 'next/image'
import { safeImageSrc } from '@/lib/safeUrl'
import ScrollReveal from '@/components/ScrollReveal'
import RichText from '@/components/RichText'

export const metadata: Metadata = {
  title: 'Nossa história',
  description: 'Conheça a história da Comunidade Cristã de Campos Novos (CCCN), Ministério Apostólico do Coração de Deus, fundada em 2013 em Campos Novos – SC.',
  alternates: { canonical: '/historia' },
  openGraph: { ...OG_BASE, title: 'Nossa história — CCCN', description: 'Conheça a história da Comunidade Cristã de Campos Novos (CCCN), Ministério Apostólico do Coração de Deus, fundada em 2013 em Campos Novos – SC.', url: '/historia' },
}

export default async function Historia() {
  const [cfg, lideres, fotosDb] = await Promise.all([
    getConfigs(),
    prisma.lider.findMany({ where: { ativo: true }, orderBy: { ordem: 'asc' } }).catch(() => []),
    prisma.historiaFoto.findMany({ select: { id: true, legenda: true, ano: true }, orderBy: [{ ordem: 'asc' }, { createdAt: 'asc' }] }).catch(() => []),
  ])

  const paragrafos = [cfg.historia_p1, cfg.historia_p2, cfg.historia_p3].filter(Boolean)
  const fotos = fotosDb.map(f => ({ src: `/api/historia-fotos/${f.id}/imagem`, legenda: f.legenda ?? undefined, ano: f.ano ?? undefined }))

  return (
    <main className="bg-[#0a0a0a] text-[#f0ede8]">
      <Navbar />
      <div className="relative overflow-hidden pt-40 pb-16 px-6 sm:px-10 lg:px-16 max-w-[1200px] mx-auto">
        <WoodCross opacity={0.035} />
        <div className="relative z-10">
          <span className="font-body text-[0.75rem] tracking-[0.3em] uppercase text-[#c8b99a] mb-4 block">Nossa História</span>
          <h1 className="font-display font-normal leading-[1.1] text-[#f0ede8] mb-4" style={{ fontSize: 'clamp(2.5rem,5vw,4rem)' }}>
            {cfg.historia_titulo.split(' do ')[0]}<br /><em style={{ color: '#c8b99a' }}>do {cfg.historia_titulo.split(' do ').slice(1).join(' do ')}</em>
          </h1>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-6 sm:px-10 lg:px-16 pb-16">
        <div className="font-body font-light text-[0.95rem] leading-[1.9] text-[#888480] texto-justificado lg:columns-2 lg:gap-14 [&>*+*]:mt-[1.25em]">
          {paragrafos.map((p, i) => <RichText key={i} html={p} />)}
        </div>
      </div>

      {/* Fotos */}
      {fotos.length > 0 && (
      <div className="max-w-[1200px] mx-auto px-6 sm:px-10 lg:px-16 pb-16 sm:pb-24">
        <ScrollReveal>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {fotos.map((f, i) => {
              const src = safeImageSrc(f.src)
              return (
                <figure key={i}>
                  <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-[#111] border border-white/[0.06]">
                    {src ? (
                      <Image src={src} alt={f.legenda ?? 'Foto da história da igreja'} fill sizes="(min-width:1024px) 25vw, (min-width:768px) 33vw, 50vw" className="object-cover" unoptimized />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-[#c8b99a]/40">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="m21 16-5-5-8 8" /></svg>
                      </div>
                    )}
                  </div>
                  {f && (f.legenda || f.ano) && (
                    <figcaption className="font-body text-[0.75rem] text-[#888480] mt-2">
                      {f.ano && <span className="text-[#c8b99a] mr-1.5">{f.ano}</span>}{f.legenda}
                    </figcaption>
                  )}
                </figure>
              )
            })}
          </div>
        </ScrollReveal>
      </div>
      )}

      {/* Liderança */}
      {lideres.length > 0 && (
        <div className="max-w-[1200px] mx-auto px-6 sm:px-10 lg:px-16 py-16 sm:py-24 border-t border-white/[0.12]">
          <span className="font-body text-[0.75rem] tracking-[0.3em] uppercase text-[#c8b99a] mb-4 block">Liderança</span>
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
                  <div className="font-body text-[0.75rem] tracking-widest uppercase text-[#c8b99a] mt-0.5 mb-2">{l.cargo}</div>
                  {l.bio && <RichText html={l.bio} className="font-body font-light text-[0.85rem] text-[#888480] leading-relaxed texto-justificado" />}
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
