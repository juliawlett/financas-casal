import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

export default function Modal({ titulo, aoFechar, children, tamanho = 'medio' }: { titulo: string; aoFechar: () => void; children: ReactNode; tamanho?: 'pequeno' | 'medio' | 'grande' }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar()
    document.addEventListener('keydown', tecla)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', tecla); document.body.style.overflow = '' }
  }, [aoFechar])
  return (
    <div className="modal-fundo" onMouseDown={e => e.target === e.currentTarget && aoFechar()}>
      <div className={`modal modal-${tamanho}`} role="dialog" aria-modal="true" aria-label={titulo}>
        <button className="icone fechar" aria-label="Fechar" onClick={aoFechar}><X size={18} /></button>
        {children}
      </div>
    </div>
  )
}
