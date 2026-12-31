import { useMemo, useState, type FormEvent } from 'react'
import { Pencil, Plus, Tag, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { lerValor, porcento, reais } from '../lib/formato'
import { idx, mesAtual, primeiroDia, resumoDivida, resumoDoMes, rotuloCurto } from '../lib/mes'
import { STATUS_DIVIDA, type Divida, type StatusDivida } from '../lib/tipos'
import type { Dados } from '../pages/Casa'
import Modal from './Modal'

const dataBR = (iso: string) => iso.split('-').reverse().join('/')
const valorTexto = (v: number) => v.toFixed(2).replace('.', ',')
const mesDoInput = (s: string) => `${s}-01`

function FormDivida({ dados, editando, mesRef, aoSalvar, aoCancelar }: { dados: Dados; editando: Divida | null; mesRef: number; aoSalvar: () => void; aoCancelar: () => void }) {
  const e0 = editando
  const [nome, setNome] = useState(e0?.nome ?? '')
  const [pessoa, setPessoa] = useState(e0?.pessoa_id ?? dados.membros[0]?.user_id ?? '')
  const [valorCheio, setValorCheio] = useState(e0 ? valorTexto(e0.valor_cheio) : '')
  const [oferta, setOferta] = useState('')
  const [noSerasa, setNoSerasa] = useState(e0?.no_serasa ?? true)
  const [obs, setObs] = useState(e0?.observacao ?? '')
  const [erro, setErro] = useState('')

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    const vc = lerValor(valorCheio)
    if (!(vc > 0)) return setErro('Informe o valor cheio.')
    const of = oferta.trim() ? lerValor(oferta) : null
    if (of != null && !(of > 0)) return setErro('Oferta inválida.')
    const linha = { nome: nome.trim(), pessoa_id: pessoa, valor_cheio: vc, no_serasa: noSerasa, observacao: obs.trim() || null }
    console.log(e0 ? '[divida] atualizando' : '[divida] salvando', linha)
    const res = e0
      ? await supabase.from('dividas').update(linha).eq('id', e0.id).select('id').single()
      : await supabase.from('dividas').insert(linha).select('id').single()
    if (res.error) { console.error('[divida]', res.error); return setErro(res.error.message) }
    if (of != null) {
      const r = await supabase.from('ofertas_divida').upsert({ divida_id: res.data.id, mes: primeiroDia(mesRef), valor: of }, { onConflict: 'divida_id,mes' })
      if (r.error) console.error('[oferta]', r.error)
    }
    aoSalvar()
  }

  return (
    <form className="card" onSubmit={salvar}>
      <h2>{e0 ? 'Editar dívida' : 'Nova dívida'}</h2>
      <div className="form-compacto">
        <label className="largo">Credor<input required autoFocus value={nome} onChange={e => setNome(e.target.value)} placeholder="Renner, Claro…" /></label>
        <label>De quem
          <select value={pessoa} onChange={e => setPessoa(e.target.value)}>
            {dados.membros.map(m => <option key={m.user_id} value={m.user_id}>{m.nome}</option>)}
          </select>
        </label>
        <label>Valor cheio<input required inputMode="decimal" value={valorCheio} onChange={e => setValorCheio(e.target.value)} placeholder="0,00" /></label>
        {!e0 && <label>Oferta de {rotuloCurto(mesRef)}<input inputMode="decimal" value={oferta} onChange={e => setOferta(e.target.value)} placeholder="opcional" /></label>}
        <label className="check" style={{ alignSelf: 'end', paddingBottom: 8 }}><input type="checkbox" checked={noSerasa} onChange={e => setNoSerasa(e.target.checked)} /> Está no Serasa</label>
        <label className="largo">Observação<input value={obs} onChange={e => setObs(e.target.value)} placeholder="opcional" /></label>
        {erro && <p className="erro largo">{erro}</p>}
        <div className="largo acoes"><button type="button" onClick={aoCancelar}>Cancelar</button><button className="primario">Salvar</button></div>
      </div>
    </form>
  )
}

function Ofertas({ dados, divida, mesRef, recarregar }: { dados: Dados; divida: Divida; mesRef: number; recarregar: () => void }) {
  const [mes, setMes] = useState(primeiroDia(mesRef).slice(0, 7))
  const [valor, setValor] = useState('')
  const [valeAte, setValeAte] = useState('')
  const [erro, setErro] = useState('')
  const historico = dados.ofertas.filter(o => o.divida_id === divida.id).sort((a, b) => b.mes.localeCompare(a.mes))
  const menor = historico.length ? Math.min(...historico.map(o => o.valor)) : null

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    const v = lerValor(valor)
    if (!(v > 0)) return setErro('Valor inválido.')
    const linha = { divida_id: divida.id, mes: mesDoInput(mes), valor: v, vale_ate: valeAte || null }
    console.log('[oferta] salvando', linha)
    const { error } = await supabase.from('ofertas_divida').upsert(linha, { onConflict: 'divida_id,mes' })
    if (error) { console.error('[oferta]', error); return setErro(error.message) }
    setValor(''); setValeAte(''); setErro('')
    recarregar()
  }
  const excluir = async (id: string) => {
    const { error } = await supabase.from('ofertas_divida').delete().eq('id', id)
    if (error) { console.error('[oferta]', error); return setErro(error.message) }
    recarregar()
  }

  return (
    <div className="card pilha">
      <div>
        <h2 style={{ margin: '0 32px 2px 0' }}>Ofertas · {divida.nome}</h2>
        <span className="suave">Valor cheio {reais(divida.valor_cheio)}. Se já houver oferta no mês, ela é substituída.</span>
      </div>
      <form className="form-compacto tres" onSubmit={salvar}>
        <label>Mês<input type="month" required value={mes} onChange={e => setMes(e.target.value)} /></label>
        <label>Valor da oferta<input required autoFocus inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)} placeholder="0,00" /></label>
        <label>Vale até<input type="date" value={valeAte} onChange={e => setValeAte(e.target.value)} /></label>
        {erro && <p className="erro largo">{erro}</p>}
        <div className="largo acoes"><button className="primario">Registrar oferta</button></div>
      </form>
      <div className="historico-ofertas">
        {historico.length === 0 && <p className="suave">Nenhuma oferta registrada.</p>}
        {historico.map((o, i) => {
          const anterior = historico[i + 1]
          const dif = anterior ? o.valor - anterior.valor : null
          return (
            <div key={o.id}>
              <span>{rotuloCurto(idx(o.mes))}{o.vale_ate ? <small className="suave"> · vale até {dataBR(o.vale_ate)}</small> : null}</span>
              <span className="num">
                <strong className={o.valor === menor ? 'positivo' : ''}>{reais(o.valor)}</strong>
                {dif != null && dif !== 0 && <small className={dif < 0 ? 'positivo' : 'negativo'}> {dif < 0 ? '↓' : '↑'} {reais(Math.abs(dif))}</small>}
                <small className="suave"> · {porcento(1 - o.valor / divida.valor_cheio)} off</small>
              </span>
              <button className="icone excluir" aria-label={`Excluir oferta de ${rotuloCurto(idx(o.mes))}`} onClick={() => excluir(o.id)}><Trash2 size={14} /></button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function Dividas({ dados, recarregar }: { dados: Dados; recarregar: () => void }) {
  const [form, setForm] = useState<{ editando: Divida | null } | null>(null)
  const [ofertas, setOfertas] = useState<Divida | null>(null)
  const [mostrarQuitadas, setMostrarQuitadas] = useState(false)

  const agora = Math.max(mesAtual(), idx(dados.lar.inicio_controle))
  const resumoMes = useMemo(() => resumoDoMes(dados.despesas, dados.receitas, dados.membros, dados.lar.divisao, agora), [dados, agora])
  const nomePessoa = (id: string) => dados.membros.find(m => m.user_id === id)?.nome ?? '—'

  const lista = dados.dividas.map(d => ({ d, r: resumoDivida(d, dados.ofertas, dados.despesas) }))
  const abertas = lista.filter(x => x.d.status !== 'quitada')
  const totalCheio = abertas.reduce((s, x) => s + x.d.valor_cheio, 0)
  const totalBase = abertas.reduce((s, x) => s + x.r.base, 0)
  const totalFalta = abertas.reduce((s, x) => s + x.r.faltaPagar, 0)
  const visiveis = lista.filter(x => mostrarQuitadas || x.d.status !== 'quitada')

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

  const situacaoDivida = (d: Divida, valor: number | null, valeAte: string | null) => {
    if (d.status === 'quitada') return { texto: 'Quitada', tom: 'bom' }
    if (d.status === 'acordo_fechado') return dados.despesas.some(x => x.divida_id === d.id) ? { texto: 'Em pagamento', tom: 'neutro' } : { texto: 'Lance o acordo', tom: 'atencao' }
    if (valor == null) return { texto: 'Sem oferta', tom: 'neutro' }
    if (valeAte && valeAte < new Date().toISOString().slice(0, 10)) return { texto: 'Oferta vencida', tom: 'atencao' }
    const sobra = resumoMes.pessoas.find(p => p.user_id === d.pessoa_id)?.sobra ?? 0
    return sobra >= valor ? { texto: 'Cabe na sobra', tom: 'bom' } : { texto: 'Não cabe agora', tom: 'ruim' }
  }

  return (
    <div className="pilha-grande">
      <div className="cabecalho-pagina">
        <div><h1>Dívidas</h1><p className="suave">Registre a oferta do Serasa todo mês para comparar e decidir a hora de negociar.</p></div>
        <button className="primario" onClick={() => setForm({ editando: null })}><Plus size={17} /> Nova dívida</button>
      </div>

      <div className="resumos-compactos">
        <div className="resumo-mini"><span className="suave">Valor cheio em aberto</span><strong>{reais(totalCheio)}</strong></div>
        <div className="resumo-mini"><span className="suave">Pelas ofertas atuais</span><strong>{reais(totalBase)}</strong><small className="positivo">economia de {reais(totalCheio - totalBase)}</small></div>
        <div className="resumo-mini"><span className="suave">Falta pagar</span><strong>{reais(totalFalta)}</strong></div>
      </div>

      <div className="pilha" style={{ gap: 8 }}>
        <label className="linha" style={{ flexDirection: 'row', alignSelf: 'flex-end', fontSize: '.85rem' }}><input type="checkbox" checked={mostrarQuitadas} onChange={e => setMostrarQuitadas(e.target.checked)} /> Mostrar quitadas</label>
        <div className="tabela-rolagem">
          <table className="compacta">
            <thead><tr><th>Credor</th><th className="num">Valor cheio</th><th className="num">Oferta atual</th><th className="num">Desconto</th><th>Pago</th><th>Status</th><th>Situação</th><th aria-label="Ações" /></tr></thead>
            <tbody>
              {visiveis.length === 0 && <tr><td colSpan={8} className="vazio">Nenhuma dívida aqui.</td></tr>}
              {visiveis.map(({ d, r }) => {
                const sit = situacaoDivida(d, r.ofertaAtual?.valor ?? null, r.ofertaAtual?.vale_ate ?? null)
                const dif = r.ofertaAtual && r.ofertaAnterior ? r.ofertaAtual.valor - r.ofertaAnterior.valor : null
                const desatualizada = d.status !== 'quitada' && d.status !== 'acordo_fechado' && (!r.ofertaAtual || idx(r.ofertaAtual.mes) < agora)
                return (
                  <tr key={d.id} className={d.status === 'quitada' ? 'inativo' : ''}>
                    <td>{d.nome}<span className="sub">{nomePessoa(d.pessoa_id)}{d.observacao ? ` · ${d.observacao}` : ''}</span></td>
                    <td className="num">{reais(d.valor_cheio)}</td>
                    <td className="num">
                      {r.ofertaAtual ? reais(r.ofertaAtual.valor) : '—'}
                      {r.ofertaAtual && <span className="sub">{rotuloCurto(idx(r.ofertaAtual.mes))}{dif ? <span className={dif < 0 ? 'positivo' : 'negativo'}> {dif < 0 ? '↓' : '↑'}{reais(Math.abs(dif))}</span> : ''}</span>}
                    </td>
                    <td className="num">{r.desconto != null ? porcento(r.desconto) : '—'}</td>
                    <td><span className="mini-barra"><span style={{ width: `${r.andamento * 100}%` }} /></span> <small className="suave">{porcento(r.andamento)}</small></td>
                    <td>
                      <select className="pequeno" aria-label={`Status de ${d.nome}`} value={d.status} onChange={e => mudarStatus(d.id, e.target.value as StatusDivida)}>
                        {Object.entries(STATUS_DIVIDA).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                      </select>
                    </td>
                    <td><span className={`selo selo-${sit.tom}`}>{sit.texto}</span></td>
                    <td><div className="acoes-linha">
                      <button className={`icone ${desatualizada ? 'chamar' : ''}`} aria-label={`Ofertas de ${d.nome}`} title={desatualizada ? `Registrar oferta de ${rotuloCurto(agora)}` : 'Ofertas'} onClick={() => setOfertas(d)}><Tag size={15} /></button>
                      <button className="icone" aria-label={`Editar ${d.nome}`} onClick={() => setForm({ editando: d })}><Pencil size={15} /></button>
                      <button className="icone excluir" aria-label={`Excluir ${d.nome}`} onClick={() => excluir(d)}><Trash2 size={15} /></button>
                    </div></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <small className="suave">Etiqueta destacada: falta registrar a oferta de {rotuloCurto(agora)}. Acordo fechado: lance as parcelas em gastos, categoria Dívidas, e escolha a dívida em "Paga qual dívida?".</small>
      </div>

      {form && (
        <Modal titulo={form.editando ? 'Editar dívida' : 'Nova dívida'} tamanho="pequeno" aoFechar={() => setForm(null)}>
          <FormDivida dados={dados} editando={form.editando} mesRef={agora} aoCancelar={() => setForm(null)} aoSalvar={() => { setForm(null); recarregar() }} />
        </Modal>
      )}
      {ofertas && (
        <Modal titulo={`Ofertas de ${ofertas.nome}`} tamanho="pequeno" aoFechar={() => setOfertas(null)}>
          <Ofertas dados={dados} divida={dados.dividas.find(x => x.id === ofertas.id) ?? ofertas} mesRef={agora} recarregar={recarregar} />
        </Modal>
      )}
    </div>
  )
}
