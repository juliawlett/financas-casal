import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { hojeISO, lerValor, reais } from '../lib/formato'
import type { TipoReceita } from '../lib/tipos'
import type { Dados } from '../pages/Casa'

const dataBR = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '—')

export default function Receitas({ dados, recarregar }: { dados: Dados; recarregar: () => void }) {
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [pessoa, setPessoa] = useState(dados.membros[0]?.user_id ?? '')
  const [tipo, setTipo] = useState<TipoReceita>('fixa')
  const [inicio, setInicio] = useState(hojeISO())
  const [pararEm, setPararEm] = useState('')
  const [erro, setErro] = useState('')

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    const v = lerValor(valor)
    if (!(v > 0)) return setErro('Informe um valor válido.')
    const linha = { descricao: descricao.trim(), valor: v, pessoa_id: pessoa, tipo, inicio, parar_em: tipo === 'fixa' && pararEm ? pararEm : null }
    console.log('[receita] salvando', linha)
    const { error } = await supabase.from('receitas').insert(linha)
    if (error) { console.error('[receita]', error); return setErro(error.message) }
    setDescricao(''); setValor(''); setPararEm(''); setErro('')
    recarregar()
  }

  const excluir = async (id: string) => {
    if (!confirm('Excluir esta receita?')) return
    const { error } = await supabase.from('receitas').delete().eq('id', id)
    if (error) { console.error('[receita]', error); alert(error.message); return }
    recarregar()
  }

  return (
    <div className="pilha-grande">
      <form className="card grade-form" onSubmit={salvar}>
        <h2 className="largo">Nova receita</h2>
        <label className="largo">Descrição<input required value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Salário, freela…" /></label>
        <label>Valor<input required inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)} placeholder="0,00" /></label>
        <label>De quem
          <select value={pessoa} onChange={e => setPessoa(e.target.value)}>
            {dados.membros.map(m => <option key={m.user_id} value={m.user_id}>{m.nome}</option>)}
          </select>
        </label>
        <label>Tipo
          <select value={tipo} onChange={e => setTipo(e.target.value as TipoReceita)}>
            <option value="fixa">Fixa (todo mês)</option>
            <option value="avulsa">Avulsa (só um mês)</option>
          </select>
        </label>
        <label>{tipo === 'fixa' ? 'Começa em' : 'Data'}<input type="date" required value={inicio} onChange={e => setInicio(e.target.value)} /></label>
        {tipo === 'fixa' && <label>Parar em (opcional)<input type="date" value={pararEm} min={inicio} onChange={e => setPararEm(e.target.value)} /></label>}
        {erro && <p className="erro largo">{erro}</p>}
        <div className="largo acoes"><button className="primario">Salvar receita</button></div>
      </form>

      <section>
        <h2>Receitas cadastradas</h2>
        {dados.receitas.length === 0 ? <p className="suave">Nenhuma receita ainda.</p> : (
          <div className="tabela-rolagem">
            <table>
              <thead><tr><th>Descrição</th><th className="num">Valor</th><th>De quem</th><th>Tipo</th><th>Início</th><th>Parar em</th><th aria-label="Ações" /></tr></thead>
              <tbody>
                {dados.receitas.map(r => (
                  <tr key={r.id}>
                    <td>{r.descricao}</td>
                    <td className="num">{reais(r.valor)}</td>
                    <td>{dados.membros.find(m => m.user_id === r.pessoa_id)?.nome ?? '—'}</td>
                    <td>{r.tipo === 'fixa' ? 'Fixa' : 'Avulsa'}</td>
                    <td>{dataBR(r.inicio)}</td>
                    <td>{dataBR(r.parar_em)}</td>
                    <td><button className="icone" aria-label={`Excluir ${r.descricao}`} onClick={() => excluir(r.id)}>×</button></td>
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
