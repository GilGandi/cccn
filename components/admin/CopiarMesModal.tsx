'use client'
import { useMemo, useState } from 'react'
import Modal from '@/components/admin/Modal'
import ErrorBox from '@/components/admin/ErrorBox'
import {
  aplicarPadrao, descreverPadrao, detectarSeries, ehDuplicado, fmt, padraoDeData,
  type Modo, type Padrao, type Serie,
} from '@/lib/domain/agendaCopy'
import { hojeBrasilia } from '@/lib/domain/hoje'

type Evento = { id: string; titulo: string; horario: string; categoriaId?: string | null; categoria?: { nome: string; cor: string }; data: string }
type Linha = { serie: Serie; incluir: boolean; padrao: Padrao; datas: string[] }

const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']
const DIAS = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb']
const DIAS_LONGOS = ['domingo','segunda','terça','quarta','quinta','sexta','sábado']
const inp = "bg-[#0f0f0f] border border-white/[0.08] text-[#f0ede8] font-body text-[0.8rem] px-2.5 py-2 rounded-md outline-none focus:border-[#c8b99a]"
const lbl = "block font-body text-[0.62rem] tracking-[0.18em] uppercase text-[#807c77] mb-1.5"

const chipData = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number)
  const dow = new Date(iso + 'T00:00:00Z').getUTCDay()
  return `${DIAS[dow]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

export default function CopiarMesModal({ eventos, onClose, onDone }: { eventos: Evento[]; onClose: () => void; onDone: () => void }) {
  const hoje = hojeBrasilia()
  const [origem, setOrigem] = useState({ ano: hoje.getUTCFullYear(), mes: hoje.getUTCMonth() + 1 })
  const prox = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() + 1, 1))
  const [destino, setDestino] = useState({ ano: prox.getUTCFullYear(), mes: prox.getUTCMonth() + 1 })
  const [etapa, setEtapa] = useState<'config' | 'revisao'>('config')
  const [linhas, setLinhas] = useState<Linha[]>([])
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')

  const prefixo = (a: { ano: number; mes: number }) => `${a.ano}-${String(a.mes).padStart(2, '0')}`
  const doMes = (a: { ano: number; mes: number }) => eventos.filter(e => e.data.startsWith(prefixo(a)))
  const qtdOrigem = doMes(origem).length
  const existentesDestino = useMemo(() => doMes(destino), [eventos, destino]) // eslint-disable-line
  const igual = origem.ano === destino.ano && origem.mes === destino.mes

  const gerar = () => {
    const series = detectarSeries(doMes(origem), origem.ano, origem.mes)
    setLinhas(series.map(serie => ({
      serie, incluir: true, padrao: serie.padrao,
      datas: aplicarPadrao(serie.padrao, destino.ano, destino.mes),
    })))
    setMsg(''); setEtapa('revisao')
  }

  const upd = (i: number, f: (l: Linha) => Linha) => setLinhas(ls => ls.map((l, j) => j === i ? f(l) : l))
  const trocarModo = (i: number, modo: Modo) => upd(i, l => {
    const ref = l.serie.eventos[0].data.slice(0, 10)
    const base = padraoDeData(ref)
    const padrao: Padrao = { ...l.padrao, modo, ordem: modo === 'NTH' ? base.ordem : l.padrao.ordem }
    return { ...l, padrao, datas: modo === 'MANUAL' ? l.datas : aplicarPadrao(padrao, destino.ano, destino.mes) }
  })
  const mudarDiaSemana = (i: number, dow: number) => upd(i, l => {
    const padrao = { ...l.padrao, diaSemana: dow }
    return { ...l, padrao, datas: aplicarPadrao(padrao, destino.ano, destino.mes) }
  })
  const mudarDiaMes = (i: number, v: number) => upd(i, l => {
    const padrao = { ...l.padrao, diaMes: Math.min(31, Math.max(1, v || 1)) }
    return { ...l, padrao, datas: aplicarPadrao(padrao, destino.ano, destino.mes) }
  })
  const removerData = (i: number, d: string) => upd(i, l => ({ ...l, datas: l.datas.filter(x => x !== d) }))
  const addData = (i: number, d: string) => upd(i, l =>
    !d || l.datas.includes(d) ? l : { ...l, datas: [...l.datas, d].sort() })

  const conflito = (l: Linha, d: string) => ehDuplicado(existentesDestino, l.serie.eventos[0].titulo, d, l.serie.eventos[0].horario)
  const selecionadas = linhas.filter(l => l.incluir).flatMap(l => l.datas.filter(d => !conflito(l, d)).map(d => ({ l, d })))
  const totalConflitos = linhas.filter(l => l.incluir).reduce((n, l) => n + l.datas.filter(d => conflito(l, d)).length, 0)

  const confirmar = async () => {
    setSaving(true); setMsg('')
    const itens = linhas.filter(l => l.incluir).map(l => ({
      eventoId: l.serie.eventos[0].id, // dados do evento vêm do banco no servidor
      datas: l.datas.filter(d => !conflito(l, d)),
    })).filter(i => i.datas.length)
    const r = await fetch('/api/eventos/copiar-mes', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ itens }),
    })
    const d = await r.json().catch(() => ({}))
    setSaving(false)
    if (r.ok) { onDone() } else setMsg(d.error || 'Erro ao copiar.')
  }

  const selMes = (v: { ano: number; mes: number }, set: (x: { ano: number; mes: number }) => void) => (
    <div className="flex gap-2">
      <select className={inp + ' flex-1'} value={v.mes} onChange={e => set({ ...v, mes: Number(e.target.value) })}>
        {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
      <input type="number" className={inp + ' w-24'} value={v.ano} min={2000} max={2100}
        onChange={e => set({ ...v, ano: Number(e.target.value) })} />
    </div>
  )

  return (
    <Modal title="Copiar mês" onClose={onClose} size="lg">
      {etapa === 'config' ? (
        <div className="flex flex-col gap-4">
          <div><label className={lbl}>Copiar de</label>{selMes(origem, setOrigem)}</div>
          <div><label className={lbl}>Para</label>{selMes(destino, setDestino)}</div>
          <p className="font-body text-[0.75rem] text-[#888]">
            {qtdOrigem} evento{qtdOrigem !== 1 ? 's' : ''} em {MESES[origem.mes - 1]}/{origem.ano}; {existentesDestino.length} já em {MESES[destino.mes - 1]}/{destino.ano}.
          </p>
          {igual && <ErrorBox error="Origem e destino devem ser meses diferentes." />}
          <div className="flex gap-2 pt-1">
            <button disabled={igual || qtdOrigem === 0} onClick={gerar}
              className="flex-1 py-2.5 bg-[#c8b99a] text-[#0a0a0a] font-body font-medium text-[0.72rem] tracking-widest uppercase rounded-md hover:bg-[#d4c8b0] transition-all disabled:opacity-50 disabled:cursor-not-allowed">
              Detectar padrões e revisar
            </button>
            <button onClick={onClose}
              className="px-5 py-2.5 border border-white/[0.08] text-[#888] font-body text-[0.72rem] tracking-widest uppercase rounded-md hover:text-[#f0ede8] transition-all">
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="font-body text-[0.75rem] text-[#888]">
            {MESES[origem.mes - 1]}/{origem.ano} → {MESES[destino.mes - 1]}/{destino.ano}. Ajuste o padrão, remova datas ou desmarque o que não deve ir.
          </p>
          <div className="flex flex-col gap-2 max-h-[55vh] overflow-y-auto pr-1">
            {linhas.map((l, i) => {
              const ev = l.serie.eventos[0]
              const nOrig = l.serie.eventos.length
              const passouMes = l.padrao.modo === 'DIA_MES' && l.padrao.diaMes > 28 && l.datas.length === 1 && Number(l.datas[0].slice(8)) < l.padrao.diaMes
              return (
                <div key={ev.id} className={`p-3 rounded-lg border ${l.incluir ? 'border-white/[0.1] bg-[#111]' : 'border-white/[0.04] bg-[#0e0e0e] opacity-50'}`}>
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input type="checkbox" checked={l.incluir} className="mt-1 accent-[#c8b99a]"
                      onChange={e => upd(i, x => ({ ...x, incluir: e.target.checked }))} />
                    <div className="flex-1 min-w-0">
                      <div className="font-body text-[0.9rem] text-[#f0ede8]">{ev.titulo} <span className="text-[#807c77]">· {ev.horario}</span></div>
                      <div className="font-body text-[0.68rem] text-[#807c77]">
                        Origem: {l.serie.eventos.map(e => chipData(e.data.slice(0, 10))).join(', ')} · detectado: {descreverPadrao(l.serie.padrao)}
                      </div>
                    </div>
                  </label>
                  {l.incluir && (
                    <div className="mt-3 pl-7 flex flex-col gap-2">
                      <div className="flex flex-wrap gap-2 items-center">
                        <select className={inp} value={l.padrao.modo} onChange={e => trocarModo(i, e.target.value as Modo)}>
                          <option value="SEMANAL">Toda semana</option>
                          <option value="NTH">N-ésima ocorrência do mês</option>
                          <option value="ULTIMA">Última ocorrência do mês</option>
                          <option value="DIA_MES">Dia fixo do mês</option>
                          <option value="MANUAL">Escolher datas</option>
                        </select>
                        {l.padrao.modo === 'NTH' && (
                          <select className={inp} value={l.padrao.ordem}
                            onChange={e => { const ordem = Number(e.target.value); upd(i, x => { const padrao = { ...x.padrao, ordem }; return { ...x, padrao, datas: aplicarPadrao(padrao, destino.ano, destino.mes) } }) }}>
                            {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}ª</option>)}
                          </select>
                        )}
                        {(l.padrao.modo === 'SEMANAL' || l.padrao.modo === 'NTH' || l.padrao.modo === 'ULTIMA') && (
                          <select className={inp} value={l.padrao.diaSemana} onChange={e => mudarDiaSemana(i, Number(e.target.value))}>
                            {DIAS_LONGOS.map((d, n) => <option key={d} value={n}>{d}</option>)}
                          </select>
                        )}
                        {l.padrao.modo === 'DIA_MES' && (
                          <input type="number" min={1} max={31} className={inp + ' w-20'} value={l.padrao.diaMes}
                            onChange={e => mudarDiaMes(i, Number(e.target.value))} />
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        {l.datas.length === 0 && <span className="font-body text-[0.72rem] text-orange-400">Nenhuma data neste mês (ex.: não há 5ª ocorrência).</span>}
                        {l.datas.map(d => {
                          const c = conflito(l, d)
                          return (
                            <span key={d} title={c ? 'Já existe um evento igual nesta data — será ignorado' : undefined}
                              className={`inline-flex items-center gap-1.5 font-body text-[0.72rem] px-2 py-1 rounded-full border ${c ? 'border-orange-500/40 text-orange-400 line-through' : 'border-[#c8b99a]/30 text-[#c8b99a]'}`}>
                              {chipData(d)}{c && ' · já existe'}
                              <button onClick={() => removerData(i, d)} className="text-[#807c77] hover:text-red-400" aria-label="Remover data">×</button>
                            </span>
                          )
                        })}
                        <input type="date" className={inp + ' !py-1 !text-[0.72rem]'} aria-label="Adicionar data"
                          min={fmt(destino.ano, destino.mes, 1)} max={fmt(destino.ano, destino.mes, 31)}
                          value="" onChange={e => addData(i, e.target.value)} />
                      </div>
                      {passouMes && <p className="font-body text-[0.65rem] text-[#777]">Mês mais curto: usando o último dia do mês.</p>}
                      {nOrig > 1 && l.padrao.modo !== 'SEMANAL' && <p className="font-body text-[0.65rem] text-[#777]">{nOrig} eventos de origem; será copiado como um só padrão.</p>}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06] font-body text-[0.8rem] text-[#aaa]">
            Pré-visualização: serão criados <strong className="text-[#f0ede8]">{selecionadas.length}</strong> evento{selecionadas.length !== 1 ? 's' : ''} em {MESES[destino.mes - 1]}/{destino.ano}
            {totalConflitos > 0 && <> · <span className="text-orange-400">{totalConflitos} ignorado{totalConflitos > 1 ? 's' : ''} por já existir{totalConflitos > 1 ? 'em' : ''}</span></>}.
            <div className="text-[0.68rem] text-[#807c77] mt-1">Copia título, descrição, horário, categoria e destaque. Não copia inscrições.</div>
          </div>
          <ErrorBox error={msg} />
          <div className="flex gap-2">
            <button onClick={confirmar} disabled={saving || selecionadas.length === 0}
              className="flex-1 py-2.5 bg-[#c8b99a] text-[#0a0a0a] font-body font-medium text-[0.72rem] tracking-widest uppercase rounded-md hover:bg-[#d4c8b0] transition-all disabled:opacity-50 disabled:cursor-not-allowed">
              {saving ? 'Copiando...' : `Confirmar cópia (${selecionadas.length})`}
            </button>
            <button onClick={() => setEtapa('config')}
              className="px-5 py-2.5 border border-white/[0.08] text-[#888] font-body text-[0.72rem] tracking-widest uppercase rounded-md hover:text-[#f0ede8] transition-all">
              Voltar
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
