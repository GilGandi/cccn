'use client'
import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Image from 'next/image'

function Form() {
  const token = useSearchParams().get('token') || ''
  const [senha, setSenha] = useState('')
  const [conf, setConf] = useState('')
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState(false)

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (senha !== conf) { setErro('As senhas não conferem.'); return }
    setLoading(true); setErro('')
    try {
      const r = await fetch('/api/senha/redefinir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, senha }) })
      const d = await r.json().catch(() => ({}))
      if (r.ok) setOk(true); else setErro(d.error || 'Não foi possível redefinir.')
    } catch { setErro('Erro de conexão. Tente novamente.') }
    setLoading(false)
  }

  if (ok) return (
    <div className="text-center">
      <p className="font-body text-[0.85rem] text-[#c8b99a] bg-[#c8b99a]/[0.06] px-3 py-3 rounded-md">Senha alterada. Você já pode entrar com a nova senha.</p>
      <a href="/admin/login" className="inline-block mt-6 font-body text-[0.75rem] tracking-widest uppercase text-[#c8b99a] hover:underline">Ir para o login</a>
    </div>
  )
  if (!token) return <p className="font-body text-[0.85rem] text-red-400 text-center">Link inválido. <a href="/admin/esqueci-senha" className="underline">Peça um novo</a>.</p>
  return (
    <form onSubmit={enviar} className="flex flex-col gap-5">
      <input type="password" value={senha} onChange={e => setSenha(e.target.value)} required placeholder="nova senha (mín. 10, letras e números)" autoComplete="new-password" className="bg-[#111] border border-[rgba(240,237,232,0.12)] text-[#f0ede8] font-body text-[0.9rem] px-4 py-3 outline-none focus:border-[#c8b99a] transition-colors rounded-md placeholder:text-[#807c77] disabled:opacity-40" />
      <input type="password" value={conf} onChange={e => setConf(e.target.value)} required placeholder="repita a nova senha" autoComplete="new-password" className="bg-[#111] border border-[rgba(240,237,232,0.12)] text-[#f0ede8] font-body text-[0.9rem] px-4 py-3 outline-none focus:border-[#c8b99a] transition-colors rounded-md placeholder:text-[#807c77] disabled:opacity-40" />
      {erro && <p className="font-body text-[0.8rem] text-red-400 text-center bg-red-500/[0.06] px-3 py-2 rounded-md">{erro}</p>}
      <button type="submit" disabled={loading} className="mt-2 py-3 bg-[#c8b99a] text-[#0a0a0a] font-body font-medium text-[0.72rem] tracking-widest uppercase rounded-md hover:bg-[#d4c8b0] transition-colors disabled:opacity-60">{loading ? 'Salvando...' : 'Salvar nova senha'}</button>
    </form>
  )
}

export default function RedefinirSenha() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-10">
          <Image src="/logo.png" alt="CCCN" width={64} height={64} className="rounded-full mb-4" />
          <h1 className="font-display text-[1.6rem] text-[#f0ede8]">Nova senha</h1>
        </div>
        <Suspense fallback={null}><Form /></Suspense>
      </div>
    </div>
  )
}
