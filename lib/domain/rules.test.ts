import { describe, test, expect, vi, afterEach } from 'vitest'
import {
  getRoleLevel, canManageUser, canDeleteUser, isEventoEncerrado, isEventoEsgotado,
  validateParticipanteNome, validateUsername, validateSexo, validateIdade, gerarOcorrencias, normalizarNome,
} from './rules'

afterEach(() => vi.useRealTimers())

describe('papéis e permissões', () => {
  test('hierarquia SUPERADMIN > ADMIN > EDITOR; papel desconhecido vale 0', () => {
    expect(getRoleLevel('SUPERADMIN')).toBeGreaterThan(getRoleLevel('ADMIN'))
    expect(getRoleLevel('ADMIN')).toBeGreaterThan(getRoleLevel('EDITOR'))
    expect(getRoleLevel('HACKER')).toBe(0)
  })

  test('só gerencia quem está abaixo na hierarquia', () => {
    expect(canManageUser('SUPERADMIN', 'ADMIN')).toBe(true)
    expect(canManageUser('ADMIN', 'EDITOR')).toBe(true)
    expect(canManageUser('ADMIN', 'ADMIN')).toBe(false)
    expect(canManageUser('EDITOR', 'EDITOR')).toBe(false)
    expect(canManageUser('EDITOR', 'ADMIN')).toBe(false)
  })

  test.each([
    ['ninguém exclui a própria conta', ['u1', 'SUPERADMIN', 'u1', 'EDITOR'], false, 'própria conta'],
    ['Super Admin não pode ser excluído', ['u1', 'SUPERADMIN', 'u2', 'SUPERADMIN'], false, 'Super Admin'],
    ['admin não exclui admin', ['u1', 'ADMIN', 'u2', 'ADMIN'], false, 'Somente o Super Admin'],
    ['editor não exclui ninguém', ['u1', 'EDITOR', 'u2', 'EDITOR'], false, 'Sem permissão'],
    ['admin exclui editor', ['u1', 'ADMIN', 'u2', 'EDITOR'], true, undefined],
    ['super admin exclui admin', ['u1', 'SUPERADMIN', 'u2', 'ADMIN'], true, undefined],
  ] as const)('canDeleteUser: %s', (_n, [a, ar, t, tr], allowed, reason) => {
    const r = canDeleteUser(a, ar, t, tr)
    expect(r.allowed).toBe(allowed)
    if (reason) expect(r.reason).toContain(reason)
    else expect(r.reason).toBeUndefined()
  })
})

describe('eventos', () => {
  test('encerrado só depois da data de encerramento', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-10T12:00:00Z'))
    expect(isEventoEncerrado(new Date('2026-06-10T11:59:59Z'))).toBe(true)
    expect(isEventoEncerrado(new Date('2026-06-10T12:00:01Z'))).toBe(false)
  })

  test('esgotado quando inscrições atingem as vagas; sem limite nunca esgota', () => {
    expect(isEventoEsgotado(9, 10)).toBe(false)
    expect(isEventoEsgotado(10, 10)).toBe(true)
    expect(isEventoEsgotado(11, 10)).toBe(true)
    expect(isEventoEsgotado(10_000, null)).toBe(false)
  })
})

describe('validações de participante e usuário', () => {
  test('nome exige nome e sobrenome e limite de tamanho', () => {
    expect(validateParticipanteNome('')).toMatch(/obrigatório/)
    expect(validateParticipanteNome('   ')).toMatch(/obrigatório/)
    expect(validateParticipanteNome('Maria')).toMatch(/sobrenome/)
    expect(validateParticipanteNome('Maria Silva')).toBeNull()
    expect(validateParticipanteNome('  Maria   da   Silva ')).toBeNull()
    expect(validateParticipanteNome('A ' + 'b'.repeat(199))).toMatch(/longo/)
  })

  test('username: 3 a 50 caracteres seguros', () => {
    expect(validateUsername('')).toMatch(/obrigatório/)
    expect(validateUsername('ab')).toMatch(/inválido/)
    expect(validateUsername('joao.silva_1-x')).toBeNull()
    expect(validateUsername('joão')).toMatch(/inválido/)
    expect(validateUsername('a b c')).toMatch(/inválido/)
    expect(validateUsername('x'.repeat(51))).toMatch(/inválido/)
  })

  test('sexo aceita apenas M ou F', () => {
    expect(validateSexo('M')).toBeNull()
    expect(validateSexo('F')).toBeNull()
    expect(validateSexo('m')).not.toBeNull()
    expect(validateSexo('X')).not.toBeNull()
  })

  test('idade inteira entre 0 e 150 (aceita string numérica)', () => {
    expect(validateIdade(0)).toBeNull()
    expect(validateIdade('42')).toBeNull()
    expect(validateIdade(150)).toBeNull()
    expect(validateIdade(-1)).not.toBeNull()
    expect(validateIdade(151)).not.toBeNull()
    expect(validateIdade(12.5)).not.toBeNull()
    expect(validateIdade('abc')).not.toBeNull()
  })
})

describe('gerarOcorrencias', () => {
  const d = (s: string) => new Date(s + 'T00:00:00Z')
  const iso = (ds: Date[]) => ds.map(x => x.toISOString().slice(0, 10))

  test('sem recorrência devolve só a data inicial', () => {
    expect(iso(gerarOcorrencias(d('2026-01-05'), 'NENHUMA', null))).toEqual(['2026-01-05'])
  })

  test('semanal inclui a data final quando cai no ritmo', () => {
    expect(iso(gerarOcorrencias(d('2026-01-05'), 'SEMANAL', d('2026-01-26'))))
      .toEqual(['2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26'])
  })

  test('quinzenal pula 14 dias', () => {
    expect(iso(gerarOcorrencias(d('2026-01-05'), 'QUINZENAL', d('2026-02-10'))))
      .toEqual(['2026-01-05', '2026-01-19', '2026-02-02'])
  })

  test('mensal avança um mês por vez', () => {
    expect(gerarOcorrencias(d('2026-01-10'), 'MENSAL', d('2026-04-10'))).toHaveLength(4)
  })

  test('sem data final usa 3 meses à frente', () => {
    const r = gerarOcorrencias(d('2026-01-05'), 'SEMANAL', null)
    expect(r.length).toBeGreaterThanOrEqual(13)
    expect(r.length).toBeLessThanOrEqual(14)
  })

  test('nunca gera mais de 52 ocorrências', () => {
    expect(gerarOcorrencias(d('2026-01-01'), 'SEMANAL', d('2030-01-01'))).toHaveLength(52)
  })

  test('não altera a data de início recebida', () => {
    const inicio = d('2026-01-05')
    gerarOcorrencias(inicio, 'SEMANAL', d('2026-03-01'))
    expect(inicio.toISOString().slice(0, 10)).toBe('2026-01-05')
  })
})

test('normalizarNome remove acentos, caixa e espaços extras', () => {
  expect(normalizarNome('  JOSÉ   da  Conceição ')).toBe('jose da conceicao')
  expect(normalizarNome('Ângela Müller')).toBe('angela muller')
})
