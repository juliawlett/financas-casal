import { useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { lerValor, reais } from '../lib/formato'
import { idx, meta, mesAtual, primeiroDia, projecao, resumoDivida, rotuloCurto, rotuloMes, sobraDe, tituloMes, type MesIdx } from '../lib/mes'
import type { Despesa } from '../lib/tipos'
import type { Dados } from '../pages/Casa'

const valorTexto = (v: number) => String(v).replace('.', ',')
const mesDoInput = (s: string): MesIdx => { const [a, m] = s.split('-').map(Number); return a * 12 + m - 1 }
const inputDoMes = (m: MesIdx) => primeiroDia(m).slice(0, 7)

function Grafico({ sobras, metaMensal, meses }: { sobras: number[]; metaMensal: number; meses: MesIdx[] }) {
  const W = 760, H = 240, x0 = 70, y0 = 10, h = H - 40
  const hi = Math.max(1, metaMensal, ...sobras), lo = Math.min(0, ...sobras)
  const span = hi - lo || 1
  const pot = 10 ** Math.floor(Math.log10(span / 4))
  const passo = pot * ([1, 2, 2.5, 5, 10].find(k => k * pot * 4 >= span) ?? 10)
  const t0 = Math.floor(lo / passo)
  const ticks = Array.from({ length: Math.ceil(hi / passo) - t0 + 1 }, (_, i) => (i + t0) * passo)
  const y = (v: number) => y0 + h - (h * (v - ticks[0])) / (ticks.at(-1)! - ticks[0] || 1)
  const banda = (W - x0) / sobras.length, larg = Math.min(26, banda * 0.6)
  const curto = (v: number) => (v < 0 ? '-' : '') + 'R$ ' + Math.abs(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 })
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Sobra prevista por mês comparada com a meta" className="grafico">
      {ticks.map(t => (
        <g key={t}>
          <line x1={x0} x2={W} y1={y(t)} y2={y(t)} className={t === 0 ? 'eixo' : 'grade'} />
          <text x={x0 - 8} y={y(t) + 4} textAnchor="end">{curto(t)}</text>
        </g>
      ))}
      {sobras.map((s, i) => {
        const cx = x0 + i * banda + banda / 2
        return (
          <g key={i}>
            {s < metaMensal && <rect x={cx - larg / 2} y={y(metaMensal)} width={larg} height={Math.max(0, y(Math.max(s, 0)) - y(metaMensal))} rx={3} className="falta" />}
            <rect x={cx - larg / 2} y={y(Math.max(s, 0))} width={larg} height={Math.max(1, Math.abs(y(s) - y(0)))} rx={3} className={s < 0 ? 'barra-neg' : 'barra-pos'}>
              <title>{`${rotuloCurto(meses[i])}: ${reais(s)}`}</title>
            </rect>
            <text x={cx} y={H - 8} textAnchor="middle">{rotuloCurto(meses[i])}</text>
          </g>
        )
      })}
      {metaMensal > 0 && <line x1={x0} x2={W} y1={y(metaMensal)} y2={y(metaMensal)} className="linha-meta" />}
    </svg>
  )
}

export default function Planejamento({ dados, userId, recarregar }: { dados: Dados; userId: string; recarregar: () => void }) {
  const inicioCtrl = idx(dados.lar.inicio_controle)
  const [inicio, setInicio] = useState(Math.max(mesAtual(), inicioCtrl))
  const [quem, setQuem] = useState<string>('casa')
  const [reserva, setReserva] = useState(valorTexto(dados.lar.reserva_mensal))
  const [folga, setFolga] = useState(valorTexto(dados.lar.folga_mensal))

  // Simulador
  const [simDesc, setSimDesc] = useState('')
  const [simValor, setSimValor] = useState('')
  const [simParcelas, setSimParcelas] = useState('1')
  const [simQuem, setSimQuem] = useState<string>(userId)
  const [simMes, setSimMes] = useState(inputDoMes(Math.max(mesAtual() + 1, inicioCtrl)))
  const [simDividas, setSimDividas] = useState<string[]>([])

  const metaMensal = (lerValor(reserva) || 0) + (lerValor(folga) || 0)
  const proj = useMemo(
    () => projecao(dados.despesas, dados.receitas, dados.membros, dados.lar.divisao, inicio),
    [dados, inicio],
  )
  const sobras = proj.map(r => sobraDe(r, quem))
  const m = meta(sobras, metaMensal)
  const meses = proj.map(r => r.mes)

  const salvarMeta = async () => {
    const r = lerValor(reserva), f = lerValor(folga)
    if (!(r >= 0) || !(f >= 0)) return
    if (r === dados.lar.reserva_mensal && f === dados.lar.folga_mensal) return
    const { error } = await supabase.from('lares').update({ reserva_mensal: r, folga_mensal: f }).eq('id', dados.lar.id)
    if (error) { console.error('[meta]', error); alert(error.message); return }
    recarregar()
  }

  // ---------- Simulação ----------
  const dividasAbertas = dados.dividas
    .filter(d => d.status !== 'quitada' && d.status !== 'acordo_fechado')
    .map(d => ({ d, r: resumoDivida(d, dados.ofertas, dados.despesas) }))

  const sim = useMemo(() => {
    const extras: Despesa[] = []
    const v = lerValor(simValor), n = Math.max(1, Number(simParcelas) || 1)
    const base = { id: 'sim', cartao_id: null, parar_em: null, categoria: 'Outros', divida_id: null, inicio: primeiroDia(mesDoInput(simMes)) }
    if (v > 0) {
      extras.push({
        ...base, id: 'sim-valor', descricao: simDesc || 'Simulação', valor: v,
        de_quem: simQuem === 'casal' ? 'casal' : 'pessoal', pessoa_id: simQuem === 'casal' ? null : simQuem,
        tipo: n > 1 ? 'parcelada' : 'avista', parcelas: n > 1 ? n : null,
      })
    }
    for (const { d, r } of dividasAbertas) {
      if (!simDividas.includes(d.id) || r.faltaPagar <= 0) continue
      extras.push({
        ...base, id: `sim-${d.id}`, descricao: d.nome, valor: r.faltaPagar / n, de_quem: 'pessoal', pessoa_id: d.pessoa_id,
        tipo: n > 1 ? 'parcelada' : 'avista', parcelas: n > 1 ? n : null, categoria: 'Dívidas',
      })
    }
    if (!extras.length) return null
    const com = projecao([...dados.despesas, ...extras], dados.receitas, dados.membros, dados.lar.divisao, inicio)
    const sobrasCom = com.map(r => sobraDe(r, quem))
    return {
      total: extras.reduce((s, e) => s + e.valor * (e.parcelas ?? 1), 0),
      porMes: extras.reduce((s, e) => s + e.valor, 0),
      sobrasCom,
      vermelhoSem: sobras.filter(s => s < 0).length,
      vermelhoCom: sobrasCom.filter(s => s < 0).length,
      menorSem: Math.min(...sobras),
      menorCom: Math.min(...sobrasCom),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simValor, simParcelas, simQuem, simMes, simDesc, simDividas, dados, inicio, quem, sobras.join()])

  const nomeQuem = quem === 'casa' ? 'a casa' : dados.membros.find(p => p.user_id === quem)?.nome ?? ''
  const tom = (v: number) => (v < 0 ? 'negativo' : 'positivo')

  return (
    <div className="pilha-grande">
      <div className="linha-mes">
        <button aria-label="Começar um mês antes" disabled={inicio <= inicioCtrl} onClick={() => setInicio(inicio - 1)}>‹</button>
        <h1 className="mes">12 meses a partir de {rotuloMes(inicio)}</h1>
        <button aria-label="Começar um mês depois" onClick={() => setInicio(inicio + 1)}>›</button>
        <span className="espaco" />
        <div className="segmentado pequeno">
          <button className={quem === 'casa' ? 'ativo' : ''} onClick={() => setQuem('casa')}>Casa</button>
          {dados.membros.map(p => <button key={p.user_id} className={quem === p.user_id ? 'ativo' : ''} onClick={() => setQuem(p.user_id)}>{p.nome}</button>)}
        </div>
      </div>

      <section className="card destaque pilha">
        <h2 style={{ margin: 0 }}>
          {m.faltaParaMeta === 0
            ? `No previsto, ${nomeQuem} fecha todos os meses e guarda a reserva.`
            : `Faltam ${reais(m.faltaParaMeta)} em 12 meses para ${nomeQuem} fechar no azul e guardar a reserva.`}
        </h2>
        {m.faltaParaMeta > 0 && (
          <p className="suave">
            Cerca de {reais(m.extraPorMes)} de renda extra por mês.
            {m.menorAcumulado < 0 && ` O saldo acumulado chega a ${reais(m.menorAcumulado)} no pior momento`}
            {m.menorAcumulado < 0 && (m.voltaAoPositivo != null ? ` e volta ao positivo em ${rotuloCurto(meses[m.voltaAoPositivo])}.` : ' e não volta ao positivo em 12 meses.')}
          </p>
        )}
        <div className="grade-form" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
          <label>Reserva por mês<input inputMode="decimal" value={reserva} onChange={e => setReserva(e.target.value)} onBlur={salvarMeta} /></label>
          <label>Folga para imprevistos<input inputMode="decimal" value={folga} onChange={e => setFolga(e.target.value)} onBlur={salvarMeta} /></label>
          <div className="pilha" style={{ gap: 2, justifyContent: 'flex-end' }}><span className="suave">Meta do mês</span><strong className="medio">{reais(metaMensal)}</strong></div>
        </div>
      </section>

      <section className="cartoes-resumo">
        <div className="card"><span className="suave">Meses no vermelho</span><strong className={`medio ${m.mesesNoVermelho ? 'negativo' : 'positivo'}`}>{m.mesesNoVermelho}</strong></div>
        <div className="card"><span className="suave">Falta para fechar no zero</span><strong className="medio">{reais(m.faltaParaZero)}</strong></div>
        <div className="card"><span className="suave">Saldo acumulado em 12 meses</span><strong className={`medio ${tom(m.saldoFinal)}`}>{reais(m.saldoFinal)}</strong></div>
        <div className="card"><span className="suave">Menor saldo acumulado</span><strong className={`medio ${tom(m.menorAcumulado)}`}>{reais(m.menorAcumulado)}</strong></div>
      </section>

      <section className="card">
        <div className="linha-titulo">
          <h2 style={{ margin: 0 }}>Sobra prevista e meta</h2>
          <div className="legenda"><span><i className="leg-pos" />Sobra</span><span><i className="leg-falta" />Falta para a meta</span><span><i className="leg-meta" />Meta</span></div>
        </div>
        <Grafico sobras={sobras} metaMensal={metaMensal} meses={meses} />
      </section>

      <section>
        <h2>Mês a mês</h2>
        <div className="tabela-rolagem">
          <table>
            <thead><tr><th>Mês</th><th className="num">Receitas</th><th className="num">Despesas</th><th className="num">Sobra</th><th className="num">Falta para a meta</th><th className="num">Acumulado</th></tr></thead>
            <tbody>
              {proj.map((r, i) => {
                const p = quem === 'casa' ? null : r.pessoas.find(x => x.user_id === quem)
                return (
                  <tr key={r.mes}>
                    <td>{tituloMes(r.mes)}</td>
                    <td className="num">{reais(p ? p.renda : r.totalReceitas)}</td>
                    <td className="num">{reais(p ? p.gastos : r.totalDespesas)}</td>
                    <td className={`num ${tom(sobras[i])}`}>{reais(sobras[i])}</td>
                    <td className="num">{reais(Math.max(0, metaMensal - sobras[i]))}</td>
                    <td className={`num ${tom(m.acumulado[i])}`}>{reais(m.acumulado[i])}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card pilha">
        <div>
          <h2 style={{ margin: 0 }}>Simulador</h2>
          <p className="suave">Veja o impacto de uma compra nova ou de quitar dívidas antes de decidir. Nada é salvo.</p>
        </div>
        <div className="grade-form">
          <label className="largo">O que é<input value={simDesc} onChange={e => setSimDesc(e.target.value)} placeholder="2 cadeiras, notebook…" /></label>
          <label>Valor por parcela<input inputMode="decimal" value={simValor} onChange={e => setSimValor(e.target.value)} placeholder="0,00" /></label>
          <label>Parcelas<input type="number" min={1} max={48} value={simParcelas} onChange={e => setSimParcelas(e.target.value)} /></label>
          <label>De quem
            <select value={simQuem} onChange={e => setSimQuem(e.target.value)}>
              <option value="casal">Casal</option>
              {dados.membros.map(p => <option key={p.user_id} value={p.user_id}>{p.nome}</option>)}
            </select>
          </label>
          <label>Primeiro pagamento<input type="month" value={simMes} onChange={e => setSimMes(e.target.value)} /></label>
        </div>
        {dividasAbertas.length > 0 && (
          <fieldset className="pilha" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
            <legend className="suave" style={{ marginBottom: 6 }}>Quitar dívidas pela oferta atual (dividido nas mesmas parcelas):</legend>
            <div className="chips">
              {dividasAbertas.map(({ d, r }) => (
                <label key={d.id} className="chip escolha">
                  <input type="checkbox" checked={simDividas.includes(d.id)} onChange={e => setSimDividas(e.target.checked ? [...simDividas, d.id] : simDividas.filter(x => x !== d.id))} />
                  <span>{d.nome} · {reais(r.faltaPagar)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {sim && (
          <>
            <div className="cartoes-resumo">
              <div className="card"><span className="suave">Total simulado</span><strong className="medio">{reais(sim.total)}</strong><span className="suave">{reais(sim.porMes)} por mês</span></div>
              <div className="card"><span className="suave">Meses no vermelho</span><strong className="medio sem-quebra">{sim.vermelhoSem} → <span className={sim.vermelhoCom > sim.vermelhoSem ? 'negativo' : ''}>{sim.vermelhoCom}</span></strong></div>
              <div className="card"><span className="suave">Menor sobra (sem → com)</span><strong className="medio sem-quebra"><span className={tom(sim.menorSem)}>{reais(sim.menorSem)}</span></strong><strong className="sem-quebra">→ <span className={tom(sim.menorCom)}>{reais(sim.menorCom)}</span></strong></div>
            </div>
            <p className={sim.vermelhoCom > sim.vermelhoSem || sim.menorCom < 0 ? 'aviso' : 'sucesso'}>
              {sim.vermelhoCom > sim.vermelhoSem
                ? `Com isso, ${nomeQuem} fica no vermelho em ${sim.vermelhoCom - sim.vermelhoSem} mês(es) a mais.`
                : sim.menorCom >= 0 ? `Cabe: ${nomeQuem} continua no azul em todos os meses.` : 'Não aumenta os meses no vermelho, mas deixa os meses negativos ainda mais apertados.'}
            </p>
            <div className="tabela-rolagem">
              <table>
                <thead><tr><th>Mês</th><th className="num">Sobra sem</th><th className="num">Sobra com</th><th className="num">Diferença</th></tr></thead>
                <tbody>
                  {meses.map((mm, i) => (
                    <tr key={mm}>
                      <td>{rotuloCurto(mm)}</td>
                      <td className={`num ${tom(sobras[i])}`}>{reais(sobras[i])}</td>
                      <td className={`num ${tom(sim.sobrasCom[i])}`}>{reais(sim.sobrasCom[i])}</td>
                      <td className="num">{reais(sim.sobrasCom[i] - sobras[i])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
