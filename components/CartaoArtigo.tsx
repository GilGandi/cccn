import Image from 'next/image'
import Link from 'next/link'
import { dataExtenso } from '@/lib/artigo'
import type { ArtigoCartao } from '@/lib/artigosPublicos'
import { safeImageSrc } from '@/lib/safeUrl'

/** Cartão de artigo na listagem. `destaque` = versão larga, para o mais recente. */
export default function CartaoArtigo({ artigo: a, destaque = false }: { artigo: ArtigoCartao; destaque?: boolean }) {
  const capa = safeImageSrc(a.capaUrl)
  return (
    <article className={`group relative flex h-full flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#111] transition-colors duration-300 hover:border-[#c8b99a]/40 ${destaque ? 'lg:flex-row' : ''}`}>
      {capa ? (
        <div className={`relative aspect-video shrink-0 overflow-hidden bg-black ${destaque ? 'lg:aspect-auto lg:min-h-[340px] lg:w-[56%]' : ''}`}>
          <Image src={capa} alt="" fill unoptimized priority={destaque} className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
        </div>
      ) : !destaque && (
        // Sem capa: um fundo neutro mantém os cartões da fileira alinhados.
        <div aria-hidden="true" className="relative flex aspect-video shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br from-[#1c1915] to-[#0d0d0d]">
          <Image src="/logo.png" alt="" width={72} height={72} className="rounded-full opacity-30 transition-opacity duration-500 group-hover:opacity-50" />
        </div>
      )}
      <div className={`flex flex-1 flex-col p-5 sm:p-6 ${destaque ? 'lg:justify-center lg:p-10' : ''}`}>
        {a.categoria && <span className="mb-3 font-body text-[0.7rem] uppercase tracking-[0.18em] text-[#c8b99a]">{a.categoria}</span>}
        <h3 className={`font-display leading-snug text-[#f0ede8] ${destaque ? 'text-[1.6rem] sm:text-[2rem]' : 'text-[1.25rem]'}`}>
          <Link href={`/palavras/${a.slug}`} className="after:absolute after:inset-0 after:content-['']">{a.titulo}</Link>
        </h3>
        {a.resumo && <p className={`mt-3 font-body font-light leading-[1.75] text-[#9a9690] ${destaque ? 'line-clamp-4 text-[0.95rem]' : 'line-clamp-3 text-[0.85rem]'}`}>{a.resumo}</p>}
        <p className={`flex flex-wrap gap-x-2 pt-5 font-body text-[0.75rem] text-[#888480] ${destaque ? '' : 'mt-auto'}`}>
          {a.pregador && <span className="w-full text-[#c9c5be]">{a.pregador}</span>}
          <time dateTime={a.data.toISOString()}>{dataExtenso(a.data)}</time>
          <span aria-hidden="true">·</span><span>{a.minutos} min de leitura</span>
        </p>
      </div>
    </article>
  )
}
