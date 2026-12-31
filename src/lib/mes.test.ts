import { describe, expect, it } from 'vitest'
import { entraNoMes, faltaPagar, gastoNaCategoria, idx, meta, pagoAteHoje, receitaNoMes, resumoDivida, resumoDoMes, situacao, situacaoTeto, ultimoMes } from './mes'
import type { Despesa, Divida, Membro, OfertaDivida, Receita } from './tipos'

const desp = (p: Partial<Despesa>): Despesa => ({
  id: 'x', descricao: 'x', valor: 100, de_quem: 'casal', pessoa_id: null, cartao_id: null,
  tipo: 'avista', inicio: '2027-01-10', parcelas: null, parar_em: null, categoria: 'Outros', divida_id: null, ...p,
})
const JAN = idx('2027-01-01'), FEV = idx('2027-02-01'), MAI = idx('2027-05-01'), JUN = idx('2027-06-01')

describe('parcelas (mesmos casos da planilha)', () => {
  const emprestimo = desp({ valor: 174.03, tipo: 'parcelada', inicio: '2026-10-10', parcelas: 8 })
  it('empréstimo 8x a partir de out/26: 4ª em janeiro, última em maio', () => {
    expect(situacao(emprestimo, JAN)).toBe('4 de 8')
    expect(ultimoMes(emprestimo)).toBe(MAI)
    expect(entraNoMes(emprestimo, MAI)).toBe(true)
    expect(entraNoMes(emprestimo, JUN)).toBe(false)
    expect(situacao(emprestimo, JUN)).toBe('Quitada')
    expect(faltaPagar(emprestimo, JAN)).toBeCloseTo(870.15, 2)
  })
  it('cartão do pai 8x a partir de jun/26: 8ª em janeiro', () => {
    const pai = desp({ valor: 231, tipo: 'parcelada', inicio: '2026-06-10', parcelas: 8 })
    expect(situacao(pai, JAN)).toBe('8 de 8')
    expect(entraNoMes(pai, FEV)).toBe(false)
  })
  it('à vista só no mês do vencimento', () => {
    const gas = desp({ inicio: '2027-01-15' })
    expect(entraNoMes(gas, JAN)).toBe(true)
    expect(entraNoMes(gas, FEV)).toBe(false)
  })
  it('fixa sem fim e fixa com parar_em', () => {
    expect(entraNoMes(desp({ tipo: 'fixa', inicio: '2026-12-07' }), idx('2030-01-01'))).toBe(true)
    const f = desp({ tipo: 'fixa', inicio: '2026-12-07', parar_em: '2027-01-31' })
    expect(entraNoMes(f, JAN)).toBe(true)
    expect(situacao(f, FEV)).toBe('Encerrada')
  })
})

describe('receitas', () => {
  it('salário que para em janeiro e avulsa só no mês', () => {
    expect(receitaNoMes({ tipo: 'fixa', inicio: '2026-12-05', parar_em: '2027-01-31' }, FEV)).toBe(false)
    expect(receitaNoMes({ tipo: 'avulsa', inicio: '2027-02-05', parar_em: null }, FEV)).toBe(true)
    expect(receitaNoMes({ tipo: 'avulsa', inicio: '2027-02-05', parar_em: null }, JAN)).toBe(false)
  })
})

describe('resumo do mês', () => {
  const membros: Membro[] = [{ user_id: 'J', nome: 'Júlia' }, { user_id: 'N', nome: 'Ana' }]
  const receitas: Receita[] = [
    { id: '1', descricao: 'Sal J', valor: 3000, pessoa_id: 'J', tipo: 'fixa', inicio: '2026-12-05', parar_em: null },
    { id: '2', descricao: 'Sal N', valor: 1000, pessoa_id: 'N', tipo: 'fixa', inicio: '2026-12-05', parar_em: null },
  ]
  const despesas = [
    desp({ valor: 1000, tipo: 'fixa', inicio: '2026-12-07' }), // casal
    desp({ valor: 200, de_quem: 'pessoal', pessoa_id: 'N', inicio: '2027-01-09' }),
  ]
  it('proporcional à renda: 75% / 25%', () => {
    const r = resumoDoMes(despesas, receitas, membros, 'proporcional', JAN)
    expect(r.totalDespesas).toBe(1200)
    expect(r.pessoas[0].gastos).toBeCloseTo(750)
    expect(r.pessoas[1].gastos).toBeCloseTo(450)
    expect(r.sobra).toBe(2800)
  })
  it('meio a meio', () => {
    const r = resumoDoMes(despesas, receitas, membros, 'meio_a_meio', JAN)
    expect(r.pessoas[0].gastos).toBeCloseTo(500)
    expect(r.pessoas[1].gastos).toBeCloseTo(700)
  })
})

describe('pago até hoje', () => {
  const emp = desp({ valor: 174.03, tipo: 'parcelada', inicio: '2026-10-10', parcelas: 8 })
  it('em 30/12/2026: 3 parcelas vencidas (out, nov, dez)', () => {
    expect(pagoAteHoje(emp, new Date(2026, 11, 30))).toBeCloseTo(522.09, 2)
  })
  it('em 05/01/2027 a de janeiro (dia 10) ainda não venceu', () => {
    expect(pagoAteHoje(emp, new Date(2027, 0, 5))).toBeCloseTo(522.09, 2)
    expect(pagoAteHoje(emp, new Date(2027, 0, 10))).toBeCloseTo(696.12, 2)
  })
  it('depois do fim conta só as 8', () => {
    expect(pagoAteHoje(emp, new Date(2028, 0, 1))).toBeCloseTo(174.03 * 8, 2)
  })
})

describe('meta de renda', () => {
  it('soma o que falta, acumulado e volta ao positivo', () => {
    const m = meta([-1000, -500, 900, 900, 900], 500)
    expect(m.mesesNoVermelho).toBe(2)
    expect(m.faltaParaZero).toBe(1500)
    expect(m.faltaParaMeta).toBe(1500 + 1000)
    expect(m.extraPorMes).toBe(500)
    expect(m.acumulado).toEqual([-1000, -1500, -600, 300, 1200])
    expect(m.menorAcumulado).toBe(-1500)
    expect(m.voltaAoPositivo).toBe(3)
  })
  it('sem vermelho, voltaAoPositivo é null', () => {
    expect(meta([100, 200], 50).voltaAoPositivo).toBeNull()
  })
})

describe('tetos', () => {
  const membros: Membro[] = [{ user_id: 'J', nome: 'Júlia' }, { user_id: 'N', nome: 'N' }]
  const despesas = [
    desp({ valor: 180, de_quem: 'pessoal', pessoa_id: 'J', categoria: 'Transporte' }),
    desp({ valor: 100, de_quem: 'casal', categoria: 'Transporte' }),
  ]
  const r = resumoDoMes(despesas, [], membros, 'meio_a_meio', JAN)
  it('teto da Júlia conta a parte dela', () => {
    expect(gastoNaCategoria(r, { categoria: 'Transporte', pessoa_id: 'J' })).toBe(230)
    expect(situacaoTeto(230, 200)).toBe('passou')
  })
  it('teto da casa conta tudo', () => {
    expect(gastoNaCategoria(r, { categoria: 'Transporte', pessoa_id: null })).toBe(280)
    expect(situacaoTeto(170, 200)).toBe('perto')
    expect(situacaoTeto(100, 200)).toBe('dentro')
  })
})

describe('dívidas', () => {
  const d: Divida = { id: 'd1', pessoa_id: 'N', nome: 'Renner', valor_cheio: 959.63, status: 'acordo_fechado', no_serasa: true, observacao: null }
  const ofertas: OfertaDivida[] = [
    { id: 'a', divida_id: 'd1', mes: '2027-01-01', valor: 120, vale_ate: null },
    { id: 'b', divida_id: 'd1', mes: '2026-12-01', valor: 136.32, vale_ate: null },
  ]
  const acordo = desp({ valor: 40, tipo: 'parcelada', inicio: '2026-11-10', parcelas: 3, divida_id: 'd1' })
  it('oferta atual é a mais recente e soma o já pago', () => {
    const r = resumoDivida(d, ofertas, [acordo], new Date(2026, 11, 30))
    expect(r.ofertaAtual?.valor).toBe(120)
    expect(r.ofertaAnterior?.valor).toBe(136.32)
    expect(r.menorOferta).toBe(120)
    expect(r.jaPago).toBe(80)
    expect(r.faltaPagar).toBe(40)
    expect(r.desconto).toBeCloseTo(1 - 120 / 959.63, 4)
  })
  it('quitada fica com falta zero e andamento 100%', () => {
    const r = resumoDivida({ ...d, status: 'quitada' }, ofertas, [], new Date(2026, 11, 30))
    expect(r.faltaPagar).toBe(0)
    expect(r.andamento).toBe(1)
  })
})
