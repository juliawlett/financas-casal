import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { lerValor, reais } from '../lib/formato'
import { faltaPagar, mesAtual } from '../lib/mes'
import type { Dados } from '../pages/Casa'

export default function Cartoes({ dados, recarregar }: { dados: Dados; recarregar: () => void }) {
  const [nome, setNome] = useState('')
  const [limite, setLimite] = useState('')
  const [dia, setDia] = useState('')
  const [dono, setDono] = useState(dados.membros[0]?.user_id ?? '')
  const [erro, setErro] = useState('')

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    const l = limite ? lerValor(limite) : null
    if (l != null && !(l >= 0)) return setErro('Limite inválido.')
    const linha = { nome: nome.trim(), limite: l, dia_vencimento: dia ? Number(dia) : null, dono_id: dono || null }
    console.log('[cartao] salvando', linha)
    const { error } = await supabase.from('cartoes').insert(linha)
    if (error) { console.error('[cartao]', error); return setErro(error.message) }
    setNome(''); setLimite(''); setDia(''); setErro('')
    recarregar()
  }

  const alternar = async (id: string, ativo: boolean) => {
    const { error } = await supabase.from('cartoes').update({ ativo: !ativo }).eq('id', id)
    if (error) { console.error('[cartao]', error); alert(error.message); return }
    recarregar()
  }

  const m = mesAtual()
  const emAberto = (id: string) =>
    dados.despesas.filter(d => d.cartao_id === id).reduce((s, d) => s + faltaPagar(d, m), 0)

  return (
    <div className="pilha-grande">
      <form className="card grade-form" onSubmit={salvar}>
        <h2 className="largo">Novo cartão</h2>
        <label className="largo">Nome<input required value={nome} onChange={e => setNome(e.target.value)} placeholder="Nubank, Itaú 0707…" /></label>
        <label>Limite (opcional)<input inputMode="decimal" value={limite} onChange={e => setLimite(e.target.value)} placeholder="0,00" /></label>
        <label>Dia do vencimento<input type="number" min={1} max={31} value={dia} onChange={e => setDia(e.target.value)} /></label>
        <label>Titular
          <select value={dono} onChange={e => setDono(e.target.value)}>
            {dados.membros.map(mb => <option key={mb.user_id} value={mb.user_id}>{mb.nome}</option>)}
            <option value="">Outra pessoa (ex.: cartão do pai)</option>
          </select>
        </label>
        {erro && <p className="erro largo">{erro}</p>}
        <div className="largo acoes"><button className="primario">Salvar cartão</button></div>
      </form>

      <section>
        <h2>Cartões</h2>
        {dados.cartoes.length === 0 ? <p className="suave">Nenhum cartão ainda. Sem cartão, os gastos ficam como Pix, débito ou boleto.</p> : (
          <div className="tabela-rolagem">
            <table>
              <thead><tr><th>Cartão</th><th>Titular</th><th className="num">Limite</th><th className="num">Parcelas em aberto</th><th className="num">Vence dia</th><th /></tr></thead>
              <tbody>
                {dados.cartoes.map(c => (
                  <tr key={c.id} className={c.ativo ? '' : 'inativo'}>
                    <td>{c.nome}</td>
                    <td>{dados.membros.find(mb => mb.user_id === c.dono_id)?.nome ?? 'Outra pessoa'}</td>
                    <td className="num">{c.limite != null ? reais(c.limite) : '—'}</td>
                    <td className="num">{reais(emAberto(c.id))}</td>
                    <td className="num">{c.dia_vencimento ?? '—'}</td>
                    <td><button className="link" onClick={() => alternar(c.id, c.ativo)}>{c.ativo ? 'Desativar' : 'Reativar'}</button></td>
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
