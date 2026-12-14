'use client'
import { useEffect, useState } from 'react'
import LinkIcon from '@/components/LinkIcon'
import { iconifyUrl } from '@/lib/linkIcons'
import { inp, lbl } from '@/components/admin/ui'
import ImageUpload from '@/components/admin/ImageUpload'

type Link = { id: string; titulo: string; url: string; icone: string | null; ativo: boolean; ordem: number }
type Perfil = { nome: string; frase: string; fotoUrl: string; splashUrl: string }

const btn = "px-4 py-2 bg-[#c8b99a] text-[#0a0a0a] font-body font-medium text-[0.72rem] tracking-widest uppercase rounded-md hover:bg-[#d4c8b0] disabled:opacity-50 disabled:cursor-not-allowed"
const json = { 'Content-Type': 'application/json' }

function IconePicker({ url, icone, onChange }: { url: string; icone: string; onChange: (v: string) => void }) {
  const [aberto, setAberto] = useState(false)
  const [q, setQ] = useState('')
  const [res, setRes] = useState<string[]>([])
  const [erro, setErro] = useState('')
  const [buscando, setBuscando] = useState(false)

  useEffect(() => {
    if (!aberto || q.trim().length < 2) { setRes([]); return }
    setBuscando(true); setErro('')
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/links/icones?q=${encodeURIComponent(q.trim())}`)
        const d = await r.json()
        if (!r.ok) setErro(d.error || 'Erro na busca.'); else setRes(d.icons)
      } catch { setErro('Erro na busca.') }
      setBuscando(false)
    }, 350)
    return () => clearTimeout(t)
  }, [q, aberto])

  return (
    <div>
      <label className={lbl}>Ícone</label>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-white/[0.08] bg-[#0f0f0f] text-[#c8b99a]">
          <LinkIcon url={url} icone={icone || null} />
        </span>
        <input className={inp} value={icone} placeholder="Automático (pelo endereço) — ou nome, ex.: mdi:church, ou URL https"
          onChange={e => onChange(e.target.value.trim())} />
      </div>
      <div className="mt-2 flex items-center gap-3">
        <button type="button" onClick={() => setAberto(a => !a)} className="font-body text-[0.7rem] text-[#c8b99a] hover:underline">
          {aberto ? 'Fechar busca' : 'Buscar no Iconify'}
        </button>
        {icone && <button type="button" onClick={() => onChange('')} className="font-body text-[0.7rem] text-[#888480] hover:text-[#f0ede8]">Usar automático</button>}
        <a href="https://icon-sets.iconify.design/" target="_blank" rel="noopener noreferrer" className="ml-auto font-body text-[0.65rem] text-[#807c77] hover:text-[#f0ede8]">Catálogo completo ↗</a>
      </div>
      {icone && !iconifyUrl(icone) && !icone.startsWith('https://') && (
        <p className="mt-1 font-body text-[0.65rem] text-red-400">Use o formato prefixo:nome (ex.: mdi:church) ou uma URL https.</p>
      )}
      {aberto && (
        <div className="mt-3 rounded-md border border-white/[0.06] bg-[#0c0c0c] p-3">
          <input className={inp} autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar ícone (em inglês: church, music, heart…)" />
          {erro && <p className="mt-2 font-body text-[0.7rem] text-red-400">{erro}</p>}
          {buscando && <p className="mt-2 font-body text-[0.7rem] text-[#807c77]">Buscando…</p>}
          <div className="mt-3 grid grid-cols-6 gap-2 sm:grid-cols-8">
            {res.map(n => (
              <button key={n} type="button" title={n} onClick={() => { onChange(n); setAberto(false) }}
                className="flex h-10 items-center justify-center rounded border border-white/[0.06] text-[#f0ede8] hover:border-[#c8b99a]/60 hover:text-[#c8b99a]">
                <LinkIcon url="" icone={n} size={20} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Formulario({ inicial, onSalvar, onCancelar }: { inicial?: Link; onSalvar: (d: { titulo: string; url: string; icone: string }) => Promise<string | null>; onCancelar?: () => void }) {
  const [titulo, setTitulo] = useState(inicial?.titulo ?? '')
  const [url, setUrl] = useState(inicial?.url ?? '')
  const [icone, setIcone] = useState(inicial?.icone ?? '')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  const enviar = async () => {
    setSalvando(true); setErro('')
    const e = await onSalvar({ titulo, url, icone })
    setSalvando(false)
    if (e) setErro(e); else if (!inicial) { setTitulo(''); setUrl(''); setIcone('') }
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className={lbl}>Título</label><input className={inp} value={titulo} maxLength={80} placeholder="Instagram" onChange={e => setTitulo(e.target.value)} /></div>
        <div><label className={lbl}>Endereço (URL)</label><input className={inp} value={url} placeholder="https://instagram.com/cccnchurch" onChange={e => setUrl(e.target.value)} /></div>
      </div>
      <IconePicker url={url} icone={icone} onChange={setIcone} />
      {erro && <p className="font-body text-[0.75rem] text-red-400">{erro}</p>}
      <div className="flex gap-3">
        <button className={btn} disabled={salvando || !titulo.trim() || !url.trim()} onClick={enviar}>{salvando ? 'Salvando…' : inicial ? 'Salvar' : 'Adicionar link'}</button>
        {onCancelar && <button className="px-4 py-2 font-body text-[0.72rem] text-[#888480] hover:text-[#f0ede8]" onClick={onCancelar}>Cancelar</button>}
      </div>
    </div>
  )
}

export default function AdminLinks() {
  const [perfil, setPerfil] = useState<Perfil>({ nome: '', frase: '', fotoUrl: '', splashUrl: '' })
  const [links, setLinks] = useState<Link[]>([])
  const [loaded, setLoaded] = useState(false)
  const [msg, setMsg] = useState('')
  const [salvandoPerfil, setSalvandoPerfil] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)

  const carregar = async () => setLinks(await (await fetch('/api/links')).json())
  useEffect(() => {
    Promise.all([fetch('/api/links/perfil').then(r => r.json()), carregar()]).then(([p]) => { setPerfil(p); setLoaded(true) })
  }, [])

  const salvarPerfil = async () => {
    setSalvandoPerfil(true); setMsg('')
    const r = await fetch('/api/links/perfil', { method: 'PUT', headers: json, body: JSON.stringify(perfil) })
    setMsg(r.ok ? '✓ Salvo!' : `✗ ${(await r.json().catch(() => ({}))).error || 'Erro ao salvar.'}`)
    setSalvandoPerfil(false); setTimeout(() => setMsg(''), 3500)
  }

  const adicionar = async (d: { titulo: string; url: string; icone: string }) => {
    const r = await fetch('/api/links', { method: 'POST', headers: json, body: JSON.stringify(d) })
    if (!r.ok) return (await r.json().catch(() => ({}))).error || 'Erro ao adicionar.'
    await carregar(); return null
  }
  const atualizar = async (id: string, d: Partial<Link>) => {
    const r = await fetch(`/api/links/${id}`, { method: 'PATCH', headers: json, body: JSON.stringify(d) })
    if (!r.ok) return (await r.json().catch(() => ({}))).error || 'Erro ao salvar.'
    await carregar(); return null
  }
  const alternar = async (l: Link) => {
    setLinks(ls => ls.map(x => x.id === l.id ? { ...x, ativo: !x.ativo } : x))
    await fetch(`/api/links/${l.id}`, { method: 'PATCH', headers: json, body: JSON.stringify({ ativo: !l.ativo }) })
  }
  const mover = async (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= links.length) return
    const novo = [...links]; [novo[i], novo[j]] = [novo[j], novo[i]]
    setLinks(novo)
    await Promise.all(novo.map((l, k) => fetch(`/api/links/${l.id}`, { method: 'PATCH', headers: json, body: JSON.stringify({ ordem: k + 1 }) })))
  }
  const excluir = async (id: string) => {
    if (!confirm('Excluir este link?')) return
    await fetch(`/api/links/${id}`, { method: 'DELETE' })
    setLinks(ls => ls.filter(l => l.id !== id))
  }

  if (!loaded) return <div className="flex justify-center py-32"><div className="w-6 h-6 border-2 border-[#c8b99a]/30 border-t-[#c8b99a] rounded-full animate-spin" /></div>

  return (
    <div className="w-full">
      <h1 className="font-display text-[1.8rem] text-[#f0ede8] leading-tight">Links</h1>
      <p className="font-body text-[0.8rem] text-[#807c77] mt-1 mb-2">Página de links no estilo Linktree, acessível só por quem souber o endereço. Não aparece no menu, no rodapé nem nos buscadores.</p>
      <p className="font-body text-[0.8rem] mb-8">
        <a href="/links" target="_blank" rel="noopener noreferrer" className="text-[#c8b99a] hover:underline">Abrir /links ↗</a>
      </p>

      <section className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 mb-8 flex flex-col gap-4">
        <h2 className="font-display text-[1.2rem] text-[#f0ede8]">Splash screen</h2>
        <p className="font-body text-[0.65rem] text-[#807c77] -mt-2">Imagem exibida na tela de carregamento de /links. Vazio = logo do site.</p>
        <ImageUpload label="Imagem da splash" value={perfil.splashUrl} onChange={v => setPerfil(p => ({ ...p, splashUrl: v }))} />
        <div className="flex items-center gap-4">
          <button className={btn} disabled={salvandoPerfil} onClick={salvarPerfil}>{salvandoPerfil ? 'Salvando…' : 'Salvar splash'}</button>
          {msg && <span className="font-body text-[0.75rem] text-[#c8b99a]">{msg}</span>}
        </div>
      </section>

      <section className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 mb-8 flex flex-col gap-4">
        <h2 className="font-display text-[1.2rem] text-[#f0ede8]">Topo da página</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className={lbl}>Nome</label><input className={inp} value={perfil.nome} maxLength={80} placeholder="Comunidade Cristã de Campos Novos" onChange={e => setPerfil(p => ({ ...p, nome: e.target.value }))} /></div>
          <div><label className={lbl}>Foto / logo (URL https)</label><input className={inp} value={perfil.fotoUrl} placeholder="Vazio = logo da igreja" onChange={e => setPerfil(p => ({ ...p, fotoUrl: e.target.value }))} /></div>
        </div>
        <div><label className={lbl}>Frase curta</label><input className={inp} value={perfil.frase} maxLength={200} placeholder="Cultos aos domingos às 19h" onChange={e => setPerfil(p => ({ ...p, frase: e.target.value }))} /></div>
        <div className="flex items-center gap-4">
          <button className={btn} disabled={salvandoPerfil} onClick={salvarPerfil}>{salvandoPerfil ? 'Salvando…' : 'Salvar topo'}</button>
          {msg && <span className="font-body text-[0.75rem] text-[#c8b99a]">{msg}</span>}
        </div>
      </section>

      <section className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 mb-8">
        <h2 className="font-display text-[1.2rem] text-[#f0ede8] mb-4">Novo link</h2>
        <Formulario onSalvar={adicionar} />
      </section>

      <section className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
        <h2 className="font-display text-[1.2rem] text-[#f0ede8]">Links ({links.length})</h2>
        <p className="font-body text-[0.65rem] text-[#807c77] mb-4">Aparecem na página nesta ordem. Links desativados ficam ocultos.</p>
        {links.length === 0 ? (
          <p className="font-body text-[0.8rem] text-[#807c77] py-8 text-center">Nenhum link ainda.</p>
        ) : (
          <ul className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {links.map((l, i) => (
              <li key={l.id} className={`rounded-lg border border-white/[0.06] bg-[#0f0f0f] p-3 ${l.ativo ? '' : 'opacity-60'}`}>
                {editando === l.id ? (
                  <Formulario inicial={l} onCancelar={() => setEditando(null)}
                    onSalvar={async d => { const e = await atualizar(l.id, { titulo: d.titulo, url: d.url, icone: d.icone || null }); if (!e) setEditando(null); return e }} />
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white/[0.03] text-[#c8b99a]"><LinkIcon url={l.url} icone={l.icone} /></span>
                    <div className="min-w-0 flex-1 basis-40">
                      <div className="truncate font-body text-[0.85rem] text-[#f0ede8]">{l.titulo}</div>
                      <div className="truncate font-body text-[0.68rem] text-[#807c77]">{l.url}</div>
                    </div>
                    <button onClick={() => alternar(l)} className={`px-2.5 py-2 text-[0.65rem] uppercase tracking-widest rounded border ${l.ativo ? 'border-[#c8b99a]/40 text-[#c8b99a]' : 'border-white/10 text-[#807c77]'}`}>{l.ativo ? 'Ativo' : 'Oculto'}</button>
                    <button onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir" className="px-2.5 py-2 text-[#888480] hover:text-[#f0ede8] disabled:opacity-30">↑</button>
                    <button onClick={() => mover(i, 1)} disabled={i === links.length - 1} aria-label="Descer" className="px-2.5 py-2 text-[#888480] hover:text-[#f0ede8] disabled:opacity-30">↓</button>
                    <button onClick={() => setEditando(l.id)} className="px-2.5 py-2 text-[0.7rem] text-[#c8b99a] hover:underline">Editar</button>
                    <button onClick={() => excluir(l.id)} className="px-2.5 py-2 text-[0.7rem] text-red-400 hover:text-red-300">Excluir</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
