import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { hojeISO, lerValor, reais } from '../lib/formato'
import { CATEGORIAS, TIPOS_DESPESA, type TipoDespesa } from '../lib/tipos'
import type { Dados } from '../pages/Casa'

export default function FormDespesa({ dados, userId, aoSalvar }: { dados: Dados; userId: string; aoSalvar: () => void }) {
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [deQuem, setDeQuem] = useState<string>('casal') // 'casal' ou user_id
  const [cartaoId, setCartaoId] = useState<string>('') // '' = Pix, débito ou boleto
  const [tipo, setTipo] = useState<TipoDespesa>('avista')
  const [inicio, setInicio] = useState(hojeISO())
  const [parcelas, setParcelas] = useState('2')
  const [pararEm, setPararEm] = useState('')
  const [categoria, setCategoria] = useState<string>('Outros')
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
    }
    console.log('[despesa] salvando', linha)
    const { error } = await supabase.from('despesas').insert(linha)
    setEnviando(false)
    if (error) {
      console.error('[despesa]', error)
      return setErro(error.message)
    }
    setDescricao('')
    setValor('')
    aoSalvar()
  }

  return (
    <form className="card grade-form" onSubmit={salvar}>
      <h2 className="largo">Lançar gasto</h2>
      <label className="largo">Descrição<input required value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Mercado, Uber, cadeiras…" /></label>
      <label>Valor {tipo === 'parcelada' ? 'da parcela' : ''}<input required inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)} placeholder="0,00" /></label>
      <label>Tipo
        <select value={tipo} onChange={e => setTipo(e.target.value as TipoDespesa)}>
          {Object.entries(TIPOS_DESPESA).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
        </select>
      </label>
      <label>De quem
        <select value={deQuem} onChange={e => setDeQuem(e.target.value)}>
          <option value="casal">Casal (dividido)</option>
          {dados.membros.map(m => <option key={m.user_id} value={m.user_id}>{m.nome}{m.user_id === userId ? ' (você)' : ''}</option>)}
        </select>
      </label>
      <label>Pago com
        <select value={cartaoId} onChange={e => setCartaoId(e.target.value)}>
          <option value="">Pix, débito ou boleto</option>
          {dados.cartoes.filter(c => c.ativo).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </label>
      <label>{cartaoId ? '1ª fatura' : 'Vencimento'}<input type="date" required value={inicio} onChange={e => setInicio(e.target.value)} /></label>
      {tipo === 'parcelada' && <label>Parcelas<input type="number" min={1} max={120} required value={parcelas} onChange={e => setParcelas(e.target.value)} /></label>}
      {tipo === 'fixa' && <label>Parar em (opcional)<input type="date" value={pararEm} min={inicio} onChange={e => setPararEm(e.target.value)} /></label>}
      <label>Categoria
        <select value={categoria} onChange={e => setCategoria(e.target.value)}>
          {CATEGORIAS.map(c => <option key={c}>{c}</option>)}
        </select>
      </label>
      {tipo === 'parcelada' && Number.isFinite(v) && n > 0 && <p className="suave largo">Total: {reais(v * n)} em {n}x de {reais(v)}</p>}
      {erro && <p className="erro largo">{erro}</p>}
      <div className="largo acoes"><button className="primario" disabled={enviando}>{enviando ? 'Salvando…' : 'Salvar gasto'}</button></div>
    </form>
  )
}
