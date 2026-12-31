import { describe, expect, it } from 'vitest'
import { entraNoMes, faltaPagar, idx, receitaNoMes, resumoDoMes, situacao, ultimoMes } from './mes'
import type { Despesa, Membro, Receita } from './tipos'

const desp = (p: Partial<Despesa>): Despesa => ({
  id: 'x', descricao: 'x', valor: 100, de_quem: 'casal', pessoa_id: null, cartao_id: null,
  tipo: 'avista', inicio: '2027-01-10', parcelas: null, parar_em: null, categoria: 'Outros', ...p,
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
  const membros: Membro[] = [{ user_id: 'J', nome: 'Júlia' }, { user_id: 'N', nome: 'Namorada' }]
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
