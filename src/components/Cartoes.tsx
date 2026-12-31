import { useMemo, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, List, Pencil, Plus, Power } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { lerValor, reais } from '../lib/formato'
import { entraNoMes, faltaPagar, idx, mesAtual, rotuloCurto, situacao, tituloMes, ultimoMes } from '../lib/mes'
import { corCategoria } from '../lib/cores'
import type { Cartao, Despesa } from '../lib/tipos'
import type { Dados } from '../pages/Casa'
import Modal from './Modal'

const valorTexto = (v: number) => v.toFixed(2).replace('.', ',')

function FormCartao({ dados, editando, aoSalvar, aoCancelar }: { dados: Dados; editando: Cartao | null; aoSalvar: () => void; aoCancelar: () => void }) {
  const e0 = editando
  const [nome, setNome] = useState(e0?.nome ?? '')
  const [limite, setLimite] = useState(e0?.limite != null ? valorTexto(e0.limite) : '')
  const [dia, setDia] = useState(e0?.dia_vencimento != null ? String(e0.dia_vencimento) : '')
  const [dono, setDono] = useState(e0 ? e0.dono_id ?? '' : dados.membros[0]?.user_id ?? '')
  const [erro, setErro] = useState('')

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    const l = limite.trim() ? lerValor(limite) : null
    if (l != null && !(l >= 0)) return setErro('Limite inválido.')
    const d = dia ? Number(dia) : null
    if (d != null && !(d >= 1 && d <= 31)) return setErro('Dia entre 1 e 31.')
    const linha = { nome: nome.trim(), limite: l, dia_vencimento: d, dono_id: dono || null }
    console.log(e0 ? '[cartao] atualizando' : '[cartao] salvando', linha)
    const { error } = e0 ? await supabase.from('cartoes').update(linha).eq('id', e0.id) : await supabase.from('cartoes').insert(linha)
    if (error) { console.error('[cartao]', error); return setErro(error.message) }
    aoSalvar()
  }

  return (
    <form className="card" onSubmit={salvar}>
      <h2>{e0 ? 'Editar cartão' : 'Novo cartão'}</h2>
      <div className="form-compacto">
        <label className="largo">Nome<input required autoFocus value={nome} onChange={e => setNome(e.target.value)} placeholder="Nubank, Itaú 0707…" /></label>
        <label>Limite<input inputMode="decimal" value={limite} onChange={e => setLimite(e.target.value)} placeholder="opcional" /></label>
        <label>Vence dia<input type="number" min={1} max={31} value={dia} onChange={e => setDia(e.target.value)} placeholder="opcional" /></label>
        <label className="largo">Titular
          <select value={dono} onChange={e => setDono(e.target.value)}>
            {dados.membros.map(m => <option key={m.user_id} value={m.user_id}>{m.nome}</option>)}
            <option value="">Outra pessoa (ex.: cartão do pai)</option>
          </select>
        </label>
        {erro && <p className="erro largo">{erro}</p>}
        <div className="largo acoes"><button type="button" onClick={aoCancelar}>Cancelar</button><button className="primario">Salvar</button></div>
      </div>
    </form>
  )
}

const TIPO = { avista: 'À vista', parcelada: 'Parcelada', fixa: 'Todo mês' } as const

function periodo(d: Despesa) {
  const i = idx(d.inicio)
  if (d.tipo === 'avista') return rotuloCurto(i)
  if (d.tipo === 'parcelada') return `${rotuloCurto(i)} → ${rotuloCurto(ultimoMes(d))}`
  return d.parar_em ? `${rotuloCurto(i)} → ${rotuloCurto(idx(d.parar_em))}` : `desde ${rotuloCurto(i)}`
}

function DetalheCartao({ dados, cartao, mesRef, aoEditar }: { dados: Dados; cartao: Cartao; mesRef: number; aoEditar: (d: Despesa) => void }) {
  const [aba, setAba] = useState<'fatura' | 'todos'>('fatura')
  const [mes, setMes] = useState(mesRef)
  const inicioCtrl = idx(dados.lar.inicio_controle)
  const doCartao = useMemo(() => dados.despesas.filter(d => d.cartao_id === cartao.id), [dados, cartao])
  const doMes = doCartao.filter(d => entraNoMes(d, mes)).sort((a, b) => b.valor - a.valor)
  const total = doMes.reduce((s, d) => s + d.valor, 0)
  const nomePessoa = (d: Despesa) => (d.de_quem === 'casal' ? 'Casal' : dados.membros.find(m => m.user_id === d.pessoa_id)?.nome ?? '—')
  const todos = [...doCartao].sort((a, b) => b.inicio.localeCompare(a.inicio))
  const emAberto = doCartao.reduce((s, d) => s + faltaPagar(d, mesRef), 0)

  return (
    <div className="card">
      <h2>{cartao.nome}</h2>
      <p className="suave">
        {cartao.dono_id ? dados.membros.find(m => m.user_id === cartao.dono_id)?.nome : 'Outra pessoa'}
        {cartao.dia_vencimento ? ` · vence dia ${cartao.dia_vencimento}` : ''}
        {cartao.limite != null ? ` · limite ${reais(cartao.limite)}` : ''}
        {` · parcelas em aberto ${reais(emAberto)}`}
      </p>
      <div className="abas-internas" role="tablist">
        <button role="tab" aria-selected={aba === 'fatura'} className={aba === 'fatura' ? 'ativo' : ''} onClick={() => setAba('fatura')}>Fatura por mês</button>
        <button role="tab" aria-selected={aba === 'todos'} className={aba === 'todos' ? 'ativo' : ''} onClick={() => setAba('todos')}>Todos os lançamentos ({doCartao.length})</button>
      </div>

      {aba === 'fatura' ? (
        <div className="pilha">
          <div className="linha" style={{ justifyContent: 'space-between' }}>
            <div className="nav-mes-pequena">
              <button aria-label="Mês anterior" disabled={mes <= inicioCtrl} onClick={() => setMes(mes - 1)}><ChevronLeft size={16} /></button>
              <strong>{tituloMes(mes)}</strong>
              <button aria-label="Próximo mês" onClick={() => setMes(mes + 1)}><ChevronRight size={16} /></button>
            </div>
            <div style={{ textAlign: 'right' }}>
              <strong className={cartao.limite != null && total > cartao.limite ? 'negativo' : ''} style={{ fontSize: '1.15rem' }}>{reais(total)}</strong>
              {cartao.limite != null && <div className="suave">de {reais(cartao.limite)}</div>}
            </div>
          </div>
          {cartao.limite != null && <div className="barra"><span style={{ width: `${Math.min(100, (total / cartao.limite) * 100)}%`, background: total > cartao.limite ? 'var(--negativo)' : undefined }} /></div>}
          <div className="tabela-rolagem">
            <table className="compacta">
              <thead><tr><th>Descrição</th><th>Categoria</th><th>Parcela</th><th>De quem</th><th className="num">Valor</th><th aria-label="Editar" /></tr></thead>
              <tbody>
                {doMes.length === 0 && <tr><td colSpan={6} className="vazio">Nada neste cartão em {tituloMes(mes).toLowerCase()}.</td></tr>}
                {doMes.map(d => (
                  <tr key={d.id}>
                    <td>{d.descricao}</td>
                    <td><span className="cat" style={{ ['--cor' as string]: corCategoria(d.categoria) }}>{d.categoria}</span></td>
                    <td><span className={`etiqueta ${d.tipo}`}>{situacao(d, mes)}</span></td>
                    <td>{nomePessoa(d)}</td>
                    <td className="num">{reais(d.valor)}</td>
                    <td><div className="acoes-linha"><button className="icone" aria-label={`Editar ${d.descricao}`} onClick={() => aoEditar(d)}><Pencil size={15} /></button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="tabela-rolagem">
          <table className="compacta">
            <thead><tr><th>Descrição</th><th>Tipo</th><th>Período</th><th>Situação em {rotuloCurto(mesRef)}</th><th className="num">Valor</th><th className="num">Valor cheio</th><th className="num">Falta</th><th aria-label="Editar" /></tr></thead>
            <tbody>
              {todos.length === 0 && <tr><td colSpan={8} className="vazio">Nenhum lançamento neste cartão.</td></tr>}
              {todos.map(d => (
                <tr key={d.id}>
                  <td>{d.descricao}<span className="sub">{nomePessoa(d)} · {d.categoria}</span></td>
                  <td><span className={`etiqueta ${d.tipo}`}>{TIPO[d.tipo]}{d.tipo === 'parcelada' ? ` ${d.parcelas}x` : ''}</span></td>
                  <td>{periodo(d)}</td>
                  <td>{situacao(d, mesRef)}</td>
                  <td className="num">{reais(d.valor)}{d.tipo !== 'avista' && <span className="sub">{d.tipo === 'fixa' ? 'por mês' : 'por parcela'}</span>}</td>
                  <td className="num">{d.tipo === 'parcelada' ? reais(d.valor * (d.parcelas ?? 1)) : d.tipo === 'avista' ? reais(d.valor) : '—'}</td>
                  <td className="num">{d.tipo === 'parcelada' ? reais(faltaPagar(d, mesRef)) : '—'}</td>
                  <td><div className="acoes-linha"><button className="icone" aria-label={`Editar ${d.descricao}`} onClick={() => aoEditar(d)}><Pencil size={15} /></button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default function Cartoes({ dados, recarregar, aoEditarDespesa }: { dados: Dados; recarregar: () => void; aoEditarDespesa: (d: Despesa) => void }) {
  const [form, setForm] = useState<{ editando: Cartao | null } | null>(null)
  const [detalhe, setDetalhe] = useState<Cartao | null>(null)
  const ref = Math.max(mesAtual(), idx(dados.lar.inicio_controle))

  const alternar = async (c: Cartao) => {
    const { error } = await supabase.from('cartoes').update({ ativo: !c.ativo }).eq('id', c.id)
    if (error) { console.error('[cartao]', error); alert(error.message); return }
    recarregar()
  }

  const linhas = dados.cartoes.map(c => {
    const doCartao = dados.despesas.filter(d => d.cartao_id === c.id)
    return {
      c,
      fatura: doCartao.filter(d => entraNoMes(d, ref)).reduce((s, d) => s + d.valor, 0),
      aberto: doCartao.reduce((s, d) => s + faltaPagar(d, ref), 0),
      qtd: doCartao.length,
    }
  })

  return (
    <div className="pilha-grande">
      <div className="cabecalho-pagina">
        <div><h1>Cartões</h1><p className="suave">Fatura de {tituloMes(ref).toLowerCase()} e parcelas em aberto. Clique em um cartão para ver tudo o que foi lançado nele.</p></div>
        <button className="primario" onClick={() => setForm({ editando: null })}><Plus size={17} /> Novo cartão</button>
      </div>

      <div className="tabela-rolagem">
        <table className="compacta">
          <thead><tr><th>Cartão</th><th className="num">Fatura de {rotuloCurto(ref)}</th><th>Uso do limite</th><th className="num">Parcelas em aberto</th><th className="num">Vence</th><th aria-label="Ações" /></tr></thead>
          <tbody>
            {linhas.length === 0 && <tr><td colSpan={6} className="vazio">Nenhum cartão ainda. Sem cartão, os gastos ficam como Pix, débito ou boleto.</td></tr>}
            {linhas.map(({ c, fatura, aberto, qtd }) => (
              <tr key={c.id} className={c.ativo ? '' : 'inativo'}>
                <td>
                  <button className="link" style={{ padding: 0, color: 'var(--texto)', fontWeight: 600 }} onClick={() => setDetalhe(c)}>{c.nome}</button>
                  <span className="sub">{c.dono_id ? dados.membros.find(m => m.user_id === c.dono_id)?.nome : 'Outra pessoa'} · {qtd} lançamento{qtd === 1 ? '' : 's'}{c.ativo ? '' : ' · desativado'}</span>
                </td>
                <td className={`num ${c.limite != null && fatura > c.limite ? 'negativo' : ''}`}>{reais(fatura)}</td>
                <td>{c.limite != null ? <><span className="mini-barra"><span style={{ width: `${Math.min(100, (fatura / c.limite) * 100)}%`, background: fatura > c.limite ? 'var(--negativo)' : 'var(--primaria)' }} /></span> <small className="suave">de {reais(c.limite)}</small></> : <small className="suave">sem limite</small>}</td>
                <td className="num">{reais(aberto)}</td>
                <td className="num">{c.dia_vencimento ? `dia ${c.dia_vencimento}` : '—'}</td>
                <td><div className="acoes-linha">
                  <button className="icone" aria-label={`Ver lançamentos de ${c.nome}`} title="Ver lançamentos" onClick={() => setDetalhe(c)}><List size={16} /></button>
                  <button className="icone" aria-label={`Editar ${c.nome}`} title="Editar" onClick={() => setForm({ editando: c })}><Pencil size={15} /></button>
                  <button className="icone" aria-label={c.ativo ? `Desativar ${c.nome}` : `Reativar ${c.nome}`} title={c.ativo ? 'Desativar' : 'Reativar'} onClick={() => alternar(c)}><Power size={15} /></button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {form && (
        <Modal titulo={form.editando ? 'Editar cartão' : 'Novo cartão'} tamanho="pequeno" aoFechar={() => setForm(null)}>
          <FormCartao dados={dados} editando={form.editando} aoCancelar={() => setForm(null)} aoSalvar={() => { setForm(null); recarregar() }} />
        </Modal>
      )}
      {detalhe && (
        <Modal titulo={`Lançamentos de ${detalhe.nome}`} tamanho="grande" aoFechar={() => setDetalhe(null)}>
          <DetalheCartao dados={dados} cartao={dados.cartoes.find(c => c.id === detalhe.id) ?? detalhe} mesRef={ref} aoEditar={d => { setDetalhe(null); aoEditarDespesa(d) }} />
        </Modal>
      )}
    </div>
  )
}
