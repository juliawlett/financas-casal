import type { Dados } from '../pages/Casa'
import { entraNoMes, gastoNaCategoria, idx, mesAtual, projecao, resumoDoMes, situacaoTeto, tituloMes, type MesIdx } from './mes'
import { reais } from './formato'

export interface Vencimento {
  id: string
  titulo: string
  data: Date
  valor: number
  tipo: 'fatura' | 'conta'
  categoria: string
}

const dataNoMes = (m: MesIdx, dia: number) => {
  const a = Math.floor(m / 12), mm = m % 12
  const ultimo = new Date(a, mm + 1, 0).getDate()
  return new Date(a, mm, Math.min(dia, ultimo))
}

const meiaNoite = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
export const diasAte = (d: Date, hoje = new Date()) => Math.round((meiaNoite(d).getTime() - meiaNoite(hoje).getTime()) / 86400000)

/** Contas e faturas que vencem entre hoje e daqui a `dias` dias. Gastos no cartão viram uma fatura por cartão. */
export function proximosVencimentos(dados: Dados, hoje = new Date(), dias = 30): Vencimento[] {
  const inicio = idx(dados.lar.inicio_controle)
  const agora = Math.max(mesAtual(hoje), inicio)
  const lista: Vencimento[] = []
  for (const m of [agora, agora + 1, agora + 2]) {
    const faturas = new Map<string, Vencimento>()
    for (const d of dados.despesas) {
      if (!entraNoMes(d, m) || d.valor <= 0) continue
      const dia = Number(d.inicio.slice(8, 10))
      if (d.cartao_id) {
        const c = dados.cartoes.find(x => x.id === d.cartao_id)
        const f = faturas.get(d.cartao_id)
        if (f) f.valor += d.valor
        else faturas.set(d.cartao_id, { id: `f-${d.cartao_id}-${m}`, titulo: `Fatura ${c?.nome ?? 'do cartão'}`, data: dataNoMes(m, c?.dia_vencimento ?? dia), valor: d.valor, tipo: 'fatura', categoria: 'Cartão' })
      } else {
        lista.push({ id: `${d.id}-${m}`, titulo: d.descricao, data: dataNoMes(m, dia), valor: d.valor, tipo: 'conta', categoria: d.categoria })
      }
    }
    lista.push(...faturas.values())
  }
  return lista
    .filter(v => { const n = diasAte(v.data, hoje); return n >= 0 && n <= dias && mesAtual(v.data) >= inicio })
    .sort((a, b) => a.data.getTime() - b.data.getTime() || b.valor - a.valor)
}

export interface Alerta {
  id: string
  tom: 'ruim' | 'atencao' | 'info'
  titulo: string
  detalhe: string
}

export function gerarAlertas(dados: Dados, hoje = new Date()): Alerta[] {
  // Antes do início do controle, os alertas olham para o primeiro mês controlado
  const agora = Math.max(mesAtual(hoje), idx(dados.lar.inicio_controle))
  const r = resumoDoMes(dados.despesas, dados.receitas, dados.membros, dados.lar.divisao, agora)
  const nome = (id: string | null) => (id ? dados.membros.find(m => m.user_id === id)?.nome ?? '' : 'Casa')
  const out: Alerta[] = []

  for (const t of dados.tetos) {
    const gasto = gastoNaCategoria(r, t)
    const s = situacaoTeto(gasto, t.valor)
    if (s === 'passou') out.push({ id: `teto-${t.id}`, tom: 'ruim', titulo: `${t.categoria} passou do teto`, detalhe: `${nome(t.pessoa_id)}: ${reais(gasto)} de ${reais(t.valor)} neste mês` })
    else if (s === 'perto') out.push({ id: `teto-${t.id}`, tom: 'atencao', titulo: `${t.categoria} perto do teto`, detalhe: `${nome(t.pessoa_id)}: ${reais(gasto)} de ${reais(t.valor)}` })
  }

  for (const c of dados.cartoes) {
    if (c.limite == null) continue
    const total = r.despesas.filter(d => d.cartao_id === c.id).reduce((s, d) => s + d.valor, 0)
    if (total > c.limite) out.push({ id: `lim-${c.id}`, tom: 'ruim', titulo: `${c.nome} acima do limite`, detalhe: `Fatura de ${reais(total)} para limite de ${reais(c.limite)}` })
  }

  for (const v of proximosVencimentos(dados, hoje, 3)) {
    const n = diasAte(v.data, hoje)
    out.push({ id: `venc-${v.id}`, tom: 'atencao', titulo: `${v.titulo} ${n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : `vence em ${n} dias`}`, detalhe: reais(v.valor) })
  }

  projecao(dados.despesas, dados.receitas, dados.membros, dados.lar.divisao, agora, 3).forEach(p => {
    if (p.sobra < 0) out.push({ id: `verm-${p.mes}`, tom: p.mes === agora ? 'ruim' : 'atencao', titulo: `${tituloMes(p.mes)} deve fechar no vermelho`, detalhe: `Sobra prevista da casa: ${reais(p.sobra)}` })
  })

  for (const d of dados.dividas) {
    if (d.status === 'quitada' || d.status === 'acordo_fechado') continue
    const temDoMes = dados.ofertas.some(o => o.divida_id === d.id && idx(o.mes) === agora)
    if (!temDoMes) out.push({ id: `div-${d.id}`, tom: 'info', titulo: `Conferir oferta: ${d.nome}`, detalhe: 'Sem oferta registrada neste mês' })
  }

  const peso = { ruim: 0, atencao: 1, info: 2 }
  return out.sort((a, b) => peso[a.tom] - peso[b.tom])
}
