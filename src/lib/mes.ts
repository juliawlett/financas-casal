// Regras do mês — as mesmas da planilha.
// Um mês é um índice inteiro: ano * 12 + (mês - 1). Evita problemas de fuso com Date.
import type { Despesa, Divida, Divisao, Membro, OfertaDivida, Receita, Teto } from './tipos'

export type MesIdx = number

export const idx = (iso: string): MesIdx => {
  const [a, m] = iso.split('-').map(Number)
  return a * 12 + (m - 1)
}

export const mesAtual = (hoje = new Date()): MesIdx => hoje.getFullYear() * 12 + hoje.getMonth()

export const primeiroDia = (m: MesIdx): string =>
  `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01`

/** "janeiro de 2027" */
export const rotuloMes = (m: MesIdx): string =>
  new Date(Math.floor(m / 12), m % 12, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

/** "Janeiro de 2027" */
export const tituloMes = (m: MesIdx): string => {
  const t = rotuloMes(m)
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export const rotuloCurto = (m: MesIdx): string => {
  const t = new Date(Math.floor(m / 12), m % 12, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
  return `${t}/${String(Math.floor(m / 12)).slice(2)}`
}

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

/** Quanto já venceu (considera pago) até a data de hoje, pelo dia do vencimento. */
export function pagoAteHoje(d: Periodo & Pick<Despesa, 'valor'>, hoje = new Date()): number {
  const i = idx(d.inicio)
  const dia = Number(d.inicio.slice(8, 10))
  const agora = mesAtual(hoje)
  const ultimoVencido = hoje.getDate() >= dia ? agora : agora - 1
  const fim = Math.min(ultimoMes(d), ultimoVencido)
  return fim >= i ? d.valor * (fim - i + 1) : 0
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
  mes: MesIdx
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
  return { mes: m, despesas: doMes, totalDespesas, totalReceitas, sobra: totalReceitas - totalDespesas, pessoas }
}

/** Resumos de n meses seguidos a partir de inicio. */
export const projecao = (
  despesas: Despesa[], receitas: Receita[], membros: Membro[], divisao: Divisao, inicio: MesIdx, n = 12,
): ResumoMes[] => Array.from({ length: n }, (_, k) => resumoDoMes(despesas, receitas, membros, divisao, inicio + k))

/** Sobra de quem está sendo visto: 'casa' ou um user_id. */
export const sobraDe = (r: ResumoMes, quem: string): number =>
  quem === 'casa' ? r.sobra : r.pessoas.find(p => p.user_id === quem)?.sobra ?? 0

export interface Meta {
  mesesNoVermelho: number
  faltaParaZero: number
  faltaParaMeta: number
  extraPorMes: number
  acumulado: number[]
  saldoFinal: number
  menorAcumulado: number
  voltaAoPositivo: number | null // posição no array, ou null se nunca fica negativo / nunca volta
}

export function meta(sobras: number[], metaMensal: number): Meta {
  let soma = 0
  const acumulado = sobras.map(s => (soma += s))
  const faltaParaMeta = sobras.reduce((t, s) => t + Math.max(0, metaMensal - s), 0)
  let voltaAoPositivo: number | null = null
  let ficouNegativo = false
  acumulado.forEach((a, i) => {
    if (a < 0) { ficouNegativo = true; voltaAoPositivo = null }
    else if (ficouNegativo && voltaAoPositivo === null) voltaAoPositivo = i
  })
  return {
    mesesNoVermelho: sobras.filter(s => s < 0).length,
    faltaParaZero: sobras.reduce((t, s) => t + Math.max(0, -s), 0),
    faltaParaMeta,
    extraPorMes: sobras.length ? faltaParaMeta / sobras.length : 0,
    acumulado,
    saldoFinal: soma,
    menorAcumulado: acumulado.length ? Math.min(...acumulado) : 0,
    voltaAoPositivo,
  }
}

/** Gasto do mês numa categoria, para comparar com o teto. */
export function gastoNaCategoria(r: ResumoMes, t: Pick<Teto, 'categoria' | 'pessoa_id'>): number {
  const doMes = r.despesas.filter(d => d.categoria === t.categoria)
  if (!t.pessoa_id) return doMes.reduce((s, d) => s + d.valor, 0)
  const p = r.pessoas.find(x => x.user_id === t.pessoa_id)
  return p ? doMes.reduce((s, d) => s + parteDe(d, p.user_id, p.parteDaCasa), 0) : 0
}

export type SituacaoTeto = 'passou' | 'perto' | 'dentro'
export const situacaoTeto = (gasto: number, teto: number): SituacaoTeto =>
  gasto > teto ? 'passou' : gasto >= teto * 0.8 ? 'perto' : 'dentro'

export interface ResumoDivida {
  ofertaAtual: OfertaDivida | null
  ofertaAnterior: OfertaDivida | null
  menorOferta: number | null
  desconto: number | null // 0..1
  jaPago: number
  base: number // oferta atual, ou valor cheio sem oferta
  faltaPagar: number
  andamento: number // 0..1
}

export function resumoDivida(d: Divida, ofertas: OfertaDivida[], despesas: Despesa[], hoje = new Date()): ResumoDivida {
  const minhas = ofertas.filter(o => o.divida_id === d.id).sort((a, b) => a.mes.localeCompare(b.mes))
  const ofertaAtual = minhas.at(-1) ?? null
  const ofertaAnterior = minhas.at(-2) ?? null
  const jaPagoLancado = despesas.filter(x => x.divida_id === d.id).reduce((s, x) => s + pagoAteHoje(x, hoje), 0)
  const base = ofertaAtual?.valor ?? d.valor_cheio
  const jaPago = d.status === 'quitada' ? Math.max(base, jaPagoLancado) : jaPagoLancado
  return {
    ofertaAtual,
    ofertaAnterior,
    menorOferta: minhas.length ? Math.min(...minhas.map(o => o.valor)) : null,
    desconto: ofertaAtual ? 1 - ofertaAtual.valor / d.valor_cheio : null,
    jaPago,
    base,
    faltaPagar: d.status === 'quitada' ? 0 : Math.max(0, base - jaPago),
    andamento: base > 0 ? Math.min(1, jaPago / base) : 0,
  }
}
