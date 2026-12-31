import { useState, type FormEvent, type ReactNode } from 'react'
import { KeyRound, LogOut, Monitor, Moon, Palette, Sun, User, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { iniciais } from '../lib/cores'
import type { Tema } from '../lib/tema'
import type { Dados } from '../pages/Casa'

type Secao = 'perfil' | 'seguranca' | 'aparencia'

const TEMAS: { id: Tema; rotulo: string; icone: ReactNode; previa: [string, string, string] }[] = [
  { id: 'sistema', rotulo: 'Automático', icone: <Monitor size={16} />, previa: ['linear-gradient(90deg,#f4f5fa 50%,#0b1020 50%)', '#6d4aff', '#c9cde0'] },
  { id: 'claro', rotulo: 'Claro', icone: <Sun size={16} />, previa: ['#f4f5fa', '#6d4aff', '#ffffff'] },
  { id: 'escuro', rotulo: 'Escuro', icone: <Moon size={16} />, previa: ['#0b1020', '#7c5cff', '#182038'] },
]

function Mensagem({ m }: { m: { tipo: 'erro' | 'ok'; texto: string } | null }) {
  return m ? <p className={m.tipo === 'erro' ? 'erro' : 'sucesso'} role="status">{m.texto}</p> : null
}

export default function Conta({ dados, userId, email, tema, setTema, recarregar, irPara }: {
  dados: Dados
  userId: string
  email: string
  tema: Tema
  setTema: (t: Tema) => void
  recarregar: () => void
  irPara: (aba: string) => void
}) {
  const eu = dados.membros.find(m => m.user_id === userId)
  const [secao, setSecao] = useState<Secao>('perfil')
  const [nome, setNome] = useState(eu?.nome ?? '')
  const [novoEmail, setNovoEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [senha2, setSenha2] = useState('')
  const [msgNome, setMsgNome] = useState<{ tipo: 'erro' | 'ok'; texto: string } | null>(null)
  const [msgEmail, setMsgEmail] = useState<{ tipo: 'erro' | 'ok'; texto: string } | null>(null)
  const [msgSenha, setMsgSenha] = useState<{ tipo: 'erro' | 'ok'; texto: string } | null>(null)

  const salvarNome = async (e: FormEvent) => {
    e.preventDefault()
    const { error } = await supabase.from('membros').update({ nome: nome.trim() }).eq('user_id', userId)
    if (error) { console.error('[conta]', error); return setMsgNome({ tipo: 'erro', texto: error.message }) }
    setMsgNome({ tipo: 'ok', texto: 'Nome atualizado.' })
    recarregar()
  }

  const trocarEmail = async (e: FormEvent) => {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ email: novoEmail.trim() }, { emailRedirectTo: window.location.origin })
    if (error) { console.error('[conta]', error); return setMsgEmail({ tipo: 'erro', texto: error.message }) }
    setMsgEmail({ tipo: 'ok', texto: `Enviamos um link de confirmação para ${novoEmail.trim()}. O e-mail só muda depois que você confirmar.` })
    setNovoEmail('')
  }

  const trocarSenha = async (e: FormEvent) => {
    e.preventDefault()
    if (senha.length < 8) return setMsgSenha({ tipo: 'erro', texto: 'Use pelo menos 8 caracteres.' })
    if (senha !== senha2) return setMsgSenha({ tipo: 'erro', texto: 'As senhas não são iguais.' })
    const { error } = await supabase.auth.updateUser({ password: senha })
    if (error) { console.error('[conta]', error); return setMsgSenha({ tipo: 'erro', texto: error.message }) }
    setSenha(''); setSenha2('')
    setMsgSenha({ tipo: 'ok', texto: 'Senha alterada.' })
  }

  return (
    <div className="config">
      <nav className="config-menu" aria-label="Minha conta">
        <button className={secao === 'perfil' ? 'ativo' : ''} onClick={() => setSecao('perfil')}><User size={17} /> Perfil</button>
        <button className={secao === 'seguranca' ? 'ativo' : ''} onClick={() => setSecao('seguranca')}><KeyRound size={17} /> E-mail e senha</button>
        <button className={secao === 'aparencia' ? 'ativo' : ''} onClick={() => setSecao('aparencia')}><Palette size={17} /> Aparência</button>
        <button onClick={() => irPara('familia')}><Users size={17} /> Família</button>
        <button onClick={() => supabase.auth.signOut()}><LogOut size={17} /> Sair</button>
      </nav>

      <div className="pilha-grande">
        <div>
          <h1>Minha conta</h1>
          <p className="suave">Essas configurações valem só para você.</p>
        </div>

        {secao === 'perfil' && (
          <section className="card pilha">
            <div className="perfil">
              <span className="avatar grande">{iniciais(nome || eu?.nome || '?')}</span>
              <div>
                <h3>{eu?.nome}</h3>
                <span className="suave">{email} · {eu?.papel === 'admin' ? 'Admin da casa' : 'Membro da casa'}</span>
              </div>
            </div>
            <form className="grade-form" onSubmit={salvarNome}>
              <label className="largo">Nome que aparece no app<input required value={nome} onChange={e => setNome(e.target.value)} /></label>
              <div className="largo acoes"><Mensagem m={msgNome} /><span className="espaco" /><button className="primario" disabled={!nome.trim() || nome.trim() === eu?.nome}>Salvar nome</button></div>
            </form>
          </section>
        )}

        {secao === 'seguranca' && (
          <>
            <section className="card pilha">
              <h2 style={{ margin: 0 }}>E-mail</h2>
              <p className="suave">Atual: <strong>{email}</strong></p>
              <form className="grade-form" onSubmit={trocarEmail}>
                <label className="largo">Novo e-mail<input type="email" required autoComplete="email" value={novoEmail} onChange={e => setNovoEmail(e.target.value)} /></label>
                <div className="largo acoes"><Mensagem m={msgEmail} /><span className="espaco" /><button className="primario">Trocar e-mail</button></div>
              </form>
            </section>
            <section className="card pilha">
              <h2 style={{ margin: 0 }}>Senha</h2>
              <form className="grade-form" onSubmit={trocarSenha}>
                <label>Nova senha<input type="password" required minLength={8} autoComplete="new-password" value={senha} onChange={e => setSenha(e.target.value)} /></label>
                <label>Repita a nova senha<input type="password" required minLength={8} autoComplete="new-password" value={senha2} onChange={e => setSenha2(e.target.value)} /></label>
                <div className="largo acoes"><Mensagem m={msgSenha} /><span className="espaco" /><button className="primario">Alterar senha</button></div>
              </form>
            </section>
          </>
        )}

        {secao === 'aparencia' && (
          <section className="card pilha">
            <h2 style={{ margin: 0 }}>Tema</h2>
            <p className="suave">Automático segue o modo claro ou escuro do seu celular ou computador. A escolha fica salva na sua conta.</p>
            <div className="opcoes-tema" role="radiogroup" aria-label="Tema">
              {TEMAS.map(t => (
                <button key={t.id} role="radio" aria-checked={tema === t.id} className={`opcao-tema ${tema === t.id ? 'ativo' : ''}`} onClick={() => setTema(t.id)}>
                  <span className="previa" style={{ background: t.previa[0] }}>
                    <span style={{ width: '30%', background: t.previa[2] }} />
                    <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <span style={{ height: 10, width: '60%', background: t.previa[1], borderRadius: 4 }} />
                      <span style={{ flex: 1, background: t.previa[2], borderRadius: 4 }} />
                    </span>
                  </span>
                  <span className="rotulo">{t.icone} {t.rotulo}</span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
