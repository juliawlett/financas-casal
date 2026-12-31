export type TipoDespesa = 'avista' | 'parcelada' | 'fixa'
export type TipoReceita = 'fixa' | 'avulsa'
export type Divisao = 'proporcional' | 'meio_a_meio'

export interface Lar {
  id: string
  nome: string
  codigo_convite: string
  divisao: Divisao
}

export interface Membro {
  user_id: string
  nome: string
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

export const CATEGORIAS = [
  'Moradia', 'Contas da casa', 'Mercado', 'Delivery e restaurantes', 'Móveis e eletro',
  'Transporte', 'Saúde', 'Educação', 'Assinaturas', 'Compras', 'Lazer', 'Pets', 'Dívidas', 'Outros',
] as const

export const TIPOS_DESPESA: Record<TipoDespesa, string> = {
  avista: 'À vista',
  parcelada: 'Parcelada',
  fixa: 'Fixa (todo mês)',
}
