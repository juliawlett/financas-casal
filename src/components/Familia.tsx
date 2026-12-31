import { useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeftRight, Check, Copy, Crown, Gauge, House, Ticket, Trash2, UserMinus, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { lerValor, reais } from '../lib/formato'
import { iniciais } from '../lib/cores'
import { CATEGORIAS, type Divisao } from '../lib/tipos'
import type { Dados } from '../pages/Casa'

type Secao = 'casa' | 'membros' | 'convite' | 'divisao' | 'tetos'

export default function Familia({ dados, userId, admin, recarregar, irPara }: {
  dados: Dados
  userId: string
  admin: boolean
  recarregar: () => void
  irPara: (aba: string) => void
}) {
  const [secao, setSecao] = useState<Secao>('casa')
  const [nomeCasa, setNomeCasa] = useState(dados.lar.nome)
  const [inicio, setInicio] = useState(dados.lar.inicio_controle.slice(0, 7))
  const [copiado, setCopiado] = useState(false)
  const [tetoCat, setTetoCat] = useState<string>('Transporte')
  const [tetoQuem, setTetoQuem] = useState<string>(userId)
  const [tetoValor, setTetoValor] = useState('')
  const [msg, setMsg] = useState<{ tipo: 'erro' | 'ok'; texto: string } | null>(null)

  const falhou = (ctx: string, error: { message: string }) => { console.error(`[${ctx}]`, error); setMsg({ tipo: 'erro', texto: error.message }) }
  const feito = (texto: string) => { setMsg({ tipo: 'ok', texto }); recarregar() }
  const ir = (s: Secao) => { setSecao(s); setMsg(null) }
  const nomePessoa = (id: string | null) => (id ? dados.membros.find(m => m.user_id === id)?.nome ?? '—' : 'Casa inteira')

  const salvarCasa = async (e: FormEvent) => {
    e.preventDefault()
    const linha = { nome: nomeCasa.trim() || 'Nossa casa', inicio_controle: `${inicio}-01` }
    console.log('[casa] salvando', linha)
    const { error } = await supabase.from('lares').update(linha).eq('id', dados.lar.id)
    if (error) return falhou('casa', error)
    feito('Casa atualizada.')
  }
  const mudarDivisao = async (divisao: Divisao) => {
    const { error } = await supabase.from('lares').update({ divisao }).eq('id', dados.lar.id)
    if (error) return falhou('casa', error)
    feito('Divisão atualizada.')
  }
  const novoCodigo = async () => {
    if (!confirm('Gerar um código novo? O antigo para de funcionar.')) return
    const { error } = await supabase.rpc('novo_codigo_convite')
    if (error) return falhou('convite', error)
    feito('Código novo gerado.')
  }
  const copiar = async () => {
    await navigator.clipboard.writeText(dados.lar.codigo_convite)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }
  const tornarAdmin = async (id: string, nome: string) => {
    if (!confirm(`Passar a admin para ${nome}? Você vira membro e deixa de mudar as configurações da casa.`)) return
    const { error } = await supabase.rpc('tornar_admin', { p_user: id })
    if (error) return falhou('membros', error)
    feito(`${nome} agora é a admin da casa.`)
  }
  const remover = async (id: string, nome: string) => {
    if (!confirm(`Remover ${nome} da casa? Ela perde o acesso a todos os dados. Os gastos que ela lançou continuam aqui.`)) return
    const { error } = await supabase.rpc('remover_membro', { p_user: id })
    if (error) return falhou('membros', error)
    feito(`${nome} foi removida da casa.`)
  }
  const salvarTeto = async (e: FormEvent) => {
    e.preventDefault()
    const v = lerValor(tetoValor)
    if (!(v > 0)) return setMsg({ tipo: 'erro', texto: 'Valor inválido.' })
    const pessoa_id = tetoQuem === 'casa' ? null : tetoQuem
    const existente = dados.tetos.find(t => t.categoria === tetoCat && t.pessoa_id === pessoa_id)
    console.log('[teto] salvando', { tetoCat, pessoa_id, v, existente: existente?.id })
    const { error } = existente
      ? await supabase.from('tetos').update({ valor: v }).eq('id', existente.id)
      : await supabase.from('tetos').insert({ categoria: tetoCat, pessoa_id, valor: v })
    if (error) return falhou('teto', error)
    setTetoValor('')
    feito(existente ? 'Teto atualizado.' : 'Teto criado.')
  }
  const excluirTeto = async (id: string) => {
    const { error } = await supabase.from('tetos').delete().eq('id', id)
    if (error) return falhou('teto', error)
    feito('Teto removido.')
  }

  const MENU: { id: Secao; rotulo: string; icone: ReactNode }[] = [
    { id: 'casa', rotulo: 'Casa', icone: <House size={17} /> },
    { id: 'membros', rotulo: 'Membros', icone: <Users size={17} /> },
    { id: 'convite', rotulo: 'Convite', icone: <Ticket size={17} /> },
    { id: 'divisao', rotulo: 'Divisão', icone: <ArrowLeftRight size={17} /> },
    { id: 'tetos', rotulo: 'Tetos', icone: <Gauge size={17} /> },
  ]

  return (
    <div className="config">
      <nav className="config-menu" aria-label="Família">
        {MENU.map(m => <button key={m.id} className={secao === m.id ? 'ativo' : ''} onClick={() => ir(m.id)}>{m.icone} {m.rotulo}</button>)}
      </nav>

      <div className="pilha-grande">
        <div>
          <h1>Família</h1>
          <p className="suave">{admin ? 'Você é a admin: essas configurações valem para a casa toda.' : `Só a admin (${dados.membros.find(m => m.papel === 'admin')?.nome ?? '—'}) muda essas configurações.`}</p>
        </div>

        {msg && <p className={msg.tipo === 'erro' ? 'aviso' : 'faixa info'} role="status">{msg.texto}</p>}

        {secao === 'casa' && (
          <section className="card pilha">
            <h2 style={{ margin: 0 }}>Casa</h2>
            <form className="form-compacto" onSubmit={salvarCasa}>
              <label>Nome da casa (aparece ao lado do logo)<input disabled={!admin} value={nomeCasa} onChange={e => setNomeCasa(e.target.value)} /></label>
              <label>Começar a contar em<input type="month" required disabled={!admin} value={inicio} onChange={e => setInicio(e.target.value)} /></label>
              <p className="suave largo">Meses antes do início não aparecem e não entram em sobra, metas nem alertas. Gastos de antes que ainda vão vencer (como a fatura de janeiro) continuam contando no mês em que vencem.</p>
              {admin && <div className="largo acoes"><button className="primario" disabled={nomeCasa.trim() === dados.lar.nome && `${inicio}-01` === dados.lar.inicio_controle}>Salvar</button></div>}
            </form>
            <p className="suave">A meta de reserva e de folga fica em <button className="link" onClick={() => irPara('planejamento')}>Metas</button>.</p>
          </section>
        )}

        {secao === 'membros' && (
          <section className="card">
            <h2>Membros</h2>
            {dados.membros.map((m, i) => (
              <div key={m.user_id} className="membro">
                <span className={`avatar ${i % 2 ? 'b' : ''}`}>{iniciais(m.nome)}</span>
                <div>
                  <div className="linha" style={{ gap: 6 }}>
                    <strong>{m.nome}</strong>
                    {m.user_id === userId && <span className="suave">(você)</span>}
                    {m.papel === 'admin' && <span className="selo selo-atencao"><Crown size={11} className="coroa" style={{ verticalAlign: -1 }} /> Admin</span>}
                  </div>
                  <small className="suave">{m.papel === 'admin' ? 'Muda as configurações da casa' : 'Lança e vê tudo da casa'}</small>
                </div>
                {admin && m.user_id !== userId && (
                  <div className="linha">
                    <button onClick={() => tornarAdmin(m.user_id, m.nome)}><Crown size={15} /> Tornar admin</button>
                    <button className="perigo" onClick={() => remover(m.user_id, m.nome)}><UserMinus size={15} /> Remover</button>
                  </div>
                )}
              </div>
            ))}
            {dados.membros.length < 2 && <p className="suave" style={{ marginTop: 8 }}>Falta uma pessoa. Mande o código da seção Convite.</p>}
          </section>
        )}

        {secao === 'convite' && (
          <section className="card pilha">
            <h2 style={{ margin: 0 }}>Código de convite</h2>
            <p className="suave">{dados.membros.length < 2 ? 'A outra pessoa cria a conta dela, escolhe "Tenho um código" e digita este código.' : 'A casa já tem duas pessoas, que é o máximo.'}</p>
            <div className="linha">
              <code className="codigo">{dados.lar.codigo_convite}</code>
              <button onClick={copiar}>{copiado ? <><Check size={15} /> Copiado</> : <><Copy size={15} /> Copiar</>}</button>
            </div>
            {admin && <button className="link" style={{ alignSelf: 'flex-start' }} onClick={novoCodigo}>Gerar código novo</button>}
          </section>
        )}

        {secao === 'divisao' && (
          <section className="card pilha">
            <h2 style={{ margin: 0 }}>Divisão das contas do casal</h2>
            <div className="segmentado cheio">
              <button disabled={!admin} className={dados.lar.divisao === 'proporcional' ? 'ativo' : ''} onClick={() => mudarDivisao('proporcional')}>Proporcional à renda</button>
              <button disabled={!admin} className={dados.lar.divisao === 'meio_a_meio' ? 'ativo' : ''} onClick={() => mudarDivisao('meio_a_meio')}>Meio a meio</button>
            </div>
            <p className="suave">Proporcional: quem ganha mais no mês paga uma parte maior das contas marcadas como Casal. Gastos pessoais ficam sempre com a própria pessoa.</p>
          </section>
        )}

        {secao === 'tetos' && (
          <section className="card pilha">
            <h2 style={{ margin: 0 }}>Tetos por categoria</h2>
            <p className="suave">Limite mensal. Aparece alerta no sino a partir de 80% e quando estoura.</p>
            {admin && (
              <form className="grade-form" onSubmit={salvarTeto}>
                <label>Categoria<select value={tetoCat} onChange={e => setTetoCat(e.target.value)}>{CATEGORIAS.map(c => <option key={c}>{c}</option>)}</select></label>
                <label>Para quem
                  <select value={tetoQuem} onChange={e => setTetoQuem(e.target.value)}>
                    {dados.membros.map(m => <option key={m.user_id} value={m.user_id}>{m.nome}</option>)}
                    <option value="casa">Casa inteira</option>
                  </select>
                </label>
                <label>Teto por mês<input required inputMode="decimal" value={tetoValor} onChange={e => setTetoValor(e.target.value)} placeholder="0,00" /></label>
                <div className="largo acoes"><button className="primario">Salvar teto</button></div>
              </form>
            )}
            {dados.tetos.length === 0 ? <p className="suave">Nenhum teto ainda.</p> : (
              <div className="tabela-rolagem">
                <table>
                  <thead><tr><th>Categoria</th><th>Para quem</th><th className="num">Teto</th>{admin && <th aria-label="Ações" />}</tr></thead>
                  <tbody>
                    {dados.tetos.map(t => (
                      <tr key={t.id}>
                        <td>{t.categoria}</td><td>{nomePessoa(t.pessoa_id)}</td><td className="num">{reais(t.valor)}</td>
                        {admin && <td><div className="acoes-linha"><button className="icone excluir" aria-label={`Excluir teto de ${t.categoria}`} onClick={() => excluirTeto(t.id)}><Trash2 size={15} /></button></div></td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
