'use client'
import RichTextEditor from '@/components/admin/RichTextEditor'
import { toEditorHtml } from '@/lib/richtext-shared'
import { useEffect, useRef, useState } from 'react'

type Foto = { id: string; legenda: string | null; ano: string | null; ordem: number }
const inp = "w-full bg-[#0f0f0f] border border-white/[0.08] text-[#f0ede8] font-body text-[0.85rem] px-3 py-2 rounded-md outline-none focus:border-[#c8b99a]/50 transition-colors placeholder:text-[#444]"
const lbl = "block font-body text-[0.6rem] tracking-[0.18em] uppercase text-[#666] mb-1.5"

// Reduz a foto no navegador (máx. 1800px, JPEG) para ficar leve e caber no limite de envio.
async function reduzir(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const escala = Math.min(1, 1800 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * escala); c.height = Math.round(bmp.height * escala)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('falha')), 'image/jpeg', 0.85))
}

export default function AdminHistoria() {
  const [cfg, setCfg] = useState<Record<string, string>>({})
  const [fotos, setFotos] = useState<Foto[]>([])
  const [loaded, setLoaded] = useState(false)
  const [msg, setMsg] = useState('')
  const [saving, setSaving] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erroFotos, setErroFotos] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const loadFotos = async () => setFotos(await (await fetch('/api/historia-fotos')).json())
  useEffect(() => {
    Promise.all([fetch('/api/config').then(r => r.json()), loadFotos()]).then(([d]) => { setCfg(d); setLoaded(true) })
  }, [])

  // O texto fica todo em historia_p1 (HTML); p2 e p3 só existem em textos antigos e são unidos ao abrir.
  const texto = [cfg.historia_p1, cfg.historia_p2, cfg.historia_p3].filter(Boolean).map(toEditorHtml).join('')
  const setTexto = (v: string) => setCfg(p => ({ ...p, historia_p1: v, historia_p2: '', historia_p3: '' }))

  const salvar = async () => {
    setSaving(true); setMsg('')
    const body = { historia_titulo: cfg.historia_titulo ?? '', historia_p1: cfg.historia_p1 ?? '', historia_p2: cfg.historia_p2 ?? '', historia_p3: cfg.historia_p3 ?? '' }
    const r = await fetch('/api/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    setMsg(r.ok ? '✓ Texto salvo!' : r.status === 403 ? '✗ Só administradores podem editar o texto.' : '✗ Erro ao salvar.')
    setSaving(false); setTimeout(() => setMsg(''), 3500)
  }

  const enviar = async (files: FileList | null) => {
    if (!files?.length) return
    setEnviando(true); setErroFotos('')
    for (const f of Array.from(files)) {
      try {
        const blob = await reduzir(f)
        const fd = new FormData(); fd.append('file', blob, 'foto.jpg')
        const r = await fetch('/api/historia-fotos', { method: 'POST', body: fd })
        if (!r.ok) setErroFotos((await r.json().catch(() => ({}))).error || `Erro ao enviar ${f.name}.`)
      } catch { setErroFotos(`Não foi possível ler ${f.name}.`) }
    }
    if (input.current) input.current.value = ''
    await loadFotos(); setEnviando(false)
  }

  const patch = async (id: string, data: Partial<Foto>) => {
    await fetch(`/api/historia-fotos/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
  }
  const editar = (id: string, campo: 'legenda' | 'ano', v: string) => setFotos(fs => fs.map(f => f.id === id ? { ...f, [campo]: v } : f))
  const mover = async (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= fotos.length) return
    const novo = [...fotos]; [novo[i], novo[j]] = [novo[j], novo[i]]
    setFotos(novo)
    await Promise.all(novo.map((f, k) => patch(f.id, { ordem: k + 1 })))
  }
  const excluir = async (id: string) => {
    if (!confirm('Excluir esta foto?')) return
    await fetch(`/api/historia-fotos/${id}`, { method: 'DELETE' })
    setFotos(fs => fs.filter(f => f.id !== id))
  }

  if (!loaded) return <div className="flex justify-center py-32"><div className="w-6 h-6 border-2 border-[#c8b99a]/30 border-t-[#c8b99a] rounded-full animate-spin" /></div>

  return (
    <div className="max-w-[900px]">
      <h1 className="font-display text-[1.8rem] text-[#f0ede8] leading-tight">História</h1>
      <p className="font-body text-[0.8rem] text-[#555] mt-1 mb-8">Texto e fotos da página “Nossa História”.</p>

      <section className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 mb-8 flex flex-col gap-4">
        <div>
          <label className={lbl}>Título da página</label>
          <input className={inp} value={cfg.historia_titulo ?? ''} placeholder="Ministério Apostólico do Coração de Deus"
            onChange={e => setCfg(p => ({ ...p, historia_titulo: e.target.value }))} />
        </div>
        <div>
          <label className={lbl}>Texto da história</label>
          <RichTextEditor label="Texto da história" rows={12} value={texto} onChange={setTexto}
            placeholder="Conte a história da igreja…" />
          <p className="font-body text-[0.6rem] text-[#555] mt-1">Use a barra de ferramentas para formatar (negrito, cores, fontes, listas, emojis…). Toque no ícone de expandir para escrever em tela cheia.</p>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={salvar} disabled={saving} className="px-4 py-2 bg-[#c8b99a] text-[#0a0a0a] font-body font-semibold text-[0.72rem] tracking-widest uppercase rounded-md hover:bg-[#d4c8b0] disabled:opacity-50">
            {saving ? 'Salvando…' : 'Salvar texto'}
          </button>
          {msg && <span className="font-body text-[0.75rem] text-[#c8b99a]">{msg}</span>}
        </div>
      </section>

      <section className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-[1.2rem] text-[#f0ede8]">Fotos ({fotos.length})</h2>
            <p className="font-body text-[0.65rem] text-[#555]">Aparecem em grade no fim da página, nesta ordem. JPG, PNG ou WebP; a foto é reduzida automaticamente.</p>
          </div>
          <label className="px-4 py-2 bg-[#c8b99a] text-[#0a0a0a] font-body font-semibold text-[0.72rem] tracking-widest uppercase rounded-md hover:bg-[#d4c8b0] cursor-pointer">
            {enviando ? 'Enviando…' : '+ Enviar fotos'}
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={enviando} onChange={e => enviar(e.target.files)} />
          </label>
        </div>
        {erroFotos && <p className="font-body text-[0.75rem] text-red-400 mb-3">{erroFotos}</p>}
        {fotos.length === 0 ? (
          <p className="font-body text-[0.8rem] text-[#555] py-8 text-center">Nenhuma foto ainda. Enquanto estiver vazio, a seção de fotos não aparece no site.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {fotos.map((f, i) => (
              <div key={f.id} className="rounded-lg border border-white/[0.06] bg-[#0f0f0f] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/historia-fotos/${f.id}/imagem`} alt={f.legenda ?? 'Foto'} className="w-full aspect-[4/3] object-cover" />
                <div className="p-3 flex flex-col gap-2">
                  <input className={inp} placeholder="Legenda (opcional)" value={f.legenda ?? ''} maxLength={200}
                    onChange={e => editar(f.id, 'legenda', e.target.value)} onBlur={e => patch(f.id, { legenda: e.target.value })} />
                  <div className="flex items-center gap-2">
                    <input className={inp + ' !w-24'} placeholder="Ano" value={f.ano ?? ''} maxLength={20}
                      onChange={e => editar(f.id, 'ano', e.target.value)} onBlur={e => patch(f.id, { ano: e.target.value })} />
                    <div className="flex-1" />
                    <button onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Mover para antes" className="px-2 py-1 text-[#888480] hover:text-[#f0ede8] disabled:opacity-30">←</button>
                    <button onClick={() => mover(i, 1)} disabled={i === fotos.length - 1} aria-label="Mover para depois" className="px-2 py-1 text-[#888480] hover:text-[#f0ede8] disabled:opacity-30">→</button>
                    <button onClick={() => excluir(f.id)} className="px-2 py-1 text-[0.7rem] text-red-400 hover:text-red-300">Excluir</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
