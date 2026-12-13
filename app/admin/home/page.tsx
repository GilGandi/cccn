'use client'
import ExpandableTextarea from '@/components/admin/ExpandableTextarea'
import { useEffect, useState } from 'react'

const inp = "w-full bg-[#0f0f0f] border border-white/[0.08] text-[#f0ede8] font-body text-[0.85rem] px-3 py-2.5 rounded-md outline-none focus:border-[#c8b99a]/50 transition-colors placeholder:text-[#444]"
const lbl = "block font-body text-[0.6rem] tracking-[0.18em] uppercase text-[#666] mb-1.5"

const CHAVES = [
  'home_historia',
  ...[1, 2, 3].flatMap(n => [`home_card${n}_titulo`, `home_card${n}_desc`]),
]

export default function AdminHome() {
  const [cfg, setCfg] = useState<Record<string, string>>({})
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    fetch('/api/config').then(r => r.json()).then((d: Record<string, string>) => { setCfg(d); setLoaded(true) })
  }, [])

  const get = (id: string) => cfg[id] ?? ''
  const set = (id: string, v: string) => setCfg(p => ({ ...p, [id]: v }))

  const save = async () => {
    setSaving(true); setMsg('')
    const body = Object.fromEntries(CHAVES.map(k => [k, cfg[k] ?? '']))
    const r = await fetch('/api/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    setMsg(r.ok ? '✓ Salvo com sucesso!' : r.status === 403 ? '✗ Só administradores podem editar.' : '✗ Erro ao salvar.')
    setSaving(false); setTimeout(() => setMsg(''), 3500)
  }

  if (!loaded) return <div className="flex justify-center py-32"><div className="w-6 h-6 border-2 border-[#c8b99a]/30 border-t-[#c8b99a] rounded-full animate-spin" /></div>

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-[1.8rem] text-[#f0ede8] leading-tight">Home</h1>
          <p className="font-body text-[0.8rem] text-[#555] mt-1">Resumo e pilares exibidos na página inicial</p>
        </div>
        <div className="flex items-center gap-3">
          {msg && <span className={`font-body text-[0.78rem] ${msg.startsWith('✓') ? 'text-green-400' : 'text-red-400'}`}>{msg}</span>}
          <button onClick={save} disabled={saving}
            className="px-5 py-2.5 bg-[#c8b99a] text-[#0a0a0a] font-body font-semibold text-[0.72rem] tracking-widest uppercase rounded-md hover:bg-[#d4c8b0] transition-all disabled:opacity-50">
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </div>

      <div className="bg-[#111] border border-white/[0.07] rounded-xl p-6 flex flex-col gap-6 max-w-3xl">
        <p className="font-body text-[0.7rem] text-[#666]">O título, o texto completo e as fotos da história ficam em <a href="/admin/historia" className="text-[#c8b99a] underline">Admin → História</a>.</p>
        <div>
          <label className={lbl}>Resumo na home</label>
          <ExpandableTextarea label="Resumo na home" className={inp + ' resize-none'} rows={3}
            value={get('home_historia')} onChange={e => set('home_historia', e.target.value)} />
          <p className="font-body text-[0.6rem] text-[#555] mt-1">Texto curto exibido na página inicial.</p>
        </div>
        <div className="border-t border-white/[0.06] pt-4">
          <p className={lbl + ' mb-3'}>3 pilares (cards da seção Nossa História)</p>
          <div className="flex flex-col gap-3">
            {[1, 2, 3].map(n => (
              <div key={n} className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                <div>
                  <label className={lbl}>Título {n}</label>
                  <input className={inp} placeholder={['Fé', 'Família', 'Missão'][n - 1]}
                    value={get(`home_card${n}_titulo`)} onChange={e => set(`home_card${n}_titulo`, e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <label className={lbl}>Descrição {n}</label>
                  <input className={inp} placeholder="Descrição breve..."
                    value={get(`home_card${n}_desc`)} onChange={e => set(`home_card${n}_desc`, e.target.value)} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
