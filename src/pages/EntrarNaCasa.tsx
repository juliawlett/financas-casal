import Logo from '../components/Logo'
import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export default function EntrarNaCasa({ onPronto }: { onPronto: () => void }) {
  const [modo, setModo] = useState<'criar' | 'entrar'>('criar')
  const [nome, setNome] = useState('')
  const [nomeCasa, setNomeCasa] = useState('Nossa casa')
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    setErro('')
    const { error } = modo === 'criar'
      ? await supabase.rpc('criar_lar', { p_nome_lar: nomeCasa, p_meu_nome: nome })
      : await supabase.rpc('entrar_no_lar', { p_codigo: codigo, p_meu_nome: nome })
    setEnviando(false)
    if (error) {
      console.error('[casa]', error)
      setErro(error.message)
      return
    }
    onPronto()
  }

  return (
    <main className="centro">
      <form className="card estreito pilha" onSubmit={enviar}>
        <div className="pilha" style={{ alignItems: 'center', textAlign: 'center', gap: 10 }}>
          <Logo grande />
          <h2 style={{ margin: 0 }}>Sua casa</h2>
          <p className="suave">Uma pessoa cria a casa e manda o código de convite para a outra.</p>
        </div>
        <div className="segmentado" role="tablist">
          <button type="button" className={modo === 'criar' ? 'ativo' : ''} onClick={() => setModo('criar')}>Criar casa</button>
          <button type="button" className={modo === 'entrar' ? 'ativo' : ''} onClick={() => setModo('entrar')}>Tenho um código</button>
        </div>
        <label>Seu nome<input required value={nome} onChange={e => setNome(e.target.value)} placeholder="Júlia" /></label>
        {modo === 'criar'
          ? <label>Nome da casa<input value={nomeCasa} onChange={e => setNomeCasa(e.target.value)} /></label>
          : <label>Código de convite<input required value={codigo} onChange={e => setCodigo(e.target.value.toUpperCase())} placeholder="A1B2C3D4" maxLength={8} /></label>}
        {erro && <p className="erro">{erro}</p>}
        <button className="primario" disabled={enviando}>{enviando ? 'Aguarde…' : modo === 'criar' ? 'Criar casa' : 'Entrar na casa'}</button>
        <button type="button" className="link" onClick={() => supabase.auth.signOut()}>Sair</button>
      </form>
    </main>
  )
}
