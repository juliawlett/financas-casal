// Regras do mês — as mesmas da planilha.
// Um mês é um índice inteiro: ano * 12 + (mês - 1). Evita problemas de fuso com Date.
import type { Despesa, Divisao, Membro, Receita } from './tipos'

export type MesIdx = number

export const idx = (iso: string): MesIdx => {
  const [a, m] = iso.split('-').map(Number)
  return a * 12 + (m - 1)
}

export const mesAtual = (hoje = new Date()): MesIdx => hoje.getFullYear() * 12 + hoje.getMonth()

export const primeiroDia = (m: MesIdx): string =>
  `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01`

export const rotuloMes = (m: MesIdx): string =>
  new Date(Math.floor(m / 12), m % 12, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

type Periodo = Pick<Despesa, 'tipo' | 'inicio' | 'parcelas' | 'parar_em'>

export function ultimoMes(d: Periodo): MesIdx {
  const i = idx(d.inicio)
  if (d.tipo === 'avista') return i
  if (d.tipo === 'parcelada') return i + Math.max(1, d.parcelas ?? 1) - 1
  return d.parar_em ? idx(d.parar_em) : Number.POSITIVE_INFINITY
}

export const entraNoMes = (d: Periodo, m: MesIdx): boolean => idx(d.inicio) <= m && ultimoMes(d) >= m

export function situacao(d: Periodo, m: MesIdx): string {
  const k = m - idx(d.inicio) + 1
  if (k < 1) return 'Ainda não começou'
  if (m > ultimoMes(d)) return d.tipo === 'fixa' ? 'Encerrada' : 'Quitada'
  if (d.tipo === 'parcelada') return `${k} de ${d.parcelas}`
  return d.tipo === 'fixa' ? 'Todo mês' : 'Só este mês'
}

/** Quanto falta pagar de uma parcelada, contando a parcela do mês m. */
export function faltaPagar(d: Periodo & Pick<Despesa, 'valor'>, m: MesIdx): number {
  if (d.tipo !== 'parcelada' || !d.parcelas) return 0
  const k = m - idx(d.inicio) + 1
  if (k < 1) return d.valor * d.parcelas
  if (k > d.parcelas) return 0
  return d.valor * (d.parcelas - k + 1)
}

export function receitaNoMes(r: Pick<Receita, 'tipo' | 'inicio' | 'parar_em'>, m: MesIdx): boolean {
  const i = idx(r.inicio)
  if (r.tipo === 'avulsa') return i === m
  return i <= m && (!r.parar_em || idx(r.parar_em) >= m)
}

export interface ResumoPessoa extends Membro {
  renda: number
  parteDaCasa: number // 0..1
  gastos: number
  sobra: number
}

export interface ResumoMes {
  despesas: Despesa[]
  totalDespesas: number
  totalReceitas: number
  sobra: number
  pessoas: ResumoPessoa[]
}

/** Parte de uma despesa que cabe a uma pessoa no mês. */
export const parteDe = (d: Despesa, userId: string, parteDaCasa: number): number =>
  d.de_quem === 'casal' ? d.valor * parteDaCasa : d.pessoa_id === userId ? d.valor : 0

export function resumoDoMes(
  despesas: Despesa[], receitas: Receita[], membros: Membro[], divisao: Divisao, m: MesIdx,
): ResumoMes {
  const renda = new Map(membros.map(p => [p.user_id, 0]))
  for (const r of receitas) {
    if (receitaNoMes(r, m) && renda.has(r.pessoa_id)) renda.set(r.pessoa_id, renda.get(r.pessoa_id)! + r.valor)
  }
  const totalReceitas = [...renda.values()].reduce((s, v) => s + v, 0)
  const parte = (uid: string) =>
    divisao === 'meio_a_meio' || totalReceitas === 0 ? 1 / Math.max(1, membros.length) : renda.get(uid)! / totalReceitas

  const doMes = despesas.filter(d => entraNoMes(d, m))
  const totalDespesas = doMes.reduce((s, d) => s + d.valor, 0)
  const pessoas = membros.map(p => {
    const parteDaCasa = parte(p.user_id)
    const gastos = doMes.reduce((s, d) => s + parteDe(d, p.user_id, parteDaCasa), 0)
    const r = renda.get(p.user_id)!
    return { ...p, renda: r, parteDaCasa, gastos, sobra: r - gastos }
  })
  return { despesas: doMes, totalDespesas, totalReceitas, sobra: totalReceitas - totalDespesas, pessoas }
}
