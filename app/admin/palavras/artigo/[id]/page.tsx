'use client'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import ErrorBox from '@/components/admin/ErrorBox'
import RichTextEditor from '@/components/admin/RichTextEditor'
import { reduzirImagem } from '@/components/admin/reduzirImagem'
import { btnPrimary, inp, lbl } from '@/components/admin/ui'
import { safeImageSrc } from '@/lib/safeUrl'

const vazio = {
  titulo: '', resumo: '', conteudo: '', capaUrl: '', categoria: '', pregador: '', videoUrl: '',
  data: new Date().toISOString().slice(0, 10), publicado: false,
}
type Form = typeof vazio
const card = 'rounded-xl border border-white/[0.06] bg-[#111] p-5 flex flex-col gap-4'
const btnSec = 'px-4 py-2 border border-white/[0.1] text-[#c9c5be] font-body text-[0.72rem] tracking-widest uppercase rounded-md hover:text-[#f0ede8] hover:border-white/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed'

async function enviarImagem(file: File): Promise<string> {
  const blob = await reduzirImagem(file).catch(() => { throw new Error(`Não foi possível ler ${file.name}.`) })
  const fd = new FormData()
  fd.append('file', blob, 'imagem.jpg')
  const r = await fetch('/api/palavras/imagens', { method: 'POST', body: fd })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || 'Erro ao enviar a imagem.')
  return d.url
}

export default function EditarArtigo() {
  const param = useParams<{ id: string }>().id
  const [id, setId] = useState(param === 'novo' ? null : param)
  const [slug, setSlug] = useState<string | null>(null)
  const [form, setForm] = useState<Form>(vazio)
  const [pronto, setPronto] = useState(param === 'novo')
  const [naoAchou, setNaoAchou] = useState(false)
  const [sujo, setSujo] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [enviandoCapa, setEnviandoCapa] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [categorias, setCategorias] = useState<string[]>([])

  useEffect(() => {
    fetch('/api/palavras/todas').then(r => r.ok ? r.json() : []).then((l: { categoria: string | null }[]) =>
      setCategorias([...new Set(l.map(p => p.categoria).filter((c): c is string => !!c))].sort())).catch(() => {})
    if (param === 'novo') return
    fetch(`/api/palavras/${param}`).then(async r => {
      if (!r.ok) { setNaoAchou(true); return }
      const p = await r.json()
      setForm({
        titulo: p.titulo, resumo: p.resumo ?? '', conteudo: p.conteudo ?? '', capaUrl: p.capaUrl ?? '', categoria: p.categoria ?? '',
        pregador: p.pregador ?? '', videoUrl: p.videoUrl ?? '', data: p.data.slice(0, 10), publicado: p.publicado,
      })
      setSlug(p.slug); setPronto(true)
    }).catch(() => setNaoAchou(true))
  }, [param])

  useEffect(() => {
    if (!sujo) return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [sujo])

  const mudar = (v: Partial<Form>) => { setForm(f => ({ ...f, ...v })); setSujo(true); setOk('') }

  const salvar = async (publicado: boolean) => {
    if (!form.titulo.trim()) { setErro('Título é obrigatório.'); return }
    setSalvando(true); setErro(''); setOk('')
    try {
      const r = await fetch(id ? `/api/palavras/${id}` : '/api/palavras', {
        method: id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, publicado, tipo: 'artigo' }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(d.error || 'Erro ao salvar.'); return }
      if (!id) { setId(d.id); window.history.replaceState(null, '', `/admin/palavras/artigo/${d.id}`) }
      setSlug(d.slug); setForm(f => ({ ...f, publicado })); setSujo(false)
      setOk(publicado ? 'Publicado no site.' : 'Rascunho salvo.')
    } catch { setErro('Sem conexão. Tente salvar de novo.') } finally { setSalvando(false) }
  }

  const trocarCapa = async (file?: File) => {
    if (!file) return
    setEnviandoCapa(true); setErro('')
    try { mudar({ capaUrl: await enviarImagem(file) }) } catch (e) { setErro(e instanceof Error ? e.message : 'Erro ao enviar a imagem.') }
    setEnviandoCapa(false)
  }

  if (naoAchou) return <p className="font-body text-[0.9rem] text-[#888480] py-20 text-center">Artigo não encontrado. <Link href="/admin/palavras" className="text-[#c8b99a] underline">Voltar</Link></p>
  if (!pronto) return <div className="flex justify-center py-32"><div className="w-6 h-6 border-2 border-[#c8b99a]/30 border-t-[#c8b99a] rounded-full animate-spin" /></div>

  const capa = safeImageSrc(form.capaUrl)
  return (
    <div>
      <Link href="/admin/palavras" onClick={e => { if (sujo && !confirm('Sair sem salvar as alterações?')) e.preventDefault() }}
        className="font-body text-[0.72rem] tracking-widest uppercase text-[#807c77] hover:text-[#c8b99a] transition-colors">← Palavras</Link>
      <div className="flex flex-wrap items-center justify-between gap-4 mt-3 mb-6">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-[1.8rem] text-[#f0ede8] leading-tight">{id ? 'Editar artigo' : 'Novo artigo'}</h1>
          <span className={`font-body text-[0.62rem] tracking-widest uppercase px-2 py-0.5 rounded ${form.publicado ? 'bg-[#c8b99a]/15 text-[#c8b99a]' : 'bg-white/[0.06] text-[#888480]'}`}>{form.publicado ? 'Publicado' : 'Rascunho'}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className="font-body text-[0.75rem] text-[#c8b99a] mr-1">{ok || (sujo ? 'Alterações não salvas' : '')}</span>
          {slug && <a href={`/palavras/${slug}`} target="_blank" rel="noopener" title="Abre a última versão salva" className={btnSec}>Visualizar ↗</a>}
          <button onClick={() => salvar(false)} disabled={salvando} className={btnSec}>{form.publicado ? 'Voltar para rascunho' : 'Salvar rascunho'}</button>
          <button onClick={() => salvar(true)} disabled={salvando} className={btnPrimary}>{salvando ? 'Salvando…' : form.publicado ? 'Salvar alterações' : 'Publicar'}</button>
        </div>
      </div>
      <ErrorBox error={erro} />

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5 mt-4 items-start">
        <div className={card}>
          <div>
            <label className={lbl} htmlFor="titulo">Título *</label>
            <input id="titulo" className={`${inp} !text-[1.15rem]`} maxLength={200} value={form.titulo} onChange={e => mudar({ titulo: e.target.value })} placeholder="Título do artigo" />
          </div>
          <div>
            <label className={lbl} htmlFor="resumo">Resumo</label>
            <textarea id="resumo" className={inp} rows={2} maxLength={300} value={form.resumo} onChange={e => mudar({ resumo: e.target.value })}
              placeholder="Uma ou duas frases que aparecem na lista e ao compartilhar. Vazio usa o começo do texto." />
          </div>
          <div>
            <span className={lbl}>Texto</span>
            <RichTextEditor label="Texto do artigo" rows={20} placeholder="Escreva o artigo…" value={form.conteudo}
              onChange={conteudo => mudar({ conteudo })} onEnviarImagem={enviarImagem} />
            <p className="font-body text-[0.68rem] text-[#807c77] mt-1.5">Use Título e Subtítulo para dividir o texto. Imagens podem ser coladas ou arrastadas; clique nelas para pôr legenda.</p>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div className={card}>
            <div>
              <span className={lbl}>Imagem de capa</span>
              {capa && (
                <div className="relative mb-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={capa} alt="Prévia da capa" className="w-full aspect-video object-cover rounded-lg border border-white/[0.08]" />
                  <button type="button" onClick={() => mudar({ capaUrl: '' })} className="absolute right-2 top-2 px-2 py-1 rounded bg-[#0a0a0a]/85 font-body text-[0.68rem] text-[#f0ede8] hover:bg-red-900">Remover</button>
                </div>
              )}
              <label className={`${btnSec} block text-center cursor-pointer focus-within:border-[#c8b99a]`}>
                {enviandoCapa ? 'Enviando…' : capa ? 'Trocar imagem' : 'Enviar imagem'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={enviandoCapa}
                  onChange={e => { trocarCapa(e.target.files?.[0]); e.target.value = '' }} />
              </label>
              <p className="font-body text-[0.68rem] text-[#807c77] mt-1.5">Prefira foto deitada (16:9).</p>
            </div>
          </div>
          <div className={card}>
            <div>
              <label className={lbl} htmlFor="autor">Autor</label>
              <input id="autor" className={inp} maxLength={100} value={form.pregador} onChange={e => mudar({ pregador: e.target.value })} placeholder="Nome de quem escreveu" />
            </div>
            <div>
              <label className={lbl} htmlFor="data">Data</label>
              <input id="data" type="date" className={inp} value={form.data} onChange={e => mudar({ data: e.target.value })} />
            </div>
            <div>
              <label className={lbl} htmlFor="categoria">Categoria</label>
              <input id="categoria" className={inp} list="categorias" maxLength={40} value={form.categoria} onChange={e => mudar({ categoria: e.target.value })} placeholder="Ex.: Devocional" />
              <datalist id="categorias">{categorias.map(c => <option key={c} value={c} />)}</datalist>
            </div>
            <div>
              <label className={lbl} htmlFor="video">Vídeo ou post (opcional)</label>
              <input id="video" type="url" className={inp} value={form.videoUrl} onChange={e => mudar({ videoUrl: e.target.value })} placeholder="YouTube, Vimeo ou Instagram" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
