import { useMemo, useState } from 'react'
import {
  ArrowLeftRight, CalendarClock, ChevronLeft, ChevronRight, CreditCard, House, Lightbulb, Pencil,
  PiggyBank, Search, Trash2, TriangleAlert, User, Users,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { gastoNaCategoria, idx, parteDe, resumoDoMes, rotuloCurto, situacao, situacaoTeto, type MesIdx } from '../lib/mes'
import { porcento, reais } from '../lib/formato'
import { corCategoria } from '../lib/cores'
import { diasAte, proximosVencimentos } from '../lib/alertas'
import type { Despesa } from '../lib/tipos'
import type { Dados } from '../pages/Casa'

const POR_PAGINA = 10
const ROTULO_TETO = { passou: 'Passou', perto: 'Perto do teto', dentro: 'Dentro' } as const

function Donut({ fatias, total }: { fatias: { nome: string; valor: number; cor: string }[]; total: number }) {
  const r = 58, c = 2 * Math.PI * r
  let acum = 0
  return (
    <svg viewBox="0 0 150 150" className="donut" role="img" aria-label="Despesas por categoria">
      <circle cx="75" cy="75" r={r} fill="none" stroke="var(--superficie-2)" strokeWidth="16" />
      {fatias.map(f => {
        const frac = total > 0 ? f.valor / total : 0
        const el = (
          <circle key={f.nome} cx="75" cy="75" r={r} fill="none" stroke={f.cor} strokeWidth="16"
            strokeDasharray={`${Math.max(0, frac * c - 2)} ${c}`} strokeDashoffset={-acum * c} transform="rotate(-90 75 75)">
            <title>{`${f.nome}: ${reais(f.valor)}`}</title>
          </circle>
        )
        acum += frac
        return el
      })}
      <text x="75" y="68" textAnchor="middle" className="rotulo">Total</text>
      <text x="75" y="88" textAnchor="middle" fontSize="15" fontWeight="700">{reais(total)}</text>
    </svg>
  )
}

export default function Mes({ dados, userId, mes, recarregar, aoLancar, aoEditar }: {
  dados: Dados
  userId: string
  mes: MesIdx
  recarregar: () => void
  aoLancar: () => void
  aoEditar: (d: Despesa) => void
}) {
  const [filtro, setFiltro] = useState<string>('todos') // 'todos' | 'casal' | user_id
  const [categoria, setCategoria] = useState('')
  const [pagamento, setPagamento] = useState('') // '' | 'pix' | cartao_id
  const [busca, setBusca] = useState('')
  const [pagina, setPagina] = useState(1)

  const resumo = useMemo(() => resumoDoMes(dados.despesas, dados.receitas, dados.membros, dados.lar.divisao, mes), [dados, mes])
  const anterior = useMemo(() => resumoDoMes(dados.despesas, dados.receitas, dados.membros, dados.lar.divisao, mes - 1), [dados, mes])
  const nomeCartao = (id: string | null) => dados.cartoes.find(c => c.id === id)?.nome ?? 'Pix, débito ou boleto'
  const nomePessoa = (id: string | null) => dados.membros.find(m => m.user_id === id)?.nome ?? 'Casa'

  const pessoaFiltro = resumo.pessoas.find(p => p.user_id === filtro)
  const parte = (d: Despesa) => (pessoaFiltro ? parteDe(d, pessoaFiltro.user_id, pessoaFiltro.parteDaCasa) : d.valor)
  const termo = busca.trim().toLowerCase()

  const linhas = resumo.despesas
    .filter(d => filtro !== 'casal' || d.de_quem === 'casal')
    .filter(d => !categoria || d.categoria === categoria)
    .filter(d => !pagamento || (pagamento === 'pix' ? !d.cartao_id : d.cartao_id === pagamento))
    .filter(d => !termo || d.descricao.toLowerCase().includes(termo))
    .map(d => ({ d, valor: parte(d) }))
    .filter(l => l.valor !== 0)
    .sort((a, b) => Number(a.d.inicio.slice(8, 10)) - Number(b.d.inicio.slice(8, 10)) || b.valor - a.valor)

  const paginas = Math.max(1, Math.ceil(linhas.length / POR_PAGINA))
  const pag = Math.min(pagina, paginas)
  const visiveis = linhas.slice((pag - 1) * POR_PAGINA, pag * POR_PAGINA)

  // Categorias do mês (da visão filtrada por pessoa)
  const cats = useMemo(() => {
    const t = new Map<string, number>()
    for (const d of resumo.despesas) { const v = parte(d); if (v > 0) t.set(d.categoria, (t.get(d.categoria) ?? 0) + v) }
    const lista = [...t.entries()].sort((a, b) => b[1] - a[1])
    const total = lista.reduce((s, [, v]) => s + v, 0)
    const top = lista.slice(0, 5).map(([nome, valor]) => ({ nome, valor, cor: corCategoria(nome) }))
    const resto = lista.slice(5).reduce((s, [, v]) => s + v, 0)
    if (resto > 0) top.push({ nome: 'Outras', valor: resto, cor: 'var(--c10)' })
    return { fatias: top, total }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumo, filtro])

  const tetos = dados.tetos.map(t => { const gasto = gastoNaCategoria(resumo, t); return { ...t, gasto, sit: situacaoTeto(gasto, t.valor) } })
  const faturas = dados.cartoes
    .map(c => ({ c, total: resumo.despesas.filter(d => d.cartao_id === c.id).reduce((s, d) => s + d.valor, 0) }))
    .filter(f => f.total !== 0)
  const vencimentos = proximosVencimentos(dados).slice(0, 5)

  const gastoPct = resumo.totalReceitas > 0 ? resumo.totalDespesas / resumo.totalReceitas : 0
  const diff = resumo.sobra - anterior.sobra
  const reserva = dados.lar.reserva_mensal
  const guardavel = Math.max(0, resumo.sobra)

  const estourados = tetos.filter(t => t.sit === 'passou')
  const faixa = resumo.sobra < 0
    ? { tom: 'ruim', icone: <TriangleAlert size={18} />, texto: `Este mês deve fechar ${reais(resumo.sobra)} no vermelho. Veja em Metas quanto falta e simule antes de novas compras.` }
    : estourados.length
      ? { tom: 'atencao', icone: <TriangleAlert size={18} />, texto: `${estourados.map(t => t.categoria).join(' e ')} ${estourados.length > 1 ? 'passaram' : 'passou'} do teto neste mês.` }
      : { tom: 'info', icone: <Lightbulb size={18} />, texto: dados.lar.divisao === 'proporcional' ? `Divisão proporcional à renda: ${resumo.pessoas.map(p => `${porcento(p.parteDaCasa)} ${p.nome}`).join(' / ')}.` : 'Despesas do casal divididas meio a meio.' }

  const excluir = async (d: Despesa) => {
    if (!confirm(`Excluir "${d.descricao}"? Isso apaga todos os meses deste gasto.`)) return
    const { error } = await supabase.from('despesas').delete().eq('id', d.id)
    if (error) { console.error('[excluir]', error); alert(error.message); return }
    recarregar()
  }
  const mudar = (f: () => void) => { f(); setPagina(1) }
  const tom = (v: number) => (v < 0 ? 'negativo' : 'positivo')
  const dataDoMes = (d: Despesa) => `${d.inicio.slice(8, 10)} ${rotuloCurto(mes).replace('/', ' 20')}`

  return (
    <div className="pilha-grande">
      <section className="cartoes-resumo">
        <div className="card resumo">
          <div className="resumo-titulo"><House size={18} /> Sobra da casa</div>
          <div className="valor-linha">
            <strong className={`grande ${tom(resumo.sobra)}`}>{reais(resumo.sobra)}</strong>
            {mes - 1 >= idx(dados.lar.inicio_controle) && anterior.totalReceitas + anterior.totalDespesas > 0 && Math.abs(diff) >= 0.01 && (
              <span className={`pilula ${diff >= 0 ? 'bom' : 'ruim'}`}>{diff >= 0 ? '+' : '−'}{reais(Math.abs(diff))} vs {rotuloCurto(mes - 1).split('/')[0]}</span>
            )}
          </div>
          <span className="suave">Receitas {reais(resumo.totalReceitas)} · Despesas {reais(resumo.totalDespesas)}</span>
          <div className="barra" aria-hidden><span style={{ width: `${Math.min(100, gastoPct * 100)}%`, background: gastoPct > 1 ? 'var(--negativo)' : undefined }} /></div>
          <small className="suave">{resumo.totalReceitas > 0 ? `${porcento(gastoPct)} da renda gasta` : 'Sem receitas lançadas neste mês'}</small>
        </div>

        {resumo.pessoas.map((p, i) => {
          const usado = p.renda > 0 ? p.gastos / p.renda : 0
          return (
            <div key={p.user_id} className="card resumo">
              <div className="resumo-titulo">{i === 0 ? <Users size={18} /> : <User size={18} />} {p.nome}{p.user_id === userId ? ' (você)' : ''}</div>
              <span className="suave">Saldo disponível</span>
              <strong className={`medio ${p.sobra < 0 ? 'negativo' : ''}`}>{reais(p.sobra)}</strong>
              <div className="barra" aria-hidden><span style={{ width: `${Math.min(100, usado * 100)}%`, background: usado > 1 ? 'var(--negativo)' : undefined }} /></div>
              <small className="suave">Renda {reais(p.renda)} · Gastos {reais(p.gastos)} ({porcento(p.parteDaCasa)} da casa)</small>
            </div>
          )
        })}

        {resumo.pessoas.length === 2 && (
          <div className="card resumo">
            <div className="resumo-titulo"><ArrowLeftRight size={18} /> Divisão {dados.lar.divisao === 'proporcional' ? 'proporcional' : 'meio a meio'}</div>
            <span className="suave">Contas do casal</span>
            <strong className="medio" style={{ fontSize: '1.25rem' }}>{resumo.pessoas.map(p => `${porcento(p.parteDaCasa)} ${p.nome}`).join(' / ')}</strong>
            <div className="barra dividida" aria-hidden>
              <span style={{ width: `${resumo.pessoas[0].parteDaCasa * 100}%` }} />
              <span style={{ flex: 1 }} />
            </div>
            <small className="suave">{dados.lar.divisao === 'proporcional' ? 'Proporcional às rendas do mês' : 'Cada uma paga metade'}</small>
          </div>
        )}
      </section>

      <div className={`faixa ${faixa.tom}`} role="status">{faixa.icone}<span>{faixa.texto}</span></div>

      <div className="grade-mes">
        <section className="card">
          <div className="linha-titulo">
            <h2>Gastos do mês</h2>
          </div>
          <div className="filtros">
            <div className="segmentado">
              <button className={filtro === 'todos' ? 'ativo' : ''} onClick={() => mudar(() => setFiltro('todos'))}>Tudo</button>
              <button className={filtro === 'casal' ? 'ativo' : ''} onClick={() => mudar(() => setFiltro('casal'))}>Compartilhados</button>
              {dados.membros.map(m => <button key={m.user_id} className={filtro === m.user_id ? 'ativo' : ''} onClick={() => mudar(() => setFiltro(m.user_id))}>{m.nome}</button>)}
            </div>
            <span className="espaco" />
            <select aria-label="Categoria" value={categoria} onChange={e => mudar(() => setCategoria(e.target.value))}>
              <option value="">Categoria</option>
              {[...new Set(resumo.despesas.map(d => d.categoria))].sort().map(c => <option key={c}>{c}</option>)}
            </select>
            <select aria-label="Forma de pagamento" value={pagamento} onChange={e => mudar(() => setPagamento(e.target.value))}>
              <option value="">Forma de pagamento</option>
              <option value="pix">Pix, débito ou boleto</option>
              {dados.cartoes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
            <div className="busca">
              <Search size={16} />
              <input type="search" placeholder="Buscar despesa…" aria-label="Buscar despesa" value={busca} onChange={e => mudar(() => setBusca(e.target.value))} />
            </div>
          </div>

          {linhas.length === 0 ? (
            <div className="pilha" style={{ alignItems: 'center', padding: '32px 0' }}>
              <p className="suave">{resumo.despesas.length ? 'Nenhum gasto com esses filtros.' : 'Nenhum gasto neste mês.'}</p>
              <button className="primario" onClick={aoLancar}>Lançar gasto</button>
            </div>
          ) : (
            <>
              <div className="tabela-rolagem">
                <table>
                  <thead>
                    <tr>
                      <th>Descrição</th><th>Categoria</th><th>Pago com</th><th>Vencimento</th><th>Tipo</th>
                      <th className="num">{pessoaFiltro ? `Parte de ${pessoaFiltro.nome}` : 'Valor'}</th><th aria-label="Ações" />
                    </tr>
                  </thead>
                  <tbody>
                    {visiveis.map(({ d, valor }) => (
                      <tr key={d.id}>
                        <td>{d.descricao}<span className="sub">{d.de_quem === 'casal' ? 'Casal' : nomePessoa(d.pessoa_id)}</span></td>
                        <td><span className="cat" style={{ ['--cor' as string]: corCategoria(d.categoria) }}>{d.categoria}</span></td>
                        <td className="quebra">{nomeCartao(d.cartao_id)}</td>
                        <td>{dataDoMes(d)}</td>
                        <td><span className={`etiqueta ${d.tipo}`}>{situacao(d, mes)}</span></td>
                        <td className={`num ${valor > 0 ? 'valor-saida' : 'positivo'}`}>{valor > 0 ? '− ' : '+ '}{reais(Math.abs(valor))}</td>
                        <td>
                          <div className="acoes-linha">
                            <button className="icone" aria-label={`Editar ${d.descricao}`} onClick={() => aoEditar(d)}><Pencil size={15} /></button>
                            <button className="icone excluir" aria-label={`Excluir ${d.descricao}`} onClick={() => excluir(d)}><Trash2 size={15} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="rodape-tabela">
                <span className="suave">Exibindo {visiveis.length} de {linhas.length} gastos · total {reais(linhas.reduce((s, l) => s + l.valor, 0))}</span>
                {paginas > 1 && (
                  <div className="paginas">
                    <button className="icone" aria-label="Página anterior" disabled={pag === 1} onClick={() => setPagina(pag - 1)}><ChevronLeft size={16} /></button>
                    {Array.from({ length: paginas }, (_, i) => i + 1).map(n => (
                      <button key={n} className={n === pag ? 'ativo' : ''} aria-current={n === pag ? 'page' : undefined} onClick={() => setPagina(n)}>{n}</button>
                    ))}
                    <button className="icone" aria-label="Próxima página" disabled={pag === paginas} onClick={() => setPagina(pag + 1)}><ChevronRight size={16} /></button>
                  </div>
                )}
              </div>
            </>
          )}
        </section>

        <aside className="coluna">
          <section className="card">
            <h2>Despesas por categoria</h2>
            {cats.total > 0 ? (
              <div className="donut-area">
                <Donut fatias={cats.fatias} total={cats.total} />
                <div className="legenda-cat">
                  {cats.fatias.map(f => (
                    <div key={f.nome} style={{ ['--cor' as string]: f.cor }}>
                      <i /><span>{f.nome}</span><small>{porcento(f.valor / cats.total)} · {reais(f.valor)}</small>
                    </div>
                  ))}
                </div>
              </div>
            ) : <p className="suave">Sem gastos neste mês.</p>}
          </section>

          <section className="card">
            <h2>Próximos vencimentos</h2>
            {vencimentos.length === 0 ? <p className="suave">Nada vencendo nos próximos 30 dias.</p> : (
              <div className="vencimentos">
                {vencimentos.map(v => {
                  const n = diasAte(v.data)
                  return (
                    <div key={v.id} className="vencimento">
                      <span className="icone-redondo" style={{ ['--cor' as string]: v.tipo === 'fatura' ? 'var(--azul)' : corCategoria(v.categoria) }}>
                        {v.tipo === 'fatura' ? <CreditCard size={17} /> : <CalendarClock size={17} />}
                      </span>
                      <div><div>{v.titulo}</div><small className="suave">Vence em {v.data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')}</small></div>
                      <div className="valor">
                        <span className="negativo">{reais(v.valor)}</span>
                        <span className={`selo ${n <= 3 ? 'selo-atencao' : 'selo-neutro'}`}>{n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : `em ${n} dias`}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {tetos.length > 0 && (
            <section className="card">
              <h2>Tetos do mês</h2>
              {tetos.map(t => (
                <div key={t.id} className={`teto teto-${t.sit}`}>
                  <div className="linha-teto">
                    <span>{t.categoria} <small className="suave">· {nomePessoa(t.pessoa_id)}</small></span>
                    <span className={`selo ${t.sit === 'passou' ? 'selo-ruim' : t.sit === 'perto' ? 'selo-atencao' : 'selo-bom'}`}>{ROTULO_TETO[t.sit]}</span>
                  </div>
                  <div className="barra" aria-hidden><span style={{ width: `${Math.min(100, (t.gasto / t.valor) * 100)}%` }} /></div>
                  <small className="suave">{reais(t.gasto)} de {reais(t.valor)}{t.sit === 'passou' ? ` · ${reais(t.gasto - t.valor)} acima` : ` · restam ${reais(t.valor - t.gasto)}`}</small>
                </div>
              ))}
            </section>
          )}

          {faturas.length > 0 && (
            <section className="card">
              <h2>Faturas do mês</h2>
              {faturas.map(({ c, total }) => (
                <div key={c.id} className="fatura">
                  <span className="icone-redondo" style={{ ['--cor' as string]: 'var(--azul)' }}><CreditCard size={17} /></span>
                  <div>
                    <div>{c.nome}</div>
                    {c.limite != null && <div className="barra" style={{ marginTop: 6 }} aria-hidden><span style={{ width: `${Math.min(100, (total / c.limite) * 100)}%`, background: total > c.limite ? 'var(--negativo)' : undefined }} /></div>}
                  </div>
                  <div className="valor" style={{ textAlign: 'right' }}>
                    <strong>{reais(total)}</strong>
                    {c.limite != null && <div><small className="suave">de {reais(c.limite)}</small></div>}
                  </div>
                </div>
              ))}
            </section>
          )}

          <section className="card">
            <div className="linha-titulo" style={{ marginBottom: 6 }}>
              <h2 style={{ margin: 0 }}>Reserva do mês</h2>
              <PiggyBank size={18} className="suave" />
            </div>
            <div className="linha" style={{ justifyContent: 'space-between' }}>
              <span><strong>{reais(Math.min(guardavel, reserva))}</strong> <span className="suave">de {reais(reserva)}</span></span>
              <span className="suave">{reserva > 0 ? porcento(Math.min(1, guardavel / reserva)) : '—'}</span>
            </div>
            <div className="barra grossa" aria-hidden style={{ marginTop: 6 }}><span style={{ width: `${reserva > 0 ? Math.min(100, (guardavel / reserva) * 100) : 0}%`, background: 'var(--primaria)' }} /></div>
            <small className="suave" style={{ marginTop: 4 }}>
              {resumo.sobra < 0 ? 'Sem sobra para guardar neste mês.' : guardavel >= reserva ? `Dá para guardar a reserva e ainda sobram ${reais(guardavel - reserva)}.` : `Faltam ${reais(reserva - guardavel)} para a meta de reserva.`}
              {' '}A meta muda em Metas.
            </small>
          </section>
        </aside>
      </div>
    </div>
  )
}
