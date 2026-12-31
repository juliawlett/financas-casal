import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { configurado, supabase } from './lib/supabase'
import Login from './pages/Login'
import EntrarNaCasa from './pages/EntrarNaCasa'
import Casa from './pages/Casa'

export default function App() {
  const [sessao, setSessao] = useState<Session | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [larId, setLarId] = useState<string | null>(null)
  const [checouLar, setChecouLar] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session)
      setCarregando(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const buscarLar = async () => {
    if (!sessao) return
    const { data, error } = await supabase
      .from('membros').select('lar_id').eq('user_id', sessao.user.id).maybeSingle()
    if (error) console.error('[lar]', error)
    setLarId(data?.lar_id ?? null)
    setChecouLar(true)
  }

  useEffect(() => {
    setChecouLar(false)
    setLarId(null)
    if (sessao) buscarLar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessao?.user.id])

  if (!configurado) {
    return (
      <main className="centro">
        <div className="card estreito">
          <h1>Falta configurar</h1>
          <p>Crie o arquivo <code>.env</code> com <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> (veja o README).</p>
        </div>
      </main>
    )
  }
  if (carregando || (sessao && !checouLar)) return <main className="centro"><p className="suave">Carregando…</p></main>
  if (!sessao) return <Login />
  if (!larId) return <EntrarNaCasa onPronto={buscarLar} />
  return <Casa larId={larId} userId={sessao.user.id} email={sessao.user.email ?? ''} />
}
