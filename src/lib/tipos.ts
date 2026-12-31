export type TipoDespesa = 'avista' | 'parcelada' | 'fixa'
export type TipoReceita = 'fixa' | 'avulsa'
export type Divisao = 'proporcional' | 'meio_a_meio'
export type StatusDivida = 'avaliar' | 'esperar_desconto' | 'negociando' | 'acordo_fechado' | 'quitada'

export interface Lar {
  id: string
  nome: string
  codigo_convite: string
  divisao: Divisao
  reserva_mensal: number
  folga_mensal: number
  inicio_controle: string // YYYY-MM-01: meses antes disso não contam
}

export type Papel = 'admin' | 'membro'

export interface Membro {
  user_id: string
  nome: string
  papel?: Papel
}

export interface Cartao {
  id: string
  nome: string
  dono_id: string | null
  limite: number | null
  dia_vencimento: number | null
  ativo: boolean
}

export interface Despesa {
  id: string
  descricao: string
  valor: number
  de_quem: 'casal' | 'pessoal'
  pessoa_id: string | null
  cartao_id: string | null
  tipo: TipoDespesa
  inicio: string // YYYY-MM-DD: 1ª fatura ou vencimento
  parcelas: number | null
  parar_em: string | null
  categoria: string
  divida_id: string | null
}

export interface Receita {
  id: string
  descricao: string
  valor: number
  pessoa_id: string
  tipo: TipoReceita
  inicio: string
  parar_em: string | null
}

export interface Divida {
  id: string
  pessoa_id: string
  nome: string
  valor_cheio: number
  status: StatusDivida
  no_serasa: boolean
  observacao: string | null
}

export interface OfertaDivida {
  id: string
  divida_id: string
  mes: string // YYYY-MM-01
  valor: number
  vale_ate: string | null
}

export interface Teto {
  id: string
  categoria: string
  pessoa_id: string | null
  valor: number
}

export const CATEGORIAS = [
  'Moradia', 'Contas da casa', 'Mercado', 'Delivery e restaurantes', 'Móveis e eletro',
  'Transporte', 'Saúde', 'Educação', 'Assinaturas', 'Compras', 'Lazer', 'Pets', 'Dívidas', 'Outros',
] as const

export const TIPOS_DESPESA: Record<TipoDespesa, string> = {
  avista: 'À vista',
  parcelada: 'Parcelada',
  fixa: 'Fixa (todo mês)',
}

export const STATUS_DIVIDA: Record<StatusDivida, string> = {
  avaliar: 'Avaliar',
  esperar_desconto: 'Esperar desconto',
  negociando: 'Negociando',
  acordo_fechado: 'Acordo fechado',
  quitada: 'Quitada',
}
