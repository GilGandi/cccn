import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import Navbar from '@/components/Navbar'
import { prisma } from '@/lib/prisma'
import Footer from '@/components/Footer'
import WoodCross from '@/components/WoodCross'
import ScrollReveal from '@/components/ScrollReveal'
import CopyPix from '@/components/CopyPix'
import VersiculoAleatorio from '@/components/VersiculoAleatorio'
import { getConfigs } from '@/lib/config'
import { safeExternalHref } from '@/lib/safeUrl'
import RichText from '@/components/RichText'
import { corLegivel } from '@/lib/domain/cor'
import { hojeBrasilia } from '@/lib/domain/hoje'

export const revalidate = 0

const MESES_ABREVIADOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const DIAS_ABREVIADOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
function dataAbreviada(data: Date) {
  return `${DIAS_ABREVIADOS[data.getUTCDay()]}, ${data.getUTCDate()} ${MESES_ABREVIADOS[data.getUTCMonth()]} ${data.getUTCFullYear()}`
}

export const metadata: Metadata = {
  alternates: { canonical: '/' },
}

export default async function Home() {
  const hoje = hojeBrasilia()
  const seisM = new Date()
  seisM.setMonth(seisM.getMonth() + 6)

  const [agenda, cfg] = await Promise.all([
    prisma.evento.findMany({
      where: { data: { gte: hoje, lte: seisM } },
      include: { categoria: { select: { nome: true, cor: true } } },
      orderBy: { data: 'asc' },
      take: 3,
    }).catch(() => []),
    getConfigs(),
  ])
  const tiktokUrl = cfg.tiktok_handle
    ? `https://www.tiktok.com/@${cfg.tiktok_handle}`
    : safeExternalHref(cfg.tiktok)

  return (
    <main className="bg-[#0a0a0a] text-[#f0ede8]">
      <Navbar />

      {/* ── HERO ── */}
      <section className="relative min-h-[70svh] flex flex-col items-center justify-center text-center px-6 pt-28 pb-10 overflow-hidden">
        <WoodCross opacity={0.04} />
        <div className="absolute inset-0 pointer-events-none z-0" style={{ background: 'radial-gradient(ellipse 60% 50% at 50% 60%, rgba(200,185,154,0.07) 0%, transparent 70%)' }} />
        <div className="relative z-10 flex flex-col items-center w-full max-w-2xl mx-auto">
          <div className="mb-6 animate-fade-up delay-300">
            <Image src="/logo.png" alt={`Logo ${cfg.nome_igreja}`} width={88} height={88} className="rounded-full" priority />
          </div>
          <h1 className="font-display font-normal leading-[1.1] text-[#f0ede8] animate-fade-up delay-500" style={{ fontSize: 'clamp(2.4rem,8vw,5.2rem)' }}>
            {cfg.hero_subtitulo}
          </h1>
          <p className="mt-5 font-body font-light text-[0.75rem] tracking-[0.22em] uppercase text-[#888480] animate-fade-up delay-700">
            {cfg.cidade}
          </p>
          <div className="w-px h-8 my-5 animate-fade-up delay-900" style={{ background: 'linear-gradient(to bottom, transparent, #c8b99a, transparent)' }} />
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto animate-fade-up delay-1100">
            <Link href="/historia" className="px-8 py-3 rounded-md bg-[#c8b99a] text-[#0a0a0a] font-body font-medium text-[0.75rem] tracking-[0.18em] uppercase hover:bg-[#d4c8b0] transition-colors text-center">
              Nossa história
            </Link>
            <Link href="/agenda" className="px-8 py-3 font-body font-light text-[0.75rem] tracking-[0.18em] uppercase text-[#f0ede8] transition-colors text-center" style={{ border: '1px solid rgba(240,237,232,0.3)' }}>
              Ver agenda
            </Link>
          </div>
        </div>
      </section>

      {/* ── CULTOS STRIP ── */}
      <div className="relative overflow-hidden" style={{ borderTop: '1px solid rgba(240,237,232,0.12)', borderBottom: '1px solid rgba(240,237,232,0.12)' }}>
        <WoodCross opacity={0.025} />
        <div className="relative z-10 flex flex-col sm:flex-row">
          {[
            { label: 'Culto principal', value: cfg.culto_dia_exibicao || cfg.culto_dia },
            { label: 'Horário',         value: cfg.culto_horario },
            { label: 'Endereço',        value: `${cfg.endereco}\n${cfg.bairro}` },
          ].map((item, i) => (
            <div key={i} className="flex-1 px-6 py-5 text-center"
              style={{ borderBottom: i < 2 ? '1px solid rgba(240,237,232,0.12)' : 'none' }}>
              <div className="font-body text-[0.75rem] tracking-[0.25em] uppercase text-[#c8b99a] mb-2">{item.label}</div>
              <div className="font-display text-[1.4rem] text-[#f0ede8] whitespace-pre-line leading-snug">{item.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── NOSSA HISTÓRIA ── */}
      <div style={{ borderTop: '1px solid rgba(240,237,232,0.12)' }} className="relative overflow-hidden">
        <WoodCross opacity={0.035} />
        <ScrollReveal>
          <div className="relative z-10 max-w-[1200px] mx-auto px-6 sm:px-10 lg:px-16 py-10 sm:py-14">
            <span className="font-body text-[0.75rem] tracking-[0.3em] uppercase text-[#c8b99a] mb-4 block">Nossa História</span>
            <h2 className="font-display font-normal leading-[1.2] text-[#f0ede8] mb-4" style={{ fontSize: 'clamp(1.7rem,4vw,2.6rem)' }}>
              Uma comunidade <em style={{ color: '#c8b99a' }}>enraizada na fé,</em><br />
              aberta ao mundo
            </h2>
            <p className="font-body font-light text-[0.95rem] leading-[1.9] text-[#888480] mb-6 line-clamp-3 texto-justificado">
              {cfg.home_historia}
            </p>
            <Link href="/historia" className="inline-block font-body text-[0.75rem] tracking-[0.18em] uppercase text-[#c8b99a] hover:underline">
              Ler nossa história →
            </Link>
          </div>
        </ScrollReveal>
      </div>

      {/* ── VERSÍCULO ── */}
      <VersiculoAleatorio />

      {/* ── AGENDA ── */}
      <ScrollReveal>
        <div style={{ borderTop: '1px solid rgba(240,237,232,0.12)' }} className="relative overflow-hidden">
          <WoodCross opacity={0.03} />
          <div className="relative z-10 max-w-[1200px] mx-auto px-6 sm:px-10 lg:px-16 py-10 sm:py-14">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-6">
              <div>
                <span className="font-body text-[0.75rem] tracking-[0.3em] uppercase text-[#c8b99a] mb-2 block">Calendário</span>
                <h2 className="font-display font-normal leading-[1.2] text-[#f0ede8]" style={{ fontSize: 'clamp(1.9rem,5vw,3.2rem)' }}>
                  Agenda de <em style={{ color: '#c8b99a' }}>cultos e eventos</em>
                </h2>
              </div>
              <Link href="/agenda" className="shrink-0 px-6 py-2.5 font-body font-light text-[0.75rem] tracking-[0.18em] uppercase text-[#f0ede8] transition-colors"
                style={{ border: '1px solid rgba(240,237,232,0.3)' }}>
                Ver todos
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
              style={{ border: '1px solid rgba(240,237,232,0.12)', gap: 1, background: 'rgba(240,237,232,0.12)' }}>
              {agenda.length === 0 && (
                <div className="col-span-3 py-16 text-center">
                  <p className="font-body text-[0.9rem] text-[#888480]">Nenhum evento cadastrado ainda.</p>
                </div>
              )}
              {agenda.map((item: any) => {
                const data = new Date(item.data)
                const cor = item.categoria?.cor || '#c8b99a'
                const borda = item.categoria ? cor + '55' : 'rgba(240,237,232,0.25)'
                return (
                  <div key={item.id} className="relative p-6 bg-[#0a0a0a] transition-colors">
                    <span className="inline-block font-body text-[0.75rem] tracking-[0.2em] uppercase px-2.5 py-1 mb-4"
                      style={{ border: `1px solid ${borda}`, color: corLegivel(cor) }}>
                      {item.categoria?.nome || 'Evento'}
                    </span>
                    <div className="absolute top-6 right-6 font-body text-[0.75rem] text-[#888480]">{item.horarioFim ? `${item.horario} – ${item.horarioFim}` : item.horario}</div>
                    <div className="font-body text-[0.75rem] tracking-wide text-[#c8b99a] mb-3">{dataAbreviada(data)}{item.dataFim && new Date(item.dataFim).toISOString().slice(0, 10) !== data.toISOString().slice(0, 10) ? ` → ${dataAbreviada(new Date(item.dataFim))}` : ''}</div>
                    <div className="font-display text-[1.2rem] text-[#f0ede8] mb-1">{item.titulo}</div>
                    <RichText html={item.descricao} className="font-body font-light text-[0.8rem] text-[#888480] leading-relaxed texto-justificado" />
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </ScrollReveal>

      {/* ── MAPA + DOAÇÕES ── */}
      <ScrollReveal>
        <div style={{ borderTop: '1px solid rgba(240,237,232,0.12)' }} className="grid grid-cols-1 md:grid-cols-2">
          {/* Como chegar */}
          <div className="relative overflow-hidden px-6 sm:px-10 lg:px-16 py-10 flex flex-col gap-5">
            <WoodCross opacity={0.04} />
            <div className="relative z-10">
              <span className="font-body text-[0.75rem] tracking-[0.3em] uppercase text-[#c8b99a] mb-2 block">Como chegar</span>
              <h2 className="font-display font-normal leading-[1.2] text-[#f0ede8]" style={{ fontSize: 'clamp(1.7rem,4vw,2.4rem)' }}>
                Venha nos <em style={{ color: '#c8b99a' }}>visitar</em>
              </h2>
            </div>
            {[
              { label: 'Endereço',        value: `${cfg.endereco}\n${cfg.bairro} · ${cfg.cidade_estado}` },
              { label: 'Culto principal', value: `${cfg.culto_dia_exibicao || cfg.culto_dia} às ${cfg.culto_horario}` },
              { label: 'Instagram', value: '@' + (cfg.instagram_handle || (cfg.instagram.split('/').pop() || '')), href: cfg.instagram_handle ? `https://instagram.com/${cfg.instagram_handle}` : safeExternalHref(cfg.instagram) },
              ...(tiktokUrl ? [{ label: 'TikTok', value: '@' + (cfg.tiktok_handle || ''), href: tiktokUrl }] : []),
            ].map((item) => (
              <div key={item.label} className="relative z-10">
                <div className="font-body text-[0.75rem] tracking-[0.25em] uppercase text-[#c8b99a] mb-1">{item.label}</div>
                {item.href ? (
                  <a href={item.href} target="_blank" rel="noopener noreferrer"
                    className="font-body font-light text-[0.92rem] text-[#c8b99a] leading-relaxed whitespace-pre-line hover:underline">{item.value}</a>
                ) : (
                  <div className="font-body font-light text-[0.92rem] text-[#f0ede8] leading-relaxed whitespace-pre-line">{item.value}</div>
                )}
              </div>
            ))}
            <div className="relative z-10">
              <a href={safeExternalHref(cfg.maps_link) || "#"} target="_blank" rel="noopener noreferrer"
                className="inline-block px-7 py-3 rounded-md bg-[#c8b99a] text-[#0a0a0a] font-body font-medium text-[0.75rem] tracking-[0.18em] uppercase hover:bg-[#d4c8b0] transition-colors">
                Abrir no Google Maps
              </a>
            </div>
          </div>

          {/* Doações */}
          <div className="relative overflow-hidden px-6 sm:px-10 lg:px-16 py-10 flex flex-col gap-5 md:border-l border-t md:border-t-0 border-[rgba(240,237,232,0.12)]" style={{ background: 'rgba(200,185,154,0.02)' }}>
            <WoodCross opacity={0.04} />
            <div className="relative z-10">
              <span className="font-body text-[0.75rem] tracking-[0.3em] uppercase text-[#c8b99a] mb-2 block">Contribua</span>
              <h2 className="font-display font-normal leading-[1.2] text-[#f0ede8] mb-3" style={{ fontSize: 'clamp(1.7rem,4vw,2.4rem)' }}>
                Apoie a obra de <em style={{ color: '#c8b99a' }}>Deus</em>
              </h2>
              <RichText html={cfg.doacoes_texto} className="font-body font-light text-[0.9rem] leading-[1.8] text-[#888480] texto-justificado" />
            </div>
            <div className="relative z-10 flex flex-col gap-4 p-6" style={{ border: '1px solid rgba(240,237,232,0.12)' }}>
              <div>
                <div className="font-body text-[0.75rem] tracking-[0.25em] uppercase text-[#c8b99a] mb-1">Chave Pix</div>
                <div className="font-display text-[1.2rem] text-[#f0ede8] tracking-wide break-all">{cfg.pix_chave}</div>
                <div className="font-body text-[0.75rem] text-[#888480] mt-0.5">{cfg.pix_tipo} — Transferência instantânea</div>
              </div>
              <CopyPix chave={cfg.pix_chave} />
            </div>
          </div>
        </div>
      </ScrollReveal>

      <Footer />
    </main>
  )
}
