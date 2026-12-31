import { describe, expect, it } from 'vitest'
import { gerarAlertas, proximosVencimentos } from './alertas'
import type { Dados } from '../pages/Casa'

const base = (inicio: string) => ({
  lar: { id: 'l', nome: 'Casa', codigo_convite: 'X', divisao: 'proporcional', reserva_mensal: 300, folga_mensal: 200, inicio_controle: inicio },
  membros: [{ user_id: 'j', nome: 'Júlia' }],
  cartoes: [],
  despesas: [
    { id: 'a', descricao: 'Aluguel', valor: 1300, de_quem: 'casal', pessoa_id: null, cartao_id: null, tipo: 'fixa', inicio: '2026-12-07', parcelas: null, parar_em: null, categoria: 'Moradia', divida_id: null },
    { id: 'b', descricao: 'Conta de dezembro', valor: 99, de_quem: 'casal', pessoa_id: null, cartao_id: null, tipo: 'avista', inicio: '2026-12-31', parcelas: null, parar_em: null, categoria: 'Outros', divida_id: null },
  ],
  receitas: [], dividas: [], ofertas: [], tetos: [],
}) as unknown as Dados

describe('início do controle', () => {
  const hoje = new Date(2026, 11, 30)
  it('sem início em jan, dezembro aparece nos alertas', () => {
    expect(gerarAlertas(base('2026-12-01'), hoje).some(a => a.titulo.startsWith('Dezembro'))).toBe(true)
  })
  it('com início em jan/27, dezembro some dos alertas e dos vencimentos', () => {
    const d = base('2027-01-01')
    expect(gerarAlertas(d, hoje).some(a => a.titulo.startsWith('Dezembro'))).toBe(false)
    const v = proximosVencimentos(d, hoje)
    expect(v.some(x => x.titulo === 'Conta de dezembro')).toBe(false)
    expect(v[0].titulo).toBe('Aluguel')
    expect(v[0].data.getMonth()).toBe(0)
  })
})
