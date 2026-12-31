import { useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { mesAtual, parteDe, resumoDoMes, rotuloMes, situacao } from '../lib/mes'
import { porcento, reais } from '../lib/formato'
import type { Dados } from '../pages/Casa'
import FormDespesa from './FormDespesa'

export default function Mes({ dados, userId, recarregar }: { dados: Dados; userId: string; recarregar: () => void }) {
  const [mes, setMes] = useState(mesAtual())
  const [lancando, setLancando] = useState(false)
  const [filtro, setFiltro] = useState<string>('todos') // 'todos' ou user_id

  const resumo = useMemo(
    () => resumoDoMes(dados.despesas, dados.receitas, dados.membros, dados.lar.divisao, mes),
    [dados, mes],
  )
  const nomeCartao = (id: string | null) => dados.cartoes.find(c => c.id === id)?.nome ?? 'Pix, débito ou boleto'
  const nomePessoa = (id: string | null) => dados.membros.find(m => m.user_id === id)?.nome ?? '—'

  const faturas = useMemo(() => {
    const t = new Map<string, number>()
    for (const d of resumo.despesas) if (d.cartao_id) t.set(d.cartao_id, (t.get(d.cartao_id) ?? 0) + d.valor)
    return dados.cartoes.filter(c => t.has(c.id)).map(c => ({ ...c, total: t.get(c.id)! }))
  }, [resumo, dados.cartoes])

  const pessoaFiltro = resumo.pessoas.find(p => p.user_id === filtro)
  const linhas = resumo.despesas
    .map(d => ({ d, minhaParte: pessoaFiltro ? parteDe(d, pessoaFiltro.user_id, pessoaFiltro.parteDaCasa) : d.valor }))
    .filter(l => l.minhaParte !== 0)
    .sort((a, b) => b.minhaParte - a.minhaParte)

  const excluir = async (id: string, descricao: string) => {
    if (!confirm(`Excluir "${descricao}"? Isso apaga todas as parcelas e meses dela.`)) return
    const { error } = await supabase.from('despesas').delete().eq('id', id)
    if (error) { console.error('[excluir]', error); alert(error.message); return }
    recarregar()
  }

  const tom = (v: number) => (v < 0 ? 'negativo' : 'positivo')

  return (
    <div className="pilha-grande">
      <div className="linha-mes">
        <button aria-label="Mês anterior" onClick={() => setMes(mes - 1)}>‹</button>
        <h1 className="mes">{rotuloMes(mes)}</h1>
        <button aria-label="Próximo mês" onClick={() => setMes(mes + 1)}>›</button>
        {mes !== mesAtual() && <button className="link" onClick={() => setMes(mesAtual())}>Hoje</button>}
        <span className="espaco" />
        <button className="primario" onClick={() => setLancando(!lancando)}>{lancando ? 'Fechar' : '+ Lançar gasto'}</button>
      </div>

      {lancando && <FormDespesa dados={dados} userId={userId} aoSalvar={() => { setLancando(false); recarregar() }} />}

      <section className="cartoes-resumo">
        <div className="card destaque">
          <span className="suave">Sobra da casa</span>
          <strong className={`grande ${tom(resumo.sobra)}`}>{reais(resumo.sobra)}</strong>
          <span className="suave">{reais(resumo.totalReceitas)} de receitas − {reais(resumo.totalDespesas)} de despesas</span>
        </div>
        {resumo.pessoas.map(p => (
          <div key={p.user_id} className="card">
            <span className="suave">{p.nome}{p.user_id === userId ? ' (você)' : ''}</span>
            <strong className={`medio ${tom(p.sobra)}`}>{reais(p.sobra)}</strong>
            <span className="suave">renda {reais(p.renda)} · gastos {reais(p.gastos)} · {porcento(p.parteDaCasa)} da casa</span>
          </div>
        ))}
      </section>

      {resumo.totalReceitas === 0 && <p className="aviso">Sem receitas neste mês: a casa está sendo dividida meio a meio. Lance os salários na aba Receitas.</p>}

      {faturas.length > 0 && (
        <section>
          <h2>Faturas do mês</h2>
          <div className="chips">
            {faturas.map(f => (
              <div key={f.id} className={`chip ${f.limite != null && f.total > f.limite ? 'chip-alerta' : ''}`}>
                <span>{f.nome}</span><strong>{reais(f.total)}</strong>
                {f.limite != null && <small className="suave">limite {reais(f.limite)}</small>}
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="linha-titulo">
          <h2>Gastos do mês</h2>
          <div className="segmentado pequeno">
            <button className={filtro === 'todos' ? 'ativo' : ''} onClick={() => setFiltro('todos')}>Tudo</button>
            {dados.membros.map(m => <button key={m.user_id} className={filtro === m.user_id ? 'ativo' : ''} onClick={() => setFiltro(m.user_id)}>{m.nome}</button>)}
          </div>
        </div>
        {linhas.length === 0 ? <p className="suave">Nenhum gasto neste mês.</p> : (
          <div className="tabela-rolagem">
            <table>
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th className="num">{pessoaFiltro ? `Parte de ${pessoaFiltro.nome}` : 'Valor'}</th>
                  <th>Situação</th><th>Pago com</th><th>De quem</th><th>Categoria</th><th aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {linhas.map(({ d, minhaParte }) => (
                  <tr key={d.id}>
                    <td>{d.descricao}</td>
                    <td className="num">{reais(minhaParte)}</td>
                    <td><span className={`etiqueta ${d.tipo}`}>{situacao(d, mes)}</span></td>
                    <td>{nomeCartao(d.cartao_id)}</td>
                    <td>{d.de_quem === 'casal' ? 'Casal' : nomePessoa(d.pessoa_id)}</td>
                    <td>{d.categoria}</td>
                    <td><button className="icone" aria-label={`Excluir ${d.descricao}`} onClick={() => excluir(d.id, d.descricao)}>×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
