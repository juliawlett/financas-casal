import { useMemo, useState } from 'react'
import { Pencil, Search, Trash2, TriangleAlert } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { gastoNaCategoria, idx, parteDe, resumoDoMes, rotuloCurto, situacao, situacaoTeto, type MesIdx } from '../lib/mes'
import { porcento, reais } from '../lib/formato'
import { corCategoria, iniciais } from '../lib/cores'
import { diasAte, proximosVencimentos } from '../lib/alertas'
import type { Despesa } from '../lib/tipos'
import type { Dados } from '../pages/Casa'

const POR_PAGINA = 8
const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const COR_PESSOA = ['var(--primaria)', 'var(--c4)']

const diaMes = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${MESES[d.getMonth()]}`
const dataNoMes = (m: MesIdx, dia: number) => {
  const a = Math.floor(m / 12), mm = m % 12
  return new Date(a, mm, Math.min(dia, new Date(a, mm + 1, 0).getDate()))
}

function Donut({ fatias, total }: { fatias: { nome: string; valor: number; cor: string }[]; total: number }) {
  const r = 52, c = 2 * Math.PI * r
  let acum = 0
  return (
    <svg viewBox="0 0 130 130" className="donut" role="img" aria-label="Distribuição por categoria">
      <circle cx="65" cy="65" r={r} fill="none" stroke="var(--superficie-2)" strokeWidth="22" />
      {fatias.map(f => {
        const frac = total > 0 ? f.valor / total : 0
        const el = (
          <circle key={f.nome} cx="65" cy="65" r={r} fill="none" stroke={f.cor} strokeWidth="22"
            strokeDasharray={`${Math.max(0, frac * c - 1.5)} ${c}`} strokeDashoffset={-acum * c} transform="rotate(-90 65 65)">
            <title>{`${f.nome}: ${reais(f.valor)}`}</title>
          </circle>
        )
        acum += frac
        return el
      })}
    </svg>
  )
}

function MiniBarras({ valores, cor }: { valores: number[]; cor: string }) {
  const max = Math.max(1, ...valores)
  return (
    <div className="mini-barras" aria-hidden>
      {valores.map((v, i) => <span key={i} style={{ height: `${Math.max(8, (v / max) * 100)}%`, background: cor, opacity: i === valores.length - 1 ? 0.9 : 0.35 }} />)}
    </div>
  )
}

function Segmentos({ rotulo, valor, opcoes, setValor }: { rotulo: string; valor: string; opcoes: { id: string; rotulo: string }[]; setValor: (v: string) => void }) {
  return (
    <div className="filtro">
      <span className="suave">{rotulo}</span>
      <div className="segmentado pequeno" role="group" aria-label={rotulo}>
        {opcoes.map(o => <button key={o.id} className={valor === o.id ? 'ativo' : ''} aria-pressed={valor === o.id} onClick={() => setValor(o.id)}>{o.rotulo}</button>)}
      </div>
    </div>
  )
}

export default function Mes({ dados, userId, mes, busca, setBusca, recarregar, aoLancar, aoEditar }: {
  dados: Dados
  userId: string
  mes: MesIdx
  busca: string
  setBusca: (t: string) => void
  recarregar: () => void
  aoLancar: () => void
  aoEditar: (d: Despesa) => void
}) {
  const [morador, setMorador] = useState('todos') // todos | casal | user_id
  const [categoria, setCategoria] = useState('todas')
  const [pagamento, setPagamento] = useState('todas') // todas | cartao | pix
  const [quando, setQuando] = useState('todas') // todas | avencer | venceu
  const [pagina, setPagina] = useState(1)

  const inicioCtrl = idx(dados.lar.inicio_controle)
  const resumo = useMemo(() => resumoDoMes(dados.despesas, dados.receitas, dados.membros, dados.lar.divisao, mes), [dados, mes])
  const historico = useMemo(() => {
    const meses = Array.from({ length: 6 }, (_, i) => mes - 5 + i).filter(m => m >= inicioCtrl)
    return meses.map(m => resumoDoMes(dados.despesas, dados.receitas, dados.membros, dados.lar.divisao, m))
  }, [dados, mes, inicioCtrl])

  const nomeCartao = (id: string | null) => dados.cartoes.find(c => c.id === id)?.nome
  const nomePessoa = (id: string | null) => dados.membros.find(m => m.user_id === id)?.nome ?? 'Casa'
  const hoje = new Date()

  const pessoaFiltro = resumo.pessoas.find(p => p.user_id === morador)
  const parte = (d: Despesa) => (pessoaFiltro ? parteDe(d, pessoaFiltro.user_id, pessoaFiltro.parteDaCasa) : d.valor)
  const termo = busca.trim().toLowerCase()

  // Categorias do mês, das maiores para as menores
  const catsMes = useMemo(() => {
    const t = new Map<string, number>()
    for (const d of resumo.despesas) if (d.valor > 0) t.set(d.categoria, (t.get(d.categoria) ?? 0) + d.valor)
    return [...t.entries()].sort((a, b) => b[1] - a[1])
  }, [resumo])
  const catsBotoes = catsMes.slice(0, 4).map(([c]) => c)
  const catsResto = catsMes.slice(4).map(([c]) => c)

  const linhas = resumo.despesas
    .filter(d => morador !== 'casal' || d.de_quem === 'casal')
    .filter(d => categoria === 'todas' || d.categoria === categoria)
    .filter(d => pagamento === 'todas' || (pagamento === 'cartao' ? !!d.cartao_id : !d.cartao_id))
    .filter(d => {
      if (quando === 'todas') return true
      const n = diasAte(dataNoMes(mes, Number(d.inicio.slice(8, 10))), hoje)
      return quando === 'avencer' ? n >= 0 : n < 0
    })
    .filter(d => !termo || [d.descricao, d.categoria, nomeCartao(d.cartao_id) ?? 'pix', d.de_quem === 'casal' ? 'casal' : nomePessoa(d.pessoa_id)].join(' ').toLowerCase().includes(termo))
    .map(d => ({ d, valor: parte(d), data: dataNoMes(mes, Number(d.inicio.slice(8, 10))) }))
    .filter(l => l.valor !== 0)
    .sort((a, b) => a.data.getTime() - b.data.getTime() || b.valor - a.valor)

  const paginas = Math.max(1, Math.ceil(linhas.length / POR_PAGINA))
  const pag = Math.min(pagina, paginas)
  const visiveis = linhas.slice((pag - 1) * POR_PAGINA, pag * POR_PAGINA)
  const mudar = (f: () => void) => { f(); setPagina(1) }

  const cats = useMemo(() => {
    const top = catsMes.slice(0, 5).map(([nome, valor]) => ({ nome, valor, cor: corCategoria(nome) }))
    const resto = catsMes.slice(5).reduce((s, [, v]) => s + v, 0)
    if (resto > 0) top.push({ nome: 'Outros', valor: resto, cor: 'var(--c10)' })
    return { fatias: top, total: catsMes.reduce((s, [, v]) => s + v, 0) }
  }, [catsMes])

  const tetos = dados.tetos.map(t => { const gasto = gastoNaCategoria(resumo, t); return { ...t, gasto, sit: situacaoTeto(gasto, t.valor) } })
  const faturas = dados.cartoes
    .map(c => ({ c, total: resumo.despesas.filter(d => d.cartao_id === c.id).reduce((s, d) => s + d.valor, 0) }))
    .filter(f => f.total !== 0)
    .sort((a, b) => b.total - a.total)
  const vencimentos = proximosVencimentos(dados).slice(0, 5)

  const compromet = resumo.totalReceitas > 0 ? resumo.totalDespesas / resumo.totalReceitas : 0

  const excluir = async (d: Despesa) => {
    if (!confirm(`Excluir "${d.descricao}"? Isso apaga todos os meses deste gasto.`)) return
    const { error } = await supabase.from('despesas').delete().eq('id', d.id)
    if (error) { console.error('[excluir]', error); alert(error.message); return }
    recarregar()
  }

  const recorrencia = (d: Despesa) => (d.tipo === 'fixa' ? 'Mensal' : d.tipo === 'parcelada' ? `Parcelado ${situacao(d, mes).replace(' de ', '/')}` : 'Único')
  const paginasVisiveis = paginas <= 5 ? Array.from({ length: paginas }, (_, i) => i + 1) : [...new Set([1, pag - 1, pag, pag + 1, paginas].filter(n => n >= 1 && n <= paginas))]

  return (
    <div className="home">
      {/* ---------- Saldo ---------- */}
      <section className="card area-saldo">
        <h2>Saldo geral da casa</h2>
        <strong className={`saldo ${resumo.sobra < 0 ? 'negativo' : ''}`}>{reais(resumo.sobra)}</strong>
        <div className="linha totais">
          <span className="suave">Total receitas:</span><span className="pilula bom">{reais(resumo.totalReceitas)}</span>
          <span className="suave" style={{ marginLeft: 12 }}>Total despesas:</span><span className="pilula ruim">{reais(resumo.totalDespesas)}</span>
        </div>
        <div className="compromet">
          <span>Comprometimento: <strong>{resumo.totalReceitas > 0 ? porcento(compromet) : '—'}</strong></span>
          <div className="barra-gradiente" aria-hidden><span style={{ width: `${Math.max(0, 100 - Math.min(100, compromet * 100))}%` }} /></div>
        </div>
        {resumo.sobra < 0
          ? <small className="alerta-linha ruim"><TriangleAlert size={14} /> Alerta de déficit mensal: {reais(resumo.sobra)} (gastos acima da renda prevista)</small>
          : resumo.totalReceitas === 0
            ? <small className="alerta-linha atencao"><TriangleAlert size={14} /> Sem receitas neste mês: lance os salários em Receitas.</small>
            : <small className="alerta-linha bom">Sobra {porcento(1 - compromet)} da renda do mês.</small>}
      </section>

      {/* ---------- Divisão ---------- */}
      <section className="card area-divisao">
        <h2>Divisão de responsabilidades</h2>
        <div className="divisao-colunas">
          {resumo.pessoas.map((p, i) => (
            <div key={p.user_id} className="divisao-pessoa">
              <div className="linha" style={{ justifyContent: 'space-between' }}>
                <strong className="nome">{p.nome}{p.user_id === userId ? ' (você)' : ''}</strong>
                <strong style={{ color: COR_PESSOA[i % 2] }}>{porcento(p.parteDaCasa)}</strong>
              </div>
              <div className="divisao-corpo">
                <dl>
                  <div><dt>Renda:</dt><dd>{reais(p.renda)}</dd></div>
                  <div><dt>Gasto:</dt><dd className="negativo">{reais(p.gastos)}</dd></div>
                  <div><dt>Saldo:</dt><dd className={p.sobra < 0 ? 'negativo' : 'positivo'}>{reais(p.sobra)}</dd></div>
                </dl>
                <MiniBarras valores={historico.map(h => h.pessoas.find(x => x.user_id === p.user_id)?.gastos ?? 0)} cor={COR_PESSOA[i % 2]} />
              </div>
            </div>
          ))}
        </div>
        {resumo.pessoas.length === 2 && (
          <>
            <div className="barra dividida grossa-2" aria-hidden>
              <span style={{ width: `${resumo.pessoas[0].parteDaCasa * 100}%`, background: COR_PESSOA[0] }} />
              <span style={{ flex: 1, background: COR_PESSOA[1] }} />
            </div>
            <div className="linha" style={{ justifyContent: 'space-between' }}>
              {resumo.pessoas.map((p, i) => <span key={p.user_id} className="linha" style={{ gap: 6 }}><span className={`avatar ${i % 2 ? 'b' : ''}`}>{iniciais(p.nome)}</span>{p.nome}</span>)}
            </div>
          </>
        )}
        <small className="suave">{dados.lar.divisao === 'proporcional' ? 'Contas do casal divididas pela renda do mês. Barras: gastos dos últimos meses.' : 'Contas do casal divididas meio a meio.'}</small>
      </section>

      {/* ---------- Coluna lateral ---------- */}
      <aside className="area-lateral">
        <section className="card">
          <h2>Distribuição por categoria</h2>
          {cats.total > 0 ? (
            <div className="donut-area">
              <Donut fatias={cats.fatias} total={cats.total} />
              <div className="legenda-cat">
                {cats.fatias.map(f => (
                  <div key={f.nome} style={{ ['--cor' as string]: f.cor }}>
                    <i /><span>{f.nome} <small>{porcento(f.valor / cats.total)}</small></span><strong>{reais(f.valor)}</strong>
                  </div>
                ))}
              </div>
            </div>
          ) : <p className="suave">Sem gastos neste mês.</p>}
        </section>

        <section className="card">
          <h2>Próximos vencimentos</h2>
          {vencimentos.length === 0 ? <p className="suave">Nada nos próximos 30 dias.</p> : vencimentos.map(v => {
            const n = diasAte(v.data)
            return (
              <div key={v.id} className="linha-lista">
                <span><span className="trunc">{v.titulo}</span> <span className="suave">({diaMes(v.data)})</span> • <strong>{reais(v.valor)}</strong></span>
                <span className={`selo ${n === 0 ? 'selo-ruim' : n <= 5 ? 'selo-atencao' : 'selo-neutro'}`}>{n === 0 ? 'Vence hoje' : n === 1 ? 'Amanhã' : `Em ${n} dias`}</span>
              </div>
            )
          })}
        </section>

        {tetos.length > 0 && (
          <section className="card">
            <h2>Tetos de gastos</h2>
            {tetos.map(t => (
              <div key={t.id} className={`teto teto-${t.sit}`}>
                <div className="linha-teto">
                  <span>{t.categoria} • <strong>{reais(t.gasto)}</strong> <span className="suave">/ {reais(t.valor)}</span>{t.pessoa_id && <small className="suave"> · {nomePessoa(t.pessoa_id)}</small>}</span>
                  <small className={t.sit === 'passou' ? 'negativo' : t.sit === 'perto' ? 'atencao-txt' : 'positivo'}>
                    {porcento(t.gasto / t.valor)} - {t.sit === 'passou' ? 'Ultrapassado' : t.sit === 'perto' ? 'Atenção' : 'OK'}{t.sit === 'passou' && <TriangleAlert size={12} style={{ verticalAlign: -1, marginLeft: 3 }} />}
                  </small>
                </div>
                <div className="barra" aria-hidden><span style={{ width: `${Math.min(100, (t.gasto / t.valor) * 100)}%` }} /></div>
              </div>
            ))}
          </section>
        )}

        {faturas.length > 0 && (
          <section className="card">
            <h2>Faturas dos cartões</h2>
            {faturas.map(({ c, total }) => (
              <div key={c.id} className="linha-lista fatura-linha">
                <span><span>{c.nome}</span><small className="suave">{c.dia_vencimento ? `Vence ${diaMes(dataNoMes(mes, c.dia_vencimento))}` : rotuloCurto(mes)}</small></span>
                <span className="num"><strong className={c.limite != null && total > c.limite ? 'negativo' : ''}>{reais(total)}</strong>{c.limite != null && <small className="suave">Limite {reais(c.limite)}</small>}</span>
              </div>
            ))}
          </section>
        )}
      </aside>

      {/* ---------- Gestão de despesas ---------- */}
      <section className="card area-despesas">
        <h2 style={{ marginBottom: 2 }}>Gestão de despesas</h2>
        <p className="suave" style={{ marginBottom: 14 }}>Todos os gastos de {rotuloCurto(mes).replace('/', ' de 20')} — parcelas e fixos entram sozinhos.</p>

        <div className="filtros-grupo">
          <Segmentos rotulo="Moradora" valor={morador} setValor={v => mudar(() => setMorador(v))}
            opcoes={[{ id: 'todos', rotulo: 'Todas' }, { id: 'casal', rotulo: 'Casal' }, ...dados.membros.map(m => ({ id: m.user_id, rotulo: m.nome }))]} />
          <div className="filtro">
            <span className="suave">Categoria</span>
            <div className="segmentado pequeno" role="group" aria-label="Categoria">
              <button className={categoria === 'todas' ? 'ativo' : ''} onClick={() => mudar(() => setCategoria('todas'))}>Todas</button>
              {catsBotoes.map(c => <button key={c} className={categoria === c ? 'ativo' : ''} onClick={() => mudar(() => setCategoria(c))}>{c.split(' ')[0]}</button>)}
              {catsResto.length > 0 && (
                <select aria-label="Outras categorias" className={`seg-select ${catsResto.includes(categoria) ? 'ativo' : ''}`} value={catsResto.includes(categoria) ? categoria : ''} onChange={e => mudar(() => setCategoria(e.target.value || 'todas'))}>
                  <option value="">etc.</option>
                  {catsResto.map(c => <option key={c}>{c}</option>)}
                </select>
              )}
            </div>
          </div>
          <Segmentos rotulo="Forma de pagamento" valor={pagamento} setValor={v => mudar(() => setPagamento(v))}
            opcoes={[{ id: 'todas', rotulo: 'Todas' }, { id: 'cartao', rotulo: 'Cartão' }, { id: 'pix', rotulo: 'Pix/Boleto' }]} />
          <div className="filtro">
            <span className="suave">Vencimento</span>
            <select className="pequeno" value={quando} onChange={e => mudar(() => setQuando(e.target.value))} aria-label="Vencimento">
              <option value="todas">Todos</option><option value="avencer">A vencer</option><option value="venceu">Já venceu</option>
            </select>
          </div>
          <div className="filtro busca-filtro">
            <span className="suave">&nbsp;</span>
            <div className="busca">
              <Search size={15} />
              <input type="search" placeholder="Buscar despesa" aria-label="Buscar despesa" value={busca} onChange={e => mudar(() => setBusca(e.target.value))} />
            </div>
          </div>
        </div>

        {linhas.length === 0 ? (
          <div className="vazio pilha" style={{ alignItems: 'center' }}>
            <span>{resumo.despesas.length ? 'Nenhum gasto com esses filtros.' : 'Nenhum gasto neste mês.'}</span>
            <button className="primario" onClick={aoLancar}>Lançar gasto</button>
          </div>
        ) : (
          <>
            <div className="tabela-rolagem">
              <table className="compacta tabela-home">
                <thead>
                  <tr>
                    <th>Descrição</th><th>Categoria</th><th>Forma de pagamento</th><th>Vencimento</th><th>Recorrência</th><th>Moradora</th>
                    <th className="num">{pessoaFiltro ? `Parte de ${pessoaFiltro.nome}` : 'Valor'}</th><th className="num">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {visiveis.map(({ d, valor, data }) => {
                    const n = diasAte(data, hoje)
                    return (
                      <tr key={d.id}>
                        <td>{d.descricao}</td>
                        <td><span className="cat" style={{ ['--cor' as string]: corCategoria(d.categoria) }}>{d.categoria}</span></td>
                        <td>{d.cartao_id ? nomeCartao(d.cartao_id) : 'Pix/Boleto'}</td>
                        <td className={n === 0 ? 'atencao-txt' : n < 0 ? 'suave' : ''}>{diaMes(data)}{n === 0 && <> (Vence hoje <TriangleAlert size={12} style={{ verticalAlign: -1 }} />)</>}</td>
                        <td>{recorrencia(d)}</td>
                        <td>{d.de_quem === 'casal' ? 'Casal' : nomePessoa(d.pessoa_id)}</td>
                        <td className={`num ${valor < 0 ? 'positivo' : ''}`}>{reais(valor)}</td>
                        <td><div className="acoes-linha">
                          <button className="icone" aria-label={`Editar ${d.descricao}`} onClick={() => aoEditar(d)}><Pencil size={15} /></button>
                          <button className="icone excluir" aria-label={`Excluir ${d.descricao}`} onClick={() => excluir(d)}><Trash2 size={15} /></button>
                        </div></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="rodape-tabela">
              <span className="suave">Mostrando {(pag - 1) * POR_PAGINA + 1}-{(pag - 1) * POR_PAGINA + visiveis.length} de {linhas.length} despesas · total {reais(linhas.reduce((s, l) => s + l.valor, 0))}</span>
              {paginas > 1 && (
                <div className="paginas">
                  <button disabled={pag === 1} onClick={() => setPagina(pag - 1)}>Anterior</button>
                  {paginasVisiveis.map((nn, i) => (
                    <span key={nn} className="linha" style={{ gap: 4 }}>
                      {i > 0 && nn - paginasVisiveis[i - 1] > 1 && <span className="suave">…</span>}
                      <button className={nn === pag ? 'ativo' : ''} aria-current={nn === pag ? 'page' : undefined} onClick={() => setPagina(nn)}>{nn}</button>
                    </span>
                  ))}
                  <button disabled={pag === paginas} onClick={() => setPagina(pag + 1)}>Próximo</button>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
