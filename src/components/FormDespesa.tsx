import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { hojeISO, lerValor, reais } from '../lib/formato'
import { CATEGORIAS, TIPOS_DESPESA, type Despesa, type TipoDespesa } from '../lib/tipos'
import type { Dados } from '../pages/Casa'

const valorTexto = (v: number) => v.toFixed(2).replace('.', ',')

export default function FormDespesa({ dados, userId, editando, aoSalvar, aoCancelar }: {
  dados: Dados
  userId: string
  editando?: Despesa | null
  aoSalvar: () => void
  aoCancelar?: () => void
}) {
  const e0 = editando ?? null
  const [descricao, setDescricao] = useState(e0?.descricao ?? '')
  const [valor, setValor] = useState(e0 ? valorTexto(e0.valor) : '')
  const [deQuem, setDeQuem] = useState<string>(e0 ? (e0.de_quem === 'casal' ? 'casal' : e0.pessoa_id ?? 'casal') : 'casal')
  const [cartaoId, setCartaoId] = useState<string>(e0?.cartao_id ?? '')
  const [tipo, setTipo] = useState<TipoDespesa>(e0?.tipo ?? 'avista')
  const [inicio, setInicio] = useState(e0?.inicio ?? hojeISO())
  const [parcelas, setParcelas] = useState(String(e0?.parcelas ?? 2))
  const [pararEm, setPararEm] = useState(e0?.parar_em ?? '')
  const [categoria, setCategoria] = useState<string>(e0?.categoria ?? 'Outros')
  const [dividaId, setDividaId] = useState<string>(e0?.divida_id ?? '')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const v = lerValor(valor)
  const n = Number(parcelas)

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    if (!Number.isFinite(v) || v === 0) return setErro('Informe um valor válido.')
    if (tipo === 'parcelada' && !(n >= 1 && n <= 120)) return setErro('Parcelas entre 1 e 120.')
    setEnviando(true)
    setErro('')
    const linha = {
      descricao: descricao.trim(),
      valor: v,
      de_quem: deQuem === 'casal' ? 'casal' : 'pessoal',
      pessoa_id: deQuem === 'casal' ? null : deQuem,
      cartao_id: cartaoId || null,
      tipo,
      inicio,
      parcelas: tipo === 'parcelada' ? n : null,
      parar_em: tipo === 'fixa' && pararEm ? pararEm : null,
      categoria,
      divida_id: categoria === 'Dívidas' && dividaId ? dividaId : null,
    }
    console.log(e0 ? '[despesa] atualizando' : '[despesa] salvando', linha)
    const { error } = e0
      ? await supabase.from('despesas').update(linha).eq('id', e0.id)
      : await supabase.from('despesas').insert(linha)
    setEnviando(false)
    if (error) {
      console.error('[despesa]', error)
      return setErro(error.message)
    }
    if (!e0) { setDescricao(''); setValor('') }
    aoSalvar()
  }

  return (
    <form className="card form-compacto tres" onSubmit={salvar}>
      <h2 className="largo" style={{ margin: '0 32px 2px 0' }}>{e0 ? 'Editar gasto' : 'Lançar gasto'}</h2>
      {e0 && e0.tipo !== 'avista' && <p className="aviso largo">A mudança vale para todos os meses deste gasto, inclusive os que já passaram.</p>}
      <label className="largo">Descrição<input required value={descricao} onChange={ev => setDescricao(ev.target.value)} placeholder="Mercado, Uber, cadeiras…" /></label>
      <label>Valor {tipo === 'parcelada' ? 'da parcela' : ''}<input required inputMode="decimal" value={valor} onChange={ev => setValor(ev.target.value)} placeholder="0,00" /></label>
      <label>Tipo
        <select value={tipo} onChange={ev => setTipo(ev.target.value as TipoDespesa)}>
          {Object.entries(TIPOS_DESPESA).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
        </select>
      </label>
      <label>De quem
        <select value={deQuem} onChange={ev => setDeQuem(ev.target.value)}>
          <option value="casal">Casal (dividido)</option>
          {dados.membros.map(m => <option key={m.user_id} value={m.user_id}>{m.nome}{m.user_id === userId ? ' (você)' : ''}</option>)}
        </select>
      </label>
      <label>Pago com
        <select value={cartaoId} onChange={ev => setCartaoId(ev.target.value)}>
          <option value="">Pix, débito ou boleto</option>
          {dados.cartoes.filter(c => c.ativo || c.id === cartaoId).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </label>
      <label>{cartaoId ? '1ª fatura' : 'Vencimento'}<input type="date" required value={inicio} onChange={ev => setInicio(ev.target.value)} /></label>
      {tipo === 'parcelada' && <label>Parcelas<input type="number" min={1} max={120} required value={parcelas} onChange={ev => setParcelas(ev.target.value)} /></label>}
      {tipo === 'fixa' && <label>Parar em (opcional)<input type="date" value={pararEm} min={inicio} onChange={ev => setPararEm(ev.target.value)} /></label>}
      <label>Categoria
        <select value={categoria} onChange={ev => setCategoria(ev.target.value)}>
          {CATEGORIAS.map(c => <option key={c}>{c}</option>)}
        </select>
      </label>
      {categoria === 'Dívidas' && dados.dividas.length > 0 && (
        <label>Paga qual dívida? (opcional)
          <select value={dividaId} onChange={ev => setDividaId(ev.target.value)}>
            <option value="">Nenhuma</option>
            {dados.dividas.map(d => <option key={d.id} value={d.id}>{d.nome}</option>)}
          </select>
        </label>
      )}
      {tipo === 'parcelada' && Number.isFinite(v) && n > 0 && <p className="suave largo">Total: {reais(v * n)} em {n}x de {reais(v)}</p>}
      {erro && <p className="erro largo">{erro}</p>}
      <div className="largo acoes">
        {aoCancelar && <button type="button" onClick={aoCancelar}>Cancelar</button>}
        <button className="primario" disabled={enviando}>{enviando ? 'Salvando…' : e0 ? 'Salvar alterações' : 'Salvar gasto'}</button>
      </div>
    </form>
  )
}
