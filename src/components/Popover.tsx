import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Botão que abre um painel flutuante; fecha ao clicar fora ou com Esc. */
export default function Popover({ gatilho, children, className = '' }: {
  gatilho: (aberto: boolean, alternar: () => void) => ReactNode
  children: (fechar: () => void) => ReactNode
  className?: string
}) {
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => raiz.current && !raiz.current.contains(e.target as Node) && setAberto(false)
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false)
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', tecla) }
  }, [aberto])
  return (
    <div className="popover-raiz" ref={raiz}>
      {gatilho(aberto, () => setAberto(a => !a))}
      {aberto && <div className={`popover ${className}`}>{children(() => setAberto(false))}</div>}
    </div>
  )
}
