import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export type Tema = 'sistema' | 'claro' | 'escuro'
const CHAVE = 'tema'

export const temaSalvo = (): Tema => {
  try { return (localStorage.getItem(CHAVE) as Tema | null) ?? 'sistema' } catch { return 'sistema' }
}

const escuroDoSistema = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false

export function aplicarTema(t: Tema) {
  const escuro = t === 'escuro' || (t === 'sistema' && escuroDoSistema())
  document.documentElement.dataset.tema = escuro ? 'escuro' : 'claro'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', escuro ? '#0b1020' : '#f4f5fa')
}

/** Tema da usuária: guardado no navegador e na conta (acompanha em outros aparelhos). */
export function useTema() {
  const [tema, setTemaLocal] = useState<Tema>(temaSalvo)

  useEffect(() => {
    aplicarTema(tema)
    if (tema !== 'sistema') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const mudou = () => aplicarTema('sistema')
    mq.addEventListener('change', mudou)
    return () => mq.removeEventListener('change', mudou)
  }, [tema])

  // Ao entrar, usa o tema salvo na conta
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const daConta = data.user?.user_metadata?.tema as Tema | undefined
      if (daConta && daConta !== temaSalvo()) {
        try { localStorage.setItem(CHAVE, daConta) } catch { /* sem armazenamento */ }
        setTemaLocal(daConta)
      }
    })
  }, [])

  const setTema = async (t: Tema) => {
    setTemaLocal(t)
    try { localStorage.setItem(CHAVE, t) } catch { /* sem armazenamento */ }
    const { error } = await supabase.auth.updateUser({ data: { tema: t } })
    if (error) console.error('[tema]', error)
  }
  return { tema, setTema }
}
