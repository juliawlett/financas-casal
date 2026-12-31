import { useState, type FormEvent } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { hojeISO, lerValor, reais } from '../lib/formato'
import { idx, receitaNoMes, mesAtual, rotuloCurto } from '../lib/mes'
import type { Receita, TipoReceita } from '../lib/tipos'
import type { Dados } from '../pages/Casa'
import Modal from './Modal'

const dataBR = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '—')
const valorTexto = (v: number) => v.toFixed(2).replace('.', ',')

function FormReceita({ dados, editando, aoSalvar, aoCancelar }: { dados: Dados; editando: Receita | null; aoSalvar: () => void; aoCancelar: () => void }) {
  const e0 = editando
  const [descricao, setDescricao] = useState(e0?.descricao ?? '')
  const [valor, setValor] = useState(e0 ? valorTexto(e0.valor) : '')
  const [pessoa, setPessoa] = useState(e0?.pessoa_id ?? dados.membros[0]?.user_id ?? '')
  const [tipo, setTipo] = useState<TipoReceita>(e0?.tipo ?? 'fixa')
  const [inicio, setInicio] = useState(e0?.inicio ?? hojeISO())
  const [pararEm, setPararEm] = useState(e0?.parar_em ?? '')
  const [erro, setErro] = useState('')

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    const v = lerValor(valor)
    if (!(v > 0)) return setErro('Informe um valor válido.')
    const linha = { descricao: descricao.trim(), valor: v, pessoa_id: pessoa, tipo, inicio, parar_em: tipo === 'fixa' && pararEm ? pararEm : null }
    console.log(e0 ? '[receita] atualizando' : '[receita] salvando', linha)
    const { error } = e0 ? await supabase.from('receitas').update(linha).eq('id', e0.id) : await supabase.from('receitas').insert(linha)
    if (error) { console.error('[receita]', error); return setErro(error.message) }
    aoSalvar()
  }

  return (
    <form className="card" onSubmit={salvar}>
      <h2>{e0 ? 'Editar receita' : 'Nova receita'}</h2>
      <div className="form-compacto">
        <label className="largo">Descrição<input required autoFocus value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Salário, freela…" /></label>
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
        {tipo === 'fixa' && <label className="largo">Parar em (opcional)<input type="date" value={pararEm} min={inicio} onChange={e => setPararEm(e.target.value)} /></label>}
        {erro && <p className="erro largo">{erro}</p>}
        <div className="largo acoes"><button type="button" onClick={aoCancelar}>Cancelar</button><button className="primario">Salvar</button></div>
      </div>
    </form>
  )
}

export default function Receitas({ dados, recarregar }: { dados: Dados; recarregar: () => void }) {
  const [form, setForm] = useState<{ editando: Receita | null } | null>(null)
  const ref = Math.max(mesAtual(), idx(dados.lar.inicio_controle))
  const nome = (id: string) => dados.membros.find(m => m.user_id === id)?.nome ?? '—'

  const excluir = async (r: Receita) => {
    if (!confirm(`Excluir "${r.descricao}"?`)) return
    const { error } = await supabase.from('receitas').delete().eq('id', r.id)
    if (error) { console.error('[receita]', error); alert(error.message); return }
    recarregar()
  }

  const porPessoa = dados.membros.map(m => ({
    ...m,
    total: dados.receitas.filter(r => r.pessoa_id === m.user_id && receitaNoMes(r, ref)).reduce((s, r) => s + r.valor, 0),
  }))

  return (
    <div className="pilha-grande">
      <div className="cabecalho-pagina">
        <div><h1>Receitas</h1><p className="suave">Salários e entradas de cada uma. Fixas repetem todo mês até a data de parar.</p></div>
        <button className="primario" onClick={() => setForm({ editando: null })}><Plus size={17} /> Nova receita</button>
      </div>

      <div className="resumos-compactos">
        {porPessoa.map(p => <div key={p.user_id} className="resumo-mini"><span className="suave">{p.nome} em {rotuloCurto(ref)}</span><strong>{reais(p.total)}</strong></div>)}
        <div className="resumo-mini"><span className="suave">Casa em {rotuloCurto(ref)}</span><strong>{reais(porPessoa.reduce((s, p) => s + p.total, 0))}</strong></div>
      </div>

      <div className="tabela-rolagem">
        <table className="compacta">
          <thead><tr><th>Descrição</th><th>De quem</th><th className="num">Valor</th><th>Tipo</th><th>Início</th><th>Até</th><th aria-label="Ações" /></tr></thead>
          <tbody>
            {dados.receitas.length === 0 && <tr><td colSpan={7} className="vazio">Nenhuma receita ainda.</td></tr>}
            {dados.receitas.map(r => (
              <tr key={r.id}>
                <td>{r.descricao}</td>
                <td>{nome(r.pessoa_id)}</td>
                <td className="num positivo">{reais(r.valor)}</td>
                <td><span className={`etiqueta ${r.tipo === 'fixa' ? 'fixa' : ''}`}>{r.tipo === 'fixa' ? 'Todo mês' : 'Avulsa'}</span></td>
                <td>{dataBR(r.inicio)}</td>
                <td>{r.tipo === 'avulsa' ? '—' : r.parar_em ? dataBR(r.parar_em) : 'sem fim'}</td>
                <td><div className="acoes-linha">
                  <button className="icone" aria-label={`Editar ${r.descricao}`} onClick={() => setForm({ editando: r })}><Pencil size={15} /></button>
                  <button className="icone excluir" aria-label={`Excluir ${r.descricao}`} onClick={() => excluir(r)}><Trash2 size={15} /></button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {form && (
        <Modal titulo={form.editando ? 'Editar receita' : 'Nova receita'} tamanho="pequeno" aoFechar={() => setForm(null)}>
          <FormReceita dados={dados} editando={form.editando} aoCancelar={() => setForm(null)} aoSalvar={() => { setForm(null); recarregar() }} />
        </Modal>
      )}
    </div>
  )
}
