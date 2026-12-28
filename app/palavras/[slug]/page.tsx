import { cache } from 'react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { NextRequest } from 'next/server'
import CartaoArtigo from '@/components/CartaoArtigo'
import Compartilhar from '@/components/Compartilhar'
import Footer from '@/components/Footer'
import Navbar from '@/components/Navbar'
import PalavraMedia from '@/components/PalavraMedia'
import { requirePermissao } from '@/lib/apiAuth'
import { dataExtenso, minutosDeLeitura, resumir } from '@/lib/artigo'
import { artigosPublicados } from '@/lib/artigosPublicos'
import { prisma } from '@/lib/prisma'
import { richToText, toSafeArticleHtml } from '@/lib/richtext'
import { safeImageSrc } from '@/lib/safeUrl'
import { OG_BASE, SITE_NAME, SITE_URL } from '@/lib/site'

export const revalidate = 0

type Props = { params: Promise<{ slug: string }> }

/** Artigo pelo endereço. Rascunho só aparece para quem está logado e pode editar Palavras. */
const buscar = cache(async (slug: string) => {
  const p = await prisma.palavra.findUnique({ where: { slug } })
  if (!p || p.tipo !== 'artigo') return null
  if (!p.publicado) {
    const auth = await requirePermissao(new NextRequest(SITE_URL, { headers: await headers() }), 'palavras')
    if (!auth.ok) return null
  }
  const texto = richToText(p.conteudo)
  return { ...p, resumoCurto: p.resumo || resumir(texto), minutos: minutosDeLeitura(texto), capa: safeImageSrc(p.capaUrl) }
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const p = await buscar(slug)
  if (!p) return { title: 'Palavras' }
  const url = `/palavras/${slug}`
  const description = p.resumoCurto || undefined
  return {
    title: p.titulo,
    description,
    alternates: { canonical: url },
    robots: p.publicado ? undefined : { index: false, follow: false },
    openGraph: {
      ...OG_BASE, type: 'article', title: p.titulo, description, url,
      publishedTime: p.data.toISOString(), modifiedTime: p.updatedAt.toISOString(),
      authors: p.pregador ? [p.pregador] : undefined,
      images: p.capa ? [{ url: p.capa, alt: p.titulo }] : OG_BASE.images,
    },
    twitter: { card: p.capa ? 'summary_large_image' : 'summary', title: p.titulo, description, images: [p.capa ?? '/logo.png'] },
  }
}

export default async function Artigo({ params }: Props) {
  const { slug } = await params
  const p = await buscar(slug)
  if (!p) notFound()

  const url = `${SITE_URL}/palavras/${slug}`
  const outros = await artigosPublicados(3, { id: { not: p.id } }).catch(() => [])
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: p.titulo,
    description: p.resumoCurto || undefined,
    image: p.capa ? new URL(p.capa, SITE_URL).href : `${SITE_URL}/logo.png`,
    datePublished: p.data.toISOString(),
    dateModified: p.updatedAt.toISOString(),
    author: p.pregador ? { '@type': 'Person', name: p.pregador } : { '@id': `${SITE_URL}/#igreja` },
    publisher: { '@type': 'Organization', '@id': `${SITE_URL}/#igreja`, name: SITE_NAME },
    mainEntityOfPage: url,
    inLanguage: 'pt-BR',
  }

  return (
    <main className="bg-[#0a0a0a] text-[#f0ede8]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <Navbar />
      <article className="px-6 pb-20 pt-32 sm:px-10 sm:pt-40">
        {!p.publicado && (
          <p role="status" className="mx-auto mb-10 max-w-[720px] rounded-lg border border-[#c8b99a]/30 bg-[#c8b99a]/10 px-4 py-3 font-body text-[0.8rem] text-[#c8b99a]">
            Rascunho: só a equipe logada no painel vê esta página.
          </p>
        )}
        <header className="mx-auto max-w-[720px]">
          <Link href="/palavras" className="mb-8 inline-block font-body text-[0.75rem] uppercase tracking-widest text-[#888480] transition-colors hover:text-[#c8b99a]">← Palavras</Link>
          {p.categoria && <span className="mb-4 block font-body text-[0.75rem] uppercase tracking-[0.22em] text-[#c8b99a]">{p.categoria}</span>}
          <h1 className="font-display font-normal leading-[1.15] [overflow-wrap:anywhere] [text-wrap:balance]" style={{ fontSize: 'clamp(2rem,5vw,3.25rem)' }}>{p.titulo}</h1>
          {p.resumo && <p className="mt-5 font-body text-[1.1rem] font-light leading-[1.7] text-[#aaa69f]">{p.resumo}</p>}
          <div className="mt-7 flex flex-wrap gap-x-2.5 gap-y-1 border-t border-white/[0.08] pt-5 font-body text-[0.85rem] text-[#888480]">
            {p.pregador && <><span className="w-full text-[#f0ede8] sm:w-auto">{p.pregador}</span><span aria-hidden="true" className="hidden sm:inline">·</span></>}
            <time dateTime={p.data.toISOString()}>{dataExtenso(p.data)}</time>
            <span aria-hidden="true">·</span><span>{p.minutos} min de leitura</span>
          </div>
        </header>

        {p.capa && (
          <div className="relative mx-auto mt-10 aspect-video max-w-[1000px] overflow-hidden rounded-xl border border-white/[0.06] bg-[#111]">
            <Image src={p.capa} alt="" fill priority unoptimized className="object-cover" />
          </div>
        )}

        <div className="mx-auto mt-12 max-w-[720px]">
          <div className="rich-content artigo-corpo texto-justificado font-body text-[1.05rem] font-light leading-[1.9] text-[#c9c5be]"
            dangerouslySetInnerHTML={{ __html: toSafeArticleHtml(p.conteudo) }} />
          {p.videoUrl && <div className="mt-12 overflow-hidden rounded-xl border border-white/[0.08]"><PalavraMedia videoUrl={p.videoUrl} titulo={p.titulo} /></div>}
          {p.publicado && <div className="mt-14 border-t border-white/[0.08] pt-7"><Compartilhar url={url} titulo={p.titulo} /></div>}
        </div>
      </article>

      {outros.length > 0 && (
        <section aria-labelledby="leia-tambem" className="border-t border-white/[0.06]">
          <div className="mx-auto max-w-[1200px] px-6 py-16 sm:px-10 lg:px-16">
            <h2 id="leia-tambem" className="mb-8 font-display text-[1.6rem] font-normal">Leia também</h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {outros.map(a => <CartaoArtigo key={a.id} artigo={a} />)}
            </div>
          </div>
        </section>
      )}
      <Footer />
    </main>
  )
}
