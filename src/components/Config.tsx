import { useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Divisao } from '../lib/tipos'
import type { Dados } from '../pages/Casa'

export default function Config({ dados, userId, recarregar }: { dados: Dados; userId: string; recarregar: () => void }) {
  const [copiado, setCopiado] = useState(false)
  const eu = dados.membros.find(m => m.user_id === userId)
  const [meuNome, setMeuNome] = useState(eu?.nome ?? '')

  const mudarDivisao = async (divisao: Divisao) => {
    const { error } = await supabase.from('lares').update({ divisao }).eq('id', dados.lar.id)
    if (error) { console.error('[casa]', error); alert(error.message); return }
    recarregar()
  }
  const novoCodigo = async () => {
    if (!confirm('Gerar um código novo? O antigo para de funcionar.')) return
    const { error } = await supabase.rpc('novo_codigo_convite')
    if (error) { console.error('[casa]', error); alert(error.message); return }
    recarregar()
  }
  const salvarNome = async () => {
    const { error } = await supabase.from('membros').update({ nome: meuNome.trim() }).eq('user_id', userId)
    if (error) { console.error('[casa]', error); alert(error.message); return }
    recarregar()
  }
  const copiar = async () => {
    await navigator.clipboard.writeText(dados.lar.codigo_convite)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  return (
    <div className="pilha-grande estreito">
      <section className="card pilha">
        <h2>Convite</h2>
        {dados.membros.length < 2 ? (
          <>
            <p className="suave">Mande este código para a sua namorada. Ela cria a conta dela, escolhe "Tenho um código" e digita.</p>
            <div className="linha"><code className="codigo">{dados.lar.codigo_convite}</code><button onClick={copiar}>{copiado ? 'Copiado' : 'Copiar'}</button></div>
          </>
        ) : <p className="suave">A casa já tem duas pessoas: {dados.membros.map(m => m.nome).join(' e ')}.</p>}
        <button className="link" onClick={novoCodigo}>Gerar código novo</button>
      </section>

      <section className="card pilha">
        <h2>Divisão das despesas do casal</h2>
        <div className="segmentado">
          <button className={dados.lar.divisao === 'proporcional' ? 'ativo' : ''} onClick={() => mudarDivisao('proporcional')}>Proporcional à renda</button>
          <button className={dados.lar.divisao === 'meio_a_meio' ? 'ativo' : ''} onClick={() => mudarDivisao('meio_a_meio')}>Meio a meio</button>
        </div>
        <p className="suave">Proporcional: quem ganha mais no mês paga uma parte maior das contas da casa.</p>
      </section>

      <section className="card pilha">
        <h2>Seu nome</h2>
        <div className="linha"><input value={meuNome} onChange={e => setMeuNome(e.target.value)} /><button onClick={salvarNome} disabled={!meuNome.trim()}>Salvar</button></div>
      </section>

      <button onClick={() => supabase.auth.signOut()}>Sair da conta</button>
    </div>
  )
}
