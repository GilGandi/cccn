// Entidades do domínio — puras, sem dependências externas

export type Role = 'SUPERADMIN' | 'ADMIN' | 'EDITOR'

export interface UserEntity {
  id: string
  name: string
  username: string
  role: Role
  perfilId: string | null
  createdAt: Date
}

export interface PermissoesMap {
  agenda?: boolean
  avisos?: boolean
  galeria?: boolean
  palavras?: boolean
  louvor?: boolean
  links?: boolean
  lideres?: boolean
  inscricoes?: boolean
  participantes?: boolean
  usuarios?: boolean
  configuracoes?: boolean
  perfis?: boolean
}

export type RecorrenciaType = 'NENHUMA' | 'SEMANAL' | 'QUINZENAL' | 'MENSAL'

export type SexoType = 'M' | 'F'

