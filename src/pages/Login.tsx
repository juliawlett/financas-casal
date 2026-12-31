import Logo from '../components/Logo'
import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [msg, setMsg] = useState<{ tipo: 'erro' | 'ok'; texto: string } | null>(null)
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    setMsg(null)
    const { data, error } = modo === 'entrar'
      ? await supabase.auth.signInWithPassword({ email, password: senha })
      : await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: window.location.origin } })
    setEnviando(false)
    if (error) {
      console.error('[login]', error)
      setMsg({ tipo: 'erro', texto: error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : error.message })
      return
    }
    if (modo === 'criar' && !data.session) {
      setMsg({ tipo: 'ok', texto: 'Conta criada. Confirme pelo link que chegou no seu e-mail e depois entre.' })
    }
  }

  return (
    <main className="centro">
      <form className="card estreito pilha" onSubmit={enviar}>
        <div className="pilha" style={{ alignItems: 'center', textAlign: 'center', gap: 10 }}>
          <Logo grande />
                    <p className="suave">{modo === 'entrar' ? 'Entre na sua conta.' : 'Crie sua conta. Cada uma tem a sua.'}</p>
        </div>
        <label>E-mail<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>Senha<input type="password" required minLength={8} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} value={senha} onChange={e => setSenha(e.target.value)} /></label>
        {msg && <p className={msg.tipo === 'erro' ? 'erro' : 'sucesso'}>{msg.texto}</p>}
        <button className="primario" disabled={enviando}>{enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Criar conta'}</button>
        <button type="button" className="link" onClick={() => { setModo(modo === 'entrar' ? 'criar' : 'entrar'); setMsg(null) }}>
          {modo === 'entrar' ? 'Não tem conta? Criar conta' : 'Já tem conta? Entrar'}
        </button>
      </form>
    </main>
  )
}
