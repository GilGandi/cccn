'use client'
import Link from 'next/link'
import RichTextEditor from '@/components/admin/RichTextEditor'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/admin/Modal'
import ErrorBox from '@/components/admin/ErrorBox'
import { btnPrimary, inp, lbl } from '@/components/admin/ui'

type Palavra = { id: string; titulo: string; descricao: string; videoUrl: string; pregador: string; data: string; publicado: boolean; tipo: string; slug: string | null; categoria: string | null }
const empty = { titulo: '', descricao: '', videoUrl: '', pregador: '', data: new Date().toISOString().slice(0, 10), publicado: true }
function isInstagramUrl(value: string) {
  try {
    const url = new URL(value)
    return ['instagram.com', 'www.instagram.com'].includes(url.hostname) && /^\/(?:p|reel|tv)\/[\w-]+/.test(url.pathname)
  } catch { return false }
}

export default function AdminPalavras() {
  const router = useRouter()
  const [items, setItems]   = useState<Palavra[]>([])
  const [modal, setModal]   = useState<'novo' | 'editar' | null>(null)
  const [form, setForm]     = useState<any>(empty)
  const [editId, setEditId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg]       = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    const r = await fetch('/api/palavras/todas')
    if (r.ok) setItems(await r.json())
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const openNovo  = () => { setForm(empty); setEditId(null); setMsg(''); setModal('novo') }
  const openEditar = (p: Palavra) => { setForm({ ...p, data: p.data.slice(0, 10) }); setEditId(p.id); setMsg(''); setModal('editar') }

  const save = async () => {
    if (!form.titulo.trim()) { setMsg('Título é obrigatório.'); return }
    setSaving(true); setMsg('')
    const url    = editId ? `/api/palavras/${editId}` : '/api/palavras'
    const method = editId ? 'PUT' : 'POST'
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
    if (r.ok) { setModal(null); load() }
    else { const d = await r.json(); setMsg(d.error || 'Erro ao salvar.') }
    setSaving(false)
  }

  const del = async (id: string) => {
    if (!confirm('Excluir esta publicação? Não dá para desfazer.')) return
    await fetch(`/api/palavras/${id}`, { method: 'DELETE' })
    load()
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-[1.8rem] text-[#f0ede8] leading-tight">Palavras</h1>
          <p className="font-body text-[0.8rem] text-[#807c77] mt-1">Mensagens em vídeo e artigos em estilo blog</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={openNovo}
            className="px-4 py-2 border border-[#c8b99a]/40 text-[#c8b99a] font-body font-medium text-[0.72rem] tracking-widest uppercase rounded-md hover:bg-[#c8b99a]/10 transition-all">
            + Nova mensagem
          </button>
          <Link href="/admin/palavras/artigo/novo" className={btnPrimary}>+ Novo artigo</Link>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-[#c8b99a]/30 border-t-[#c8b99a] rounded-full animate-spin" />
        </div>
      ) : (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
        {items.length === 0 && (
          <div className="text-center py-20 border border-dashed border-white/[0.06] rounded-xl">
            <p className="font-body text-[0.85rem] text-[#807c77]">Nenhuma publicação cadastrada.</p>
            <button onClick={openNovo} className="mt-3 font-body text-[0.75rem] text-[#c8b99a] hover:underline">Cadastrar a primeira mensagem</button>
          </div>
        )}
        {items.map(p => (
          <div key={p.id} className="flex items-center gap-4 p-4 rounded-xl border border-white/[0.06] bg-[#111] group hover:border-white/[0.12] transition-all">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-body text-[0.9rem] text-[#f0ede8] truncate">{p.titulo}</span>
                {p.tipo === 'artigo' && <span className="font-body text-[0.62rem] tracking-widest uppercase px-2 py-0.5 rounded border border-[#c8b99a]/30 text-[#c8b99a]">Artigo</span>}
                {!p.publicado && <span className="font-body text-[0.62rem] tracking-widest uppercase px-2 py-0.5 rounded bg-white/[0.06] text-[#807c77]">Rascunho</span>}
                {p.videoUrl && (
                  <span className="font-body text-[0.62rem] tracking-widest uppercase px-2 py-0.5 rounded bg-[#c8b99a]/10 text-[#c8b99a]">{isInstagramUrl(p.videoUrl) ? 'Instagram' : 'Vídeo'}</span>
                )}
              </div>
              <div className="font-body text-[0.75rem] text-[#807c77] mt-0.5">
                {p.pregador && `${p.pregador} · `}{new Date(p.data).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}{p.categoria && ` · ${p.categoria}`}
              </div>
            </div>
            <div className="flex gap-1.5 shrink-0 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 transition-opacity">
              {p.tipo === 'artigo' && p.slug && (
                <a href={`/palavras/${p.slug}`} target="_blank" rel="noopener" title="Visualizar" aria-label={`Visualizar ${p.titulo}`}
                  className="p-2 rounded-lg text-[#807c77] hover:text-[#f0ede8] hover:bg-white/[0.06] transition-all">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>
                </a>
              )}
              <button onClick={() => p.tipo === 'artigo' ? router.push(`/admin/palavras/artigo/${p.id}`) : openEditar(p)} title="Editar" aria-label={`Editar ${p.titulo}`}
                className="p-2 rounded-lg text-[#807c77] hover:text-[#f0ede8] hover:bg-white/[0.06] transition-all">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 4 1-4 9.5-9.5z"/></svg>
              </button>
              <button onClick={() => del(p.id)} title="Excluir" aria-label={`Excluir ${p.titulo}`}
                className="p-2 rounded-lg text-[#807c77] hover:text-red-400 hover:bg-red-500/[0.08] transition-all">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
              </button>
            </div>
          </div>
        ))}
      </div>
      )}

      {modal && (
        <Modal title={modal === 'novo' ? 'Nova mensagem' : 'Editar mensagem'} onClose={() => setModal(null)}>
          <div className="flex flex-col gap-4">
            <div>
              <label className={lbl}>Título *</label>
              <input className={inp} placeholder="Título da mensagem" value={form.titulo}
                onChange={e => setForm({ ...form, titulo: e.target.value })} autoFocus />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={lbl}>Pregador</label>
                <input className={inp} placeholder="Nome do pregador" value={form.pregador}
                  onChange={e => setForm({ ...form, pregador: e.target.value })} />
              </div>
              <div>
                <label className={lbl}>Data</label>
                <input type="date" className={inp} value={form.data}
                  onChange={e => setForm({ ...form, data: e.target.value })} />
              </div>
            </div>
            <div>
              <label className={lbl}>Link do vídeo ou publicação (YouTube / Vimeo / Instagram)</label>
              <input className={inp} type="url" placeholder="https://www.instagram.com/p/... ou https://youtube.com/watch?v=..." value={form.videoUrl}
                onChange={e => setForm({ ...form, videoUrl: e.target.value })} />
              <p className="font-body text-[0.68rem] text-[#807c77] mt-1.5">Cole o link direto de um vídeo, post ou reel público. A publicação do Instagram será exibida nesta página.</p>
            </div>
            <div>
              <label className={lbl}>Descrição</label>
              <RichTextEditor label="Descrição" rows={3} placeholder="Resumo ou tema da mensagem"
                value={form.descricao} onChange={html => setForm((f: any) => ({ ...f, descricao: html }))} />
            </div>
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <div className={`w-9 h-5 rounded-full transition-colors relative ${form.publicado ? 'bg-[#c8b99a]' : 'bg-white/10'}`}
                onClick={() => setForm({ ...form, publicado: !form.publicado })}>
                <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${form.publicado ? 'translate-x-4' : 'translate-x-0.5'}`} />
              </div>
              <span className="font-body text-[0.8rem] text-[#888]">Publicar no site</span>
            </label>
            <ErrorBox error={msg} />
            <div className="flex gap-2 pt-1">
              <button onClick={save} disabled={saving}
                className="flex-1 py-2.5 bg-[#c8b99a] text-[#0a0a0a] font-body font-medium text-[0.72rem] tracking-widest uppercase rounded-md hover:bg-[#d4c8b0] transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                {saving ? 'Salvando...' : modal === 'novo' ? 'Cadastrar' : 'Salvar alterações'}
              </button>
              <button onClick={() => setModal(null)}
                className="px-5 py-2.5 border border-white/[0.08] text-[#888] font-body text-[0.72rem] tracking-widest uppercase rounded-md hover:text-[#f0ede8] transition-all">
                Cancelar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
