import { House } from 'lucide-react'

export default function Logo({ grande = false, nome = 'Nossa casa' }: { grande?: boolean; nome?: string }) {
  return (
    <span className={`logo ${grande ? 'logo-grande' : ''}`}>
      <span className="logo-icone" aria-hidden><House size={grande ? 28 : 19} strokeWidth={2.2} /></span>
      <span>{nome}</span>
    </span>
  )
}
