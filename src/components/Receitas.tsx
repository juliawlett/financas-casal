import { useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, ChevronsLeft, Pencil, Plus, Search, Trash2, TrendingUp } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { hojeISO, lerValor, reais } from '../lib/formato'
import { idx, receitaNoMes, rotuloCurto, type MesIdx } from '../lib/mes'
import { iniciais } from '../lib/cores'
import { porcento } from '../lib/formato'
import { CabecalhoPagina, Filtro, Kpi } from './Pagina'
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

const POR_PAGINA = 10

export default function Receitas({ dados, recarregar, mes, minMes, setMes }: {
  dados: Dados
  recarregar: () => void
  mes: MesIdx
  minMes: MesIdx
  setMes: (m: MesIdx) => void
}) {
  const [form, setForm] = useState<{ editando: Receita | null } | null>(null)
  const [busca, setBusca] = useState('')
  const [morador, setMorador] = useState('todos')
  const [tipo, setTipo] = useState('todas') // todas | fixa | avulsa
  const [periodo, setPeriodo] = useState('todas') // todas | vigentes | futuras
  const [pagina, setPagina] = useState(1)
  const ref = mes
  const membroIdx = (id: string) => Math.max(0, dados.membros.findIndex(m => m.user_id === id))
  const nome = (id: string) => dados.membros.find(m => m.user_id === id)?.nome ?? '—'

  const excluir = async (r: Receita) => {
    if (!confirm(`Excluir "${r.descricao}"?`)) return
    const { error } = await supabase.from('receitas').delete().eq('id', r.id)
    if (error) { console.error('[receita]', error); alert(error.message); return }
    recarregar()
  }

  const vigente = (r: Receita) => receitaNoMes(r, ref)
  const futura = (r: Receita) => idx(r.inicio) > ref
  const status = (r: Receita) => vigente(r)
    ? { texto: `Vigente em ${rotuloCurto(ref)}`, tom: 'bom' }
    : futura(r) ? { texto: `Futura (a partir de ${rotuloCurto(idx(r.inicio))})`, tom: 'info' } : { texto: 'Encerrada', tom: 'neutro' }

  const porPessoa = dados.membros.map((m, i) => ({
    ...m, i,
    total: dados.receitas.filter(r => r.pessoa_id === m.user_id && vigente(r)).reduce((s, r) => s + r.valor, 0),
    qtd: dados.receitas.filter(r => r.pessoa_id === m.user_id && vigente(r)).length,
  }))
  const totalCasa = porPessoa.reduce((s, p) => s + p.total, 0)
  const vigentes = dados.receitas.filter(vigente).length
  const futuras = dados.receitas.filter(futura).length

  const termo = busca.trim().toLowerCase()
  const lista = dados.receitas
    .filter(r => morador === 'todos' || r.pessoa_id === morador)
    .filter(r => tipo === 'todas' || r.tipo === tipo)
    .filter(r => periodo === 'todas' || (periodo === 'vigentes' ? vigente(r) : futura(r)))
    .filter(r => !termo || `${r.descricao} ${nome(r.pessoa_id)}`.toLowerCase().includes(termo))
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA))
  const pag = Math.min(pagina, paginas)
  const visiveis = lista.slice((pag - 1) * POR_PAGINA, pag * POR_PAGINA)
  const mudar = (f: () => void) => { f(); setPagina(1) }

  const Chip = ({ id }: { id: string }) => (
    <span className="chip-pessoa"><span className={`avatar mini ${membroIdx(id) % 2 ? 'b' : ''}`}>{iniciais(nome(id))}</span>{nome(id)}</span>
  )

  return (
    <div className="pilha-grande">
      <CabecalhoPagina
        trilha={['Finanças familiares']}
        titulo="Receitas"
        subtitulo="Salários e entradas de cada uma. Fixas repetem todo mês até a data de parar."
        mes={mes} minMes={minMes} setMes={setMes}
        acao={<button className="primario" onClick={() => setForm({ editando: null })}><Plus size={17} /> Nova receita</button>}
      />

      <div className="kpis">
        <Kpi titulo="Total de receitas da casa" valor={reais(totalCasa)}
          extra={<span className="pilula bom" style={{ alignSelf: 'flex-start' }}><TrendingUp size={12} /> {vigentes} receita{vigentes === 1 ? '' : 's'} vigente{vigentes === 1 ? '' : 's'}</span>}
          rodape={`Soma de todas as entradas em ${rotuloCurto(ref)}`} />
        {porPessoa.map(p => (
          <Kpi key={p.user_id} titulo={`Receitas de ${p.nome}`} icone={<Chip id={p.user_id} />} valor={reais(p.total)}
            extra={<span className="pilula neutra" style={{ alignSelf: 'flex-start' }}><TrendingUp size={12} /> {totalCasa ? porcento(p.total / totalCasa) : '0%'} da renda familiar</span>}
            rodape={`${p.qtd} entrada${p.qtd === 1 ? '' : 's'} em ${rotuloCurto(ref)}`} />
        ))}
        {porPessoa.length === 2 && (
          <Kpi titulo="Divisão da renda familiar">
            <small className="suave">Participação</small>
            <div className="barra dividida grossa-2" aria-hidden>
              <span style={{ width: `${totalCasa ? (porPessoa[0].total / totalCasa) * 100 : 50}%`, background: 'var(--primaria)' }} />
              <span style={{ flex: 1, background: 'var(--c5)' }} />
            </div>
            <div className="linha" style={{ justifyContent: 'space-between' }}>
              {porPessoa.map(p => (
                <span key={p.user_id} className="pilha" style={{ gap: 0, alignItems: p.i ? 'flex-end' : 'flex-start' }}>
                  <strong className="linha" style={{ gap: 6 }}><span className={`avatar mini ${p.i % 2 ? 'b' : ''}`}>{iniciais(p.nome)}</span>{p.nome} {totalCasa ? porcento(p.total / totalCasa) : '—'}</strong>
                  <small className="suave">{reais(p.total)}</small>
                </span>
              ))}
            </div>
          </Kpi>
        )}
      </div>

      <div className="filtros-grupo">
        <div className="filtro busca-filtro" style={{ flex: '0 1 260px' }}>
          <span className="suave">&nbsp;</span>
          <div className="busca"><Search size={15} /><input type="search" placeholder="Buscar receita…" aria-label="Buscar receita" value={busca} onChange={e => mudar(() => setBusca(e.target.value))} /></div>
        </div>
        <Filtro rotulo="Moradora" valor={morador} setValor={v => mudar(() => setMorador(v))} opcoes={[{ id: 'todos', rotulo: 'Todas' }, ...dados.membros.map(m => ({ id: m.user_id, rotulo: m.nome }))]} />
        <Filtro rotulo="Tipo" valor={tipo} setValor={v => mudar(() => setTipo(v))} opcoes={[{ id: 'todas', rotulo: 'Todas' }, { id: 'fixa', rotulo: 'Recorrente' }, { id: 'avulsa', rotulo: 'Avulsa' }]} />
        <Filtro rotulo="Período" valor={periodo} setValor={v => mudar(() => setPeriodo(v))} opcoes={[{ id: 'todas', rotulo: 'Todas' }, { id: 'vigentes', rotulo: 'Vigentes este mês' }, { id: 'futuras', rotulo: 'Futuras' }]} />
        <span className="espaco" />
        <small className="suave contagem">{dados.receitas.length} receitas cadastradas • {vigentes} vigentes no mês • {futuras} planejadas/futuras</small>
      </div>

      <section className="card sem-padding">
        <h2 className="titulo-tabela">Listagem de receitas</h2>
        <div className="tabela-rolagem sem-borda">
          <table className="compacta">
            <thead><tr><th>Descrição</th><th>Moradora</th><th className="num">Valor</th><th>Tipo</th><th>Início</th><th>Fim / encerramento</th><th>Status / vigência</th><th className="num">Ações</th></tr></thead>
            <tbody>
              {visiveis.length === 0 && <tr><td colSpan={8} className="vazio">{dados.receitas.length ? 'Nenhuma receita com esses filtros.' : 'Nenhuma receita ainda.'}</td></tr>}
              {visiveis.map(r => {
                const st = status(r)
                const terminaAgora = r.tipo === 'fixa' && r.parar_em && idx(r.parar_em) === ref
                return (
                  <tr key={r.id}>
                    <td>{r.descricao}</td>
                    <td><Chip id={r.pessoa_id} /></td>
                    <td className="num positivo"><strong style={{ fontWeight: 600 }}>{reais(r.valor)}</strong></td>
                    <td>{r.tipo === 'fixa' ? <span className="etiqueta fixa">Recorrente • Todo mês</span> : <span className="etiqueta">Avulsa</span>}</td>
                    <td>{dataBR(r.inicio)}</td>
                    <td>{r.tipo === 'avulsa'
                      ? <>—<span className="sub">Única / pontual</span></>
                      : r.parar_em ? <>{dataBR(r.parar_em)}{terminaAgora && <span className="sub">Termina este mês</span>}</> : <span className="etiqueta">Sem fim</span>}</td>
                    <td><span className={`selo selo-${st.tom}`}>{st.texto}</span></td>
                    <td><div className="acoes-linha">
                      <button className="icone" aria-label={`Editar ${r.descricao}`} onClick={() => setForm({ editando: r })}><Pencil size={15} /></button>
                      <button className="icone excluir" aria-label={`Excluir ${r.descricao}`} onClick={() => excluir(r)}><Trash2 size={15} /></button>
                    </div></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="rodape-tabela" style={{ padding: '0 18px 14px' }}>
          <span className="espaco" />
          <span className="suave">Mostrando {lista.length ? (pag - 1) * POR_PAGINA + 1 : 0}-{(pag - 1) * POR_PAGINA + visiveis.length} de {lista.length} receitas</span>
          <div className="paginas">
            <button className="icone" aria-label="Primeira página" disabled={pag === 1} onClick={() => setPagina(1)}><ChevronsLeft size={16} /></button>
            <button className="icone" aria-label="Página anterior" disabled={pag === 1} onClick={() => setPagina(pag - 1)}><ChevronLeft size={16} /></button>
            <button className="icone" aria-label="Próxima página" disabled={pag === paginas} onClick={() => setPagina(pag + 1)}><ChevronRight size={16} /></button>
          </div>
        </div>
      </section>

      {form && (
        <Modal titulo={form.editando ? 'Editar receita' : 'Nova receita'} tamanho="pequeno" aoFechar={() => setForm(null)}>
          <FormReceita dados={dados} editando={form.editando} aoCancelar={() => setForm(null)} aoSalvar={() => { setForm(null); recarregar() }} />
        </Modal>
      )}
    </div>
  )
}
