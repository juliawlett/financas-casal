import { useMemo, useState, type FormEvent } from 'react'
import { CalendarClock, ChevronLeft, ChevronRight, CreditCard, Layers, List, Pencil, Plus, Power, Search, TrendingUp } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { lerValor, reais } from '../lib/formato'
import { entraNoMes, faltaPagar, idx, rotuloCurto, situacao, tituloMes, ultimoMes } from '../lib/mes'
import { corCategoria } from '../lib/cores'
import type { Cartao, Despesa } from '../lib/tipos'
import type { Dados } from '../pages/Casa'
import Modal from './Modal'
import { CabecalhoPagina, Filtro, Kpi } from './Pagina'
import { diasAte } from '../lib/alertas'
import type { MesIdx } from '../lib/mes'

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

const BANCOS: { teste: RegExp; nome: string; sigla: string; cor: string; texto?: string }[] = [
  { teste: /nubank|\bnu\b/i, nome: 'Nubank', sigla: 'Nu', cor: '#820ad1' },
  { teste: /ita[uú]/i, nome: 'Itaú', sigla: 'It', cor: '#ec7000' },
  { teste: /inter/i, nome: 'Inter', sigla: 'In', cor: '#ff7a00' },
  { teste: /picpay/i, nome: 'PicPay', sigla: 'PP', cor: '#11c76f' },
  { teste: /bradesco/i, nome: 'Bradesco', sigla: 'Br', cor: '#cc092f' },
  { teste: /santander/i, nome: 'Santander', sigla: 'Sa', cor: '#ec0000' },
  { teste: /caixa/i, nome: 'Caixa', sigla: 'Cx', cor: '#005ca9' },
  { teste: /\bc6\b/i, nome: 'C6 Bank', sigla: 'C6', cor: '#242424' },
  { teste: /mercado ?pago/i, nome: 'Mercado Pago', sigla: 'MP', cor: '#009ee3' },
  { teste: /banco do brasil|\bbb\b/i, nome: 'Banco do Brasil', sigla: 'BB', cor: '#f8d117', texto: '#0b2b6b' },
]
const bancoDe = (nome: string) => BANCOS.find(b => b.teste.test(nome)) ?? null
const nomeCurto = (c: Cartao) => bancoDe(c.nome)?.nome ?? c.nome.replace(/^cart[aã]o\s+(d[oa]\s+)?/i, '')

function IconeBanco({ cartao }: { cartao: Cartao }) {
  const b = bancoDe(cartao.nome)
  if (!b) return <span className="icone-banco generico" aria-hidden><CreditCard size={17} /></span>
  return <span className="icone-banco" aria-hidden style={{ background: b.cor, color: b.texto ?? '#fff' }}>{b.sigla}</span>
}

const dataNoMes = (m: MesIdx, dia: number) => {
  const a = Math.floor(m / 12), mm = m % 12
  return new Date(a, mm, Math.min(dia, new Date(a, mm + 1, 0).getDate()))
}

export default function Cartoes({ dados, recarregar, aoEditarDespesa, mes, minMes, setMes }: {
  dados: Dados
  recarregar: () => void
  aoEditarDespesa: (d: Despesa) => void
  mes: MesIdx
  minMes: MesIdx
  setMes: (m: MesIdx) => void
}) {
  const [form, setForm] = useState<{ editando: Cartao | null } | null>(null)
  const [detalhe, setDetalhe] = useState<Cartao | null>(null)
  const [busca, setBusca] = useState('')
  const [titular, setTitular] = useState('todos') // todos | user_id | outra
  const [situacaoF, setSituacaoF] = useState('todos') // todos | fatura | sem
  const [ordem, setOrdem] = useState('vencimento') // vencimento | fatura
  const ref = mes

  const alternar = async (c: Cartao) => {
    const { error } = await supabase.from('cartoes').update({ ativo: !c.ativo }).eq('id', c.id)
    if (error) { console.error('[cartao]', error); alert(error.message); return }
    recarregar()
  }

  const nomeTitular = (c: Cartao) => (c.dono_id ? dados.membros.find(m => m.user_id === c.dono_id)?.nome ?? '—' : null)
  const linhasTodas = dados.cartoes.map(c => {
    const doCartao = dados.despesas.filter(d => d.cartao_id === c.id)
    const doMes = doCartao.filter(d => entraNoMes(d, ref))
    return {
      c,
      fatura: doMes.reduce((s, d) => s + d.valor, 0),
      aberto: doCartao.reduce((s, d) => s + faltaPagar(d, ref), 0),
      qtdMes: doMes.length,
      qtd: doCartao.length,
    }
  })
  const maxQtd = Math.max(0, ...linhasTodas.map(l => l.qtd))
  const termo = busca.trim().toLowerCase()
  const linhas = linhasTodas
    .filter(l => titular === 'todos' || (titular === 'outra' ? !l.c.dono_id : l.c.dono_id === titular))
    .filter(l => situacaoF === 'todos' || (situacaoF === 'fatura' ? l.fatura !== 0 : l.fatura === 0))
    .filter(l => !termo || [l.c.nome, nomeTitular(l.c) ?? 'outra pessoa', bancoDe(l.c.nome)?.nome ?? ''].join(' ').toLowerCase().includes(termo))
    .sort((a, b) => ordem === 'fatura'
      ? b.fatura - a.fatura
      : (a.c.dia_vencimento ?? 99) - (b.c.dia_vencimento ?? 99) || a.c.nome.localeCompare(b.c.nome))

  // Indicadores consolidados
  const totalFaturas = linhasTodas.reduce((s, l) => s + l.fatura, 0)
  const comSaldo = linhasTodas.filter(l => l.fatura !== 0).length
  const totalAberto = linhasTodas.reduce((s, l) => s + l.aberto, 0)
  const porTitular = [
    ...dados.membros.map(m => ({ nome: m.nome, n: dados.cartoes.filter(c => c.dono_id === m.user_id).length })),
    { nome: 'Outra pessoa', n: dados.cartoes.filter(c => !c.dono_id).length },
  ].filter(x => x.n > 0)
  const porDia = new Map<number, { total: number; nomes: string[] }>()
  for (const l of linhasTodas) {
    if (l.fatura === 0 || !l.c.dia_vencimento) continue
    const g = porDia.get(l.c.dia_vencimento) ?? { total: 0, nomes: [] }
    g.total += l.fatura
    g.nomes.push(nomeCurto(l.c))
    porDia.set(l.c.dia_vencimento, g)
  }
  const vencimentos = [...porDia.entries()].sort((a, b) => a[0] - b[0]).slice(0, 2)
  const lancMes = linhasTodas.reduce((s, l) => s + l.qtdMes, 0)

  return (
    <div className="pilha-grande">
      <CabecalhoPagina
        trilha={['Finanças familiares', 'Gestão de crédito']}
        titulo="Cartões"
        subtitulo={`Fatura de ${tituloMes(ref).toLowerCase()} e parcelas em aberto. Clique em um cartão para ver tudo o que foi lançado nele.`}
        mes={mes} minMes={minMes} setMes={setMes}
        acao={<button className="primario" onClick={() => setForm({ editando: null })}><Plus size={17} /> Novo cartão</button>}
      />

      <div className="kpis">
        <Kpi titulo={`Faturas do mês (${rotuloCurto(ref)})`} icone={<TrendingUp size={15} />} valor={reais(totalFaturas)}
          rodape={`Total em ${comSaldo} cart${comSaldo === 1 ? 'ão' : 'ões'} com saldo`} />
        <Kpi titulo="Parcelas em aberto" icone={<Layers size={15} />} valor={reais(totalAberto)} rodape="Compromissos parcelados futuros" />
        <Kpi titulo="Cartões cadastrados" valor={`${dados.cartoes.length} cart${dados.cartoes.length === 1 ? 'ão' : 'ões'}`}
          rodape={porTitular.map(x => `${x.n} ${x.nome}`).join(' • ') || 'Nenhum ainda'} />
        <Kpi titulo="Próximos vencimentos" icone={<CalendarClock size={15} />}>
          {vencimentos.length === 0 ? <span className="suave">Sem faturas neste mês</span> : vencimentos.map(([dia, g]) => (
            <strong key={dia} className="kpi-linha">Dia {String(dia).padStart(2, '0')} • {reais(g.total)} <span className="suave">({g.nomes.join(' & ')})</span></strong>
          ))}
        </Kpi>
      </div>

      <section className="card sem-padding">
        <div className="filtros-grupo barra-filtros">
          <div className="filtro busca-filtro">
            <span className="suave">&nbsp;</span>
            <div className="busca"><Search size={15} /><input type="search" placeholder="Buscar cartão por nome, titular ou banco…" aria-label="Buscar cartão" value={busca} onChange={e => setBusca(e.target.value)} /></div>
          </div>
          <Filtro rotulo="Titular" valor={titular} setValor={setTitular}
            opcoes={[{ id: 'todos', rotulo: 'Todos' }, ...dados.membros.map(m => ({ id: m.user_id, rotulo: m.nome })), { id: 'outra', rotulo: 'Outra pessoa' }]} />
          <Filtro rotulo="Situação" valor={situacaoF} setValor={setSituacaoF}
            opcoes={[{ id: 'todos', rotulo: 'Todos' }, { id: 'fatura', rotulo: 'Com fatura' }, { id: 'sem', rotulo: 'Sem uso' }]} />
          <Filtro rotulo="Ordenar por" valor={ordem} setValor={setOrdem}
            opcoes={[{ id: 'vencimento', rotulo: 'Vencimento' }, { id: 'fatura', rotulo: 'Maior fatura' }]} />
          <span className="espaco" />
          <small className="suave contagem">{dados.cartoes.length} cartões cadastrados • {lancMes} lançamentos no mês</small>
        </div>

        <div className="tabela-rolagem sem-borda">
          <table className="compacta">
            <thead><tr><th>Cartão & banco</th><th>Titular & lançamentos</th><th className="num">Fatura de {rotuloCurto(ref)}</th><th>Uso do limite</th><th className="num">Parcelas em aberto</th><th>Vencimento</th><th className="num">Ações</th></tr></thead>
            <tbody>
              {linhas.length === 0 && <tr><td colSpan={7} className="vazio">{dados.cartoes.length ? 'Nenhum cartão com esses filtros.' : 'Nenhum cartão ainda. Sem cartão, os gastos ficam como Pix, débito ou boleto.'}</td></tr>}
              {linhas.map(({ c, fatura, aberto, qtd }) => {
                const venc = c.dia_vencimento ? dataNoMes(ref, c.dia_vencimento) : null
                const n = venc ? diasAte(venc) : null
                const perto = fatura > 0 && n != null && n >= 0 && n <= 10
                const uso = c.limite ? fatura / c.limite : 0
                return (
                  <tr key={c.id} className={c.ativo ? '' : 'inativo'}>
                    <td>
                      <div className="cartao-nome">
                        <IconeBanco cartao={c} />
                        <span><button className="link" style={{ padding: 0, color: 'var(--texto)', fontWeight: 600 }} onClick={() => setDetalhe(c)}>{c.nome}</button>
                          <span className="sub">{bancoDe(c.nome)?.nome ?? (c.dono_id ? 'Cartão' : 'Outra pessoa')}{c.ativo ? '' : ' · desativado'}</span></span>
                      </div>
                    </td>
                    <td>{nomeTitular(c) ?? 'Outra pessoa'}
                      <span className="sub">{qtd > 0 && qtd === maxQtd ? <span className="selo" style={{ background: 'var(--primaria-clara)', color: 'var(--primaria-texto)' }}>{qtd} lançamentos</span> : `${qtd} lançamento${qtd === 1 ? '' : 's'}`}</span></td>
                    <td className={`num ${fatura === 0 ? 'suave' : ''}`}><strong style={{ fontWeight: fatura === 0 ? 400 : 600 }} className={c.limite != null && fatura > c.limite ? 'negativo' : ''}>{reais(fatura)}</strong></td>
                    <td>{c.limite != null ? (
                      <div className="uso-limite">
                        <div className="linha" style={{ gap: 8 }}><span className="mini-barra larga"><span style={{ width: `${Math.min(100, uso * 100)}%`, background: uso > 1 ? 'var(--negativo)' : uso > 0.8 ? 'var(--alerta)' : 'var(--primaria)' }} /></span><small>{Math.round(uso * 100)}%</small></div>
                        <small className="suave">{reais(fatura)} de {reais(c.limite)}</small>
                      </div>
                    ) : <span className="suave">Sem limite cadastrado</span>}</td>
                    <td className="num">{reais(aberto)}</td>
                    <td>{c.dia_vencimento ? <span className={`selo ${perto ? 'selo-atencao' : 'selo-neutro'}`}>Dia {String(c.dia_vencimento).padStart(2, '0')}</span> : <span className="suave">—</span>}</td>
                    <td><div className="acoes-linha">
                      <button className="icone texto" onClick={() => setDetalhe(c)}><List size={16} /> Ver lançamentos</button>
                      <button className="icone" aria-label={`Editar ${c.nome}`} title="Editar" onClick={() => setForm({ editando: c })}><Pencil size={15} /></button>
                      <button className="icone" aria-label={c.ativo ? `Desativar ${c.nome}` : `Reativar ${c.nome}`} title={c.ativo ? 'Desativar' : 'Reativar'} onClick={() => alternar(c)}><Power size={15} /></button>
                    </div></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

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
