import { useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { lerValor, porcento, reais } from '../lib/formato'
import { idx, mesAtual, primeiroDia, resumoDivida, resumoDoMes, rotuloCurto } from '../lib/mes'
import { STATUS_DIVIDA, type Divida, type StatusDivida } from '../lib/tipos'
import type { Dados } from '../pages/Casa'

const dataBR = (iso: string) => iso.split('-').reverse().join('/')

function NovaOferta({ divida, recarregar }: { divida: Divida; recarregar: () => void }) {
  const [valor, setValor] = useState('')
  const [valeAte, setValeAte] = useState('')
  const [erro, setErro] = useState('')
  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    const v = lerValor(valor)
    if (!(v > 0)) return setErro('Valor inválido.')
    const linha = { divida_id: divida.id, mes: primeiroDia(mesAtual()), valor: v, vale_ate: valeAte || null }
    console.log('[oferta] salvando', linha)
    const { error } = await supabase.from('ofertas_divida').upsert(linha, { onConflict: 'divida_id,mes' })
    if (error) { console.error('[oferta]', error); return setErro(error.message) }
    setValor(''); setValeAte(''); setErro('')
    recarregar()
  }
  return (
    <form className="linha" onSubmit={salvar}>
      <input aria-label={`Oferta de ${rotuloCurto(mesAtual())} para ${divida.nome}`} inputMode="decimal" placeholder={`Oferta de ${rotuloCurto(mesAtual())}`} value={valor} onChange={e => setValor(e.target.value)} style={{ width: 150 }} />
      <input aria-label="Oferta vale até" type="date" value={valeAte} onChange={e => setValeAte(e.target.value)} title="Vale até (opcional)" />
      <button>Registrar</button>
      {erro && <span className="erro">{erro}</span>}
    </form>
  )
}

export default function Dividas({ dados, recarregar }: { dados: Dados; recarregar: () => void }) {
  const [nome, setNome] = useState('')
  const [pessoa, setPessoa] = useState(dados.membros[0]?.user_id ?? '')
  const [valorCheio, setValorCheio] = useState('')
  const [oferta, setOferta] = useState('')
  const [erro, setErro] = useState('')
  const [mostrarQuitadas, setMostrarQuitadas] = useState(false)

  const agora = mesAtual()
  const resumoMes = useMemo(
    () => resumoDoMes(dados.despesas, dados.receitas, dados.membros, dados.lar.divisao, agora),
    [dados, agora],
  )
  const nomePessoa = (id: string) => dados.membros.find(m => m.user_id === id)?.nome ?? '—'

  const lista = dados.dividas.map(d => ({ d, r: resumoDivida(d, dados.ofertas, dados.despesas) }))
  const abertas = lista.filter(x => x.d.status !== 'quitada')
  const totalCheio = abertas.reduce((s, x) => s + x.d.valor_cheio, 0)
  const totalBase = abertas.reduce((s, x) => s + x.r.base, 0)
  const totalFalta = abertas.reduce((s, x) => s + x.r.faltaPagar, 0)

  const criar = async (e: FormEvent) => {
    e.preventDefault()
    const vc = lerValor(valorCheio)
    if (!(vc > 0)) return setErro('Informe o valor cheio.')
    const of = oferta ? lerValor(oferta) : null
    if (of != null && !(of > 0)) return setErro('Oferta inválida.')
    const { data, error } = await supabase.from('dividas').insert({ nome: nome.trim(), pessoa_id: pessoa, valor_cheio: vc }).select('id').single()
    if (error) { console.error('[divida]', error); return setErro(error.message) }
    if (of != null) {
      const r = await supabase.from('ofertas_divida').insert({ divida_id: data.id, mes: primeiroDia(agora), valor: of })
      if (r.error) console.error('[oferta]', r.error)
    }
    setNome(''); setValorCheio(''); setOferta(''); setErro('')
    recarregar()
  }

  const mudarStatus = async (id: string, status: StatusDivida) => {
    const { error } = await supabase.from('dividas').update({ status }).eq('id', id)
    if (error) { console.error('[divida]', error); alert(error.message); return }
    recarregar()
  }
  const excluir = async (d: Divida) => {
    if (!confirm(`Excluir a dívida "${d.nome}" e o histórico de ofertas?`)) return
    const { error } = await supabase.from('dividas').delete().eq('id', d.id)
    if (error) { console.error('[divida]', error); alert(error.message); return }
    recarregar()
  }

  const daParaPagar = (d: Divida, valor: number | null, valeAte: string | null) => {
    if (d.status === 'acordo_fechado') return { texto: dados.despesas.some(x => x.divida_id === d.id) ? 'Em pagamento' : 'Lance o acordo em gastos', tom: 'neutro' }
    if (valor == null) return { texto: 'Sem oferta', tom: 'neutro' }
    if (valeAte && valeAte < new Date().toISOString().slice(0, 10)) return { texto: 'Oferta vencida', tom: 'alerta' }
    const sobra = resumoMes.pessoas.find(p => p.user_id === d.pessoa_id)?.sobra ?? 0
    return sobra >= valor ? { texto: 'Cabe na sobra deste mês', tom: 'bom' } : { texto: 'Não cabe agora', tom: 'ruim' }
  }

  const visiveis = lista.filter(x => mostrarQuitadas || x.d.status !== 'quitada')

  return (
    <div className="pilha-grande">
      <section className="cartoes-resumo">
        <div className="card"><span className="suave">Valor cheio em aberto</span><strong className="medio">{reais(totalCheio)}</strong></div>
        <div className="card destaque"><span className="suave">Pelas ofertas atuais</span><strong className="medio">{reais(totalBase)}</strong><span className="suave">economia de {reais(totalCheio - totalBase)}</span></div>
        <div className="card"><span className="suave">Falta pagar</span><strong className="medio">{reais(totalFalta)}</strong></div>
      </section>

      <form className="card grade-form" onSubmit={criar}>
        <h2 className="largo">Nova dívida</h2>
        <label className="largo">Credor<input required value={nome} onChange={e => setNome(e.target.value)} placeholder="Renner, Claro…" /></label>
        <label>De quem
          <select value={pessoa} onChange={e => setPessoa(e.target.value)}>
            {dados.membros.map(m => <option key={m.user_id} value={m.user_id}>{m.nome}</option>)}
          </select>
        </label>
        <label>Valor cheio<input required inputMode="decimal" value={valorCheio} onChange={e => setValorCheio(e.target.value)} placeholder="0,00" /></label>
        <label>Oferta deste mês (opcional)<input inputMode="decimal" value={oferta} onChange={e => setOferta(e.target.value)} placeholder="0,00" /></label>
        {erro && <p className="erro largo">{erro}</p>}
        <div className="largo acoes"><button className="primario">Salvar dívida</button></div>
      </form>

      <section className="pilha">
        <div className="linha-titulo">
          <h2>Dívidas</h2>
          <label className="linha" style={{ flexDirection: 'row' }}><input type="checkbox" checked={mostrarQuitadas} onChange={e => setMostrarQuitadas(e.target.checked)} /> Mostrar quitadas</label>
        </div>
        {visiveis.length === 0 && <p className="suave">Nenhuma dívida aqui.</p>}
        {visiveis.map(({ d, r }) => {
          const sit = daParaPagar(d, r.ofertaAtual?.valor ?? null, r.ofertaAtual?.vale_ate ?? null)
          const variacao = r.ofertaAtual && r.ofertaAnterior ? r.ofertaAtual.valor - r.ofertaAnterior.valor : null
          const historico = dados.ofertas.filter(o => o.divida_id === d.id).sort((a, b) => a.mes.localeCompare(b.mes))
          const desatualizada = d.status !== 'quitada' && d.status !== 'acordo_fechado' && (!r.ofertaAtual || idx(r.ofertaAtual.mes) < agora)
          return (
            <article key={d.id} className={`card pilha divida ${d.status === 'quitada' ? 'inativo' : ''}`}>
              <div className="linha-titulo" style={{ marginBottom: 0 }}>
                <div>
                  <h3>{d.nome}</h3>
                  <span className="suave">{nomePessoa(d.pessoa_id)} · valor cheio {reais(d.valor_cheio)}</span>
                </div>
                <div className="linha">
                  <span className={`selo selo-${sit.tom}`}>{sit.texto}</span>
                  <select aria-label={`Status de ${d.nome}`} value={d.status} onChange={e => mudarStatus(d.id, e.target.value as StatusDivida)}>
                    {Object.entries(STATUS_DIVIDA).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                  </select>
                  <button className="icone" aria-label={`Excluir ${d.nome}`} onClick={() => excluir(d)}>×</button>
                </div>
              </div>

              <div className="numeros">
                <div><span className="suave">Oferta atual</span><strong>{r.ofertaAtual ? reais(r.ofertaAtual.valor) : '—'}</strong>{r.ofertaAtual && <small className="suave">{rotuloCurto(idx(r.ofertaAtual.mes))}{r.ofertaAtual.vale_ate ? ` · vale até ${dataBR(r.ofertaAtual.vale_ate)}` : ''}</small>}</div>
                <div><span className="suave">Desconto</span><strong>{r.desconto != null ? porcento(r.desconto) : '—'}</strong></div>
                <div><span className="suave">Desde a anterior</span><strong className={variacao == null ? '' : variacao < 0 ? 'positivo' : variacao > 0 ? 'negativo' : ''}>{variacao == null ? '—' : variacao === 0 ? 'Igual' : `${variacao < 0 ? '↓' : '↑'} ${reais(Math.abs(variacao))}`}</strong></div>
                <div><span className="suave">Menor oferta</span><strong>{r.menorOferta != null ? reais(r.menorOferta) : '—'}</strong></div>
                <div><span className="suave">Já pago</span><strong>{reais(r.jaPago)}</strong></div>
                <div><span className="suave">Falta</span><strong>{reais(r.faltaPagar)}</strong></div>
              </div>

              <div className="barra grossa" aria-label={`Andamento ${porcento(r.andamento)}`}><span style={{ width: `${r.andamento * 100}%` }} /></div>

              {historico.length > 0 && (
                <div className="historico" aria-label="Histórico de ofertas">
                  {historico.map(o => <span key={o.id} className={o.valor === r.menorOferta ? 'menor' : ''}>{rotuloCurto(idx(o.mes))}: {reais(o.valor)}</span>)}
                </div>
              )}

              {d.status !== 'quitada' && d.status !== 'acordo_fechado' && (
                <div className="pilha" style={{ gap: 6 }}>
                  {desatualizada && <small className="suave">Confira a oferta deste mês no Serasa e registre aqui.</small>}
                  <NovaOferta divida={d} recarregar={recarregar} />
                </div>
              )}
              {d.status === 'acordo_fechado' && !dados.despesas.some(x => x.divida_id === d.id) && (
                <small className="suave">Lance as parcelas do acordo na aba Mês, categoria Dívidas, e escolha "{d.nome}" em "Paga qual dívida?".</small>
              )}
            </article>
          )
        })}
      </section>
    </div>
  )
}
