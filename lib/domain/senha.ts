// Regras de senha (puras, testáveis).
const COMUNS = new Set([
  '1234567890', '12345678910', '0123456789', 'qwertyuiop', 'asdfghjkl1', 'password12', 'password123', 'senha12345',
  'senha123456', 'abc1234567', 'admin12345', 'admin123456', 'mudar12345', 'brasil2024', 'brasil2025', 'brasil2026',
  'igreja1234', 'igreja12345', 'deus123456', 'jesus12345', 'iloveyou12', 'q1w2e3r4t5', '1q2w3e4r5t', 'abcd123456',
])

export const SENHA_MIN = 10
export const SENHA_MAX = 200

/** Retorna a mensagem de erro, ou null se a senha é aceitável. */
export function validarSenha(senha: unknown, contexto?: { username?: string; email?: string | null }): string | null {
  if (typeof senha !== 'string') return 'Senha inválida.'
  if (senha.length < SENHA_MIN) return `A senha deve ter no mínimo ${SENHA_MIN} caracteres.`
  if (senha.length > SENHA_MAX) return `A senha deve ter no máximo ${SENHA_MAX} caracteres.`
  if (!/[A-Za-zÀ-ÿ]/.test(senha) || !/\d/.test(senha)) return 'A senha deve ter letras e números.'
  if (/^(.)\1+$/.test(senha)) return 'Escolha uma senha menos previsível.'
  const baixa = senha.toLowerCase()
  if (COMUNS.has(baixa)) return 'Essa senha é muito comum. Escolha outra.'
  const user = contexto?.username?.toLowerCase()
  if (user && user.length >= 3 && baixa.includes(user)) return 'A senha não pode conter o nome de usuário.'
  const local = contexto?.email?.split('@')[0]?.toLowerCase()
  if (local && local.length >= 4 && baixa.includes(local)) return 'A senha não pode conter o seu e-mail.'
  return null
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/
export function normalizarEmail(v: unknown): { ok: true; email: string | null } | { ok: false; error: string } {
  if (v === undefined || v === null || v === '') return { ok: true, email: null }
  if (typeof v !== 'string') return { ok: false, error: 'E-mail inválido.' }
  const e = v.trim().toLowerCase()
  if (e.length > 200 || !EMAIL.test(e)) return { ok: false, error: 'E-mail inválido.' }
  return { ok: true, email: e }
}
