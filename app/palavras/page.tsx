export const revalidate = 0
import type { Metadata } from 'next'
import Link from 'next/link'
import { OG_BASE } from '@/lib/site'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import WoodCross from '@/components/WoodCross'
import CartaoArtigo from '@/components/CartaoArtigo'
import PalavraMedia from '@/components/PalavraMedia'
import { artigosPublicados } from '@/lib/artigosPublicos'
import { getEmbedUrl } from '@/lib/embedUrl'
import { prisma } from '@/lib/prisma'
import RichText from '@/components/RichText'

export const metadata: Metadata = {
  title: 'Palavras',
  description: 'Artigos, mensagens e palavras ministradas na Comunidade Cristã de Campos Novos (CCCN).',
  alternates: { canonical: '/palavras' },
  openGraph: { ...OG_BASE, title: 'Palavras — CCCN', description: 'Artigos, mensagens e palavras ministradas na Comunidade Cristã de Campos Novos (CCCN).', url: '/palavras' },
}

const ARTIGOS_NO_INICIO = 7 // o destaque e duas fileiras de três

const VISTAS = [
  { id: '', label: 'Tudo' },
  { id: 'artigos', label: 'Artigos' },
  { id: 'mensagens', label: 'Mensagens' },
] as const

export default async function Palavras({ searchParams }: { searchParams: Promise<{ ver?: string | string[] }> }) {
  const [{ ver }, artigos, mensagens] = await Promise.all([
    searchParams,
    artigosPublicados(100).catch(() => []),
    prisma.palavra.findMany({
      where: { publicado: true, tipo: { not: 'artigo' } },
      orderBy: { data: 'desc' },
      take: 100,
    }).catch(() => []),
  ])

  // As abas só aparecem quando há os dois tipos de publicação.
  const ambos = artigos.length > 0 && mensagens.length > 0
  const vista = ambos && (ver === 'artigos' || ver === 'mensagens') ? ver : ''
  const artigosVisiveis = vista === 'mensagens' ? [] : ambos && !vista ? artigos.slice(0, ARTIGOS_NO_INICIO) : artigos
  const mensagensVisiveis = vista === 'artigos' ? [] : mensagens
  const [destaque, ...demais] = artigosVisiveis

  return (
    <main className="bg-[#0a0a0a] text-[#f0ede8]">
      <Navbar />
      <div className="relative overflow-hidden pt-40 pb-16 px-6 sm:px-10 lg:px-16 max-w-[1200px] mx-auto">
        <WoodCross opacity={0.03} />
        <div className="relative z-10">
          <span className="font-body text-[0.75rem] tracking-[0.3em] uppercase text-[#c8b99a] mb-4 block">Palavras</span>
          <h1 className="font-display font-normal leading-[1.1] text-[#f0ede8] mb-6" style={{ fontSize: 'clamp(2.5rem,5vw,4rem)' }}>
            Palavras e <em style={{ color: '#c8b99a' }}>ensinamentos</em>
          </h1>
          <p className="font-body font-light text-[0.95rem] leading-[1.9] text-[#888480] max-w-[560px]">
            Artigos, mensagens e ensinamentos da Comunidade Cristã de Campos Novos.
          </p>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-6 sm:px-10 lg:px-16 pb-24">
        {ambos && (
          <nav aria-label="Filtrar publicações" className="mb-10 flex gap-6 border-b border-white/[0.08]">
            {VISTAS.map(v => (
              <Link key={v.id} href={v.id ? `/palavras?ver=${v.id}` : '/palavras'} scroll={false} aria-current={vista === v.id ? 'page' : undefined}
                className={`-mb-px border-b pb-3 font-body text-[0.78rem] uppercase tracking-[0.12em] transition-colors ${vista === v.id ? 'border-[#c8b99a] text-[#c8b99a]' : 'border-transparent text-[#888480] hover:text-[#f0ede8]'}`}>
                {v.label}
              </Link>
            ))}
          </nav>
        )}

        {!artigos.length && !mensagens.length && (
          <p className="font-body text-[0.95rem] text-[#888480] text-center py-16">Nenhuma palavra disponível no momento. Fique ligado!</p>
        )}

        {destaque && (
          <section aria-labelledby="artigos">
            <h2 id="artigos" className={ambos && !vista ? 'mb-6 font-display text-[1.6rem] font-normal' : 'sr-only'}>Artigos</h2>
            <CartaoArtigo artigo={destaque} destaque />
            {demais.length > 0 && (
              <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {demais.map(a => <CartaoArtigo key={a.id} artigo={a} />)}
              </div>
            )}
            {artigos.length > artigosVisiveis.length && (
              <Link href="/palavras?ver=artigos" className="mt-8 inline-block font-body text-[0.78rem] uppercase tracking-widest text-[#c8b99a] transition-colors hover:text-[#f0ede8]">Ver todos os artigos →</Link>
            )}
          </section>
        )}

        {mensagensVisiveis.length > 0 && (
          <section aria-labelledby="mensagens" className={destaque ? 'mt-20' : ''}>
            <h2 id="mensagens" className={ambos && !vista ? 'mb-6 font-display text-[1.6rem] font-normal' : 'sr-only'}>Mensagens</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {mensagensVisiveis.map((palavra) => {
                const media = palavra.videoUrl ? getEmbedUrl(palavra.videoUrl) : null
                return (
                  <article key={palavra.id} className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#111]">
                    <PalavraMedia videoUrl={palavra.videoUrl} titulo={palavra.titulo} />
                    <div className="p-5 sm:p-6">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-2 font-body text-[0.75rem] tracking-[0.12em] uppercase text-[#c8b99a]">
                        {palavra.pregador && <span>{palavra.pregador}</span>}
                        <time dateTime={new Date(palavra.data).toISOString()}>{new Date(palavra.data).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</time>
                      </div>
                      <h3 className="font-display text-[1.35rem] leading-snug text-[#f0ede8]">{palavra.titulo}</h3>
                      {palavra.descricao && <RichText html={palavra.descricao} className="mt-3 font-body text-[0.85rem] leading-[1.8] text-[#888480] texto-justificado" />}
                      {palavra.videoUrl && (
                        <a href={palavra.videoUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 font-body text-[0.75rem] tracking-widest uppercase text-[#c8b99a] hover:text-[#f0ede8] transition-colors">
                          {media?.isInstagram ? 'Ver no Instagram' : media ? 'Assistir no YouTube / Vimeo' : 'Abrir publicação'}
                          <span aria-hidden="true">↗</span>
                        </a>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )}
      </div>
      <Footer />
    </main>
  )
}
