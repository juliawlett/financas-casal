import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import Mes from './components/Mes'
import Planejamento from './components/Planejamento'
import Dividas from './components/Dividas'
import Conta from './components/Conta'
import Familia from './components/Familia'
import Cartoes from './components/Cartoes'
import Receitas from './components/Receitas'
import type { Dados } from './pages/Casa'

const J = 'j', N = 'n'
const d = (descricao: string, valor: number, extra: object) => ({ id: descricao + valor, descricao, valor, de_quem: 'casal', pessoa_id: null, cartao_id: null, tipo: 'fixa', inicio: '2026-12-07', parcelas: null, parar_em: null, categoria: 'Outros', divida_id: null, ...extra })
const dados = {
  lar: { id: 'l', nome: 'Nossa casa', codigo_convite: 'ABCD1234', divisao: 'proporcional', reserva_mensal: 300, folga_mensal: 200, inicio_controle: '2027-01-01' },
  membros: [{ user_id: J, nome: 'Júlia', papel: 'admin' }, { user_id: N, nome: 'Ana', papel: 'membro' }],
  cartoes: [{ id: 'nu', nome: 'Nubank', dono_id: J, limite: 1000, dia_vencimento: 9, ativo: true }],
  despesas: [
    d('Aluguel', 1300, { categoria: 'Moradia' }),
    d('Uber', 294.49, { de_quem: 'pessoal', pessoa_id: J, cartao_id: 'nu', tipo: 'avista', inicio: '2027-01-09', categoria: 'Transporte' }),
    d('Empréstimo', 174.03, { de_quem: 'pessoal', pessoa_id: J, tipo: 'parcelada', inicio: '2026-10-10', parcelas: 8, categoria: 'Dívidas', divida_id: 'dv' }),
  ],
  receitas: [
    { id: 'r1', descricao: 'Sal J', valor: 3100, pessoa_id: J, tipo: 'fixa', inicio: '2026-12-05', parar_em: null },
    { id: 'r2', descricao: 'Sal N', valor: 583.33, pessoa_id: N, tipo: 'avulsa', inicio: '2027-01-05', parar_em: null },
  ],
  dividas: [{ id: 'dv', pessoa_id: N, nome: 'Renner', valor_cheio: 959.63, status: 'avaliar', no_serasa: true, observacao: null }],
  ofertas: [{ id: 'o', divida_id: 'dv', mes: '2026-12-01', valor: 136.32, vale_ate: null }],
  tetos: [{ id: 't', categoria: 'Transporte', pessoa_id: J, valor: 200 }],
} as unknown as Dados
const noop = () => {}

describe('telas renderizam sem erro', () => {
  for (const [nome, el] of [
    ['Mês', <Mes dados={dados} userId={J} mes={2027 * 12} busca="" setBusca={noop} recarregar={noop} aoLancar={noop} aoEditar={noop} />],
    ['Planejamento', <Planejamento dados={dados} userId={J} recarregar={noop} />],
    ['Dívidas', <Dividas dados={dados} recarregar={noop} />],
    ['Conta', <Conta dados={dados} userId={J} email="j@x.com" tema="sistema" setTema={noop} recarregar={noop} irPara={noop} />],
    ['Família', <Familia dados={dados} userId={J} admin recarregar={noop} irPara={noop} />],
    ['Cartões', <Cartoes dados={dados} recarregar={noop} aoEditarDespesa={noop} mes={2027 * 12} minMes={2027 * 12} setMes={noop} />],
    ['Receitas', <Receitas dados={dados} recarregar={noop} mes={2027 * 12} minMes={2027 * 12} setMes={noop} />],
  ] as const) {
    it(nome, () => {
      const html = renderToString(el)
      expect(html.length).toBeGreaterThan(500)
      expect(html).not.toMatch(/NaN|undefined|Infinity/)
    })
  }
})
