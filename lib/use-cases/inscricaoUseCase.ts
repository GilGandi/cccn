import { prisma } from '@/lib/prisma'
import { participanteRepository } from '@/lib/repositories/participanteRepository'
import { inscricaoRepository } from '@/lib/repositories/inscricaoRepository'
import {
  isEventoEncerrado,
  isEventoEsgotado,
  validateParticipanteNome,
  validateSexo,
  validateIdade,
  normalizarNome,
} from '@/lib/domain/rules'

interface InscricaoInput {
  nome?: unknown
  sexo?: unknown
  idade?: unknown
  logradouro?: unknown
  numero?: unknown
  bairro?: unknown
  cidade?: unknown
  estado?: unknown
}

const txt = (v: unknown, max: number): string | null =>
  typeof v === 'string' ? v.trim().slice(0, max) || null : null

/**
 * Inscrição pública. Segurança:
 *  - nunca altera dados de um participante já cadastrado (antes sexo/idade eram sobrescritos pelo nome);
 *  - a resposta de sucesso é IDÊNTICA, esteja a pessoa já inscrita ou não (sem id de inscrição),
 *    para que ninguém consiga descobrir "fulano está inscrito?" pelo formulário.
 */
type ResultadoInscricao =
  | { ok: true; inscricao: { participante: { nome: string } } }
  | { ok: false; error: string; status: number }

export async function executarInscricao(eventoId: string, input: InscricaoInput): Promise<ResultadoInscricao> {
  const evento = await prisma.eventoInscricao.findUnique({ where: { id: eventoId } })
  if (!evento) return { ok: false, error: 'Evento não encontrado.', status: 404 }
  if (!evento.ativo) return { ok: false, error: 'Evento encerrado.', status: 400 }
  if (isEventoEncerrado(evento.dataEncerramento))
    return { ok: false, error: 'Período de inscrição encerrado.', status: 400 }

  const count = await inscricaoRepository.countByEvento(eventoId)
  if (isEventoEsgotado(count, evento.vagas))
    return { ok: false, error: 'Vagas esgotadas.', status: 400 }

  const nome = typeof input.nome === 'string' ? input.nome : ''
  const nomeError = validateParticipanteNome(nome)
  if (nomeError) return { ok: false, error: nomeError, status: 400 }

  const temSexo = input.sexo !== undefined && input.sexo !== null && input.sexo !== ''
  const temIdade = input.idade !== undefined && input.idade !== null && input.idade !== ''
  if (evento.sexoObrig && !temSexo)
    return { ok: false, error: 'Sexo é obrigatório para este evento.', status: 400 }
  if (evento.idadeObrig && !temIdade)
    return { ok: false, error: 'Idade é obrigatória para este evento.', status: 400 }
  const logradouro = txt(input.logradouro, 200), bairro = txt(input.bairro, 100), cidade = txt(input.cidade, 100)
  if (evento.enderecoObrig && (!logradouro || !bairro || !cidade))
    return { ok: false, error: 'Endereço é obrigatório para este evento.', status: 400 }
  if (temSexo) {
    const sexoError = validateSexo(String(input.sexo))
    if (sexoError) return { ok: false, error: sexoError, status: 400 }
  }
  if (temIdade) {
    const idadeError = validateIdade(input.idade)
    if (idadeError) return { ok: false, error: idadeError, status: 400 }
  }

  const nomeNorm = normalizarNome(nome)
  const existente = await participanteRepository.findByNomeApenas(nomeNorm)

  // Resposta pública única: nada nela distingue "inscrição nova" de "já estava inscrito"
  const sucesso: ResultadoInscricao = { ok: true, inscricao: { participante: { nome: nome.trim().slice(0, 200) } } }

  if (existente) {
    const dup = await inscricaoRepository.findDuplicate(existente.id, eventoId)
    if (dup) return sucesso
  }

  // Participante existente é reaproveitado SEM alterar seus dados; novo participante guarda os dados informados
  const participanteId = existente
    ? existente.id
    : (await participanteRepository.create({
        nome: nome.trim().slice(0, 200),
        sexo: temSexo ? String(input.sexo) : null,
        idade: temIdade ? Number(input.idade) : null,
        logradouro, numero: txt(input.numero, 20), bairro, cidade, estado: txt(input.estado, 50),
      })).id

  await inscricaoRepository.create(participanteId, eventoId, null)
  // Não devolve id nem dados do participante cadastrado (só o nome digitado, para a tela de confirmação)
  return sucesso
}
