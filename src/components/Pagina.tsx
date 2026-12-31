import type { ReactNode } from 'react'
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react'
import { tituloMes, type MesIdx } from '../lib/mes'

/** Cabeçalho padrão das páginas internas: trilha, título, subtítulo, mês e ação principal. */
export function CabecalhoPagina({ trilha, titulo, subtitulo, mes, minMes, setMes, acao }: {
  trilha: string[]
  titulo: string
  subtitulo: string
  mes?: MesIdx
  minMes?: MesIdx
  setMes?: (m: MesIdx) => void
  acao?: ReactNode
}) {
  return (
    <div className="cabecalho-pagina">
      <div>
        <nav className="trilha" aria-label="Trilha">{trilha.map((t, i) => <span key={t}>{i > 0 && <span aria-hidden> / </span>}{t}</span>)}</nav>
        <h1>{titulo}</h1>
        <p className="suave">{subtitulo}</p>
      </div>
      <div className="linha">
        {mes != null && setMes && (
          <div className="nav-mes-pagina">
            <button className="icone" aria-label="Mês anterior" disabled={minMes != null && mes <= minMes} onClick={() => setMes(mes - 1)}><ChevronLeft size={16} /></button>
            <span><Calendar size={15} /> {tituloMes(mes)}</span>
            <button className="icone" aria-label="Próximo mês" onClick={() => setMes(mes + 1)}><ChevronRight size={16} /></button>
          </div>
        )}
        {acao}
      </div>
    </div>
  )
}

/** Card de indicador (mesmo padrão dos cards da visão geral). */
export function Kpi({ titulo, valor, rodape, icone, extra, children }: {
  titulo: ReactNode
  valor?: ReactNode
  rodape?: ReactNode
  icone?: ReactNode
  extra?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="card kpi">
      <div className="kpi-topo"><span>{titulo}</span>{icone && <span className="kpi-icone">{icone}</span>}</div>
      {valor != null && <strong className="kpi-valor">{valor}</strong>}
      {extra}
      {children}
      {rodape && <small className="suave kpi-rodape">{rodape}</small>}
    </div>
  )
}

/** Grupo de botões de filtro com rótulo. */
export function Filtro({ rotulo, valor, opcoes, setValor }: { rotulo: string; valor: string; opcoes: { id: string; rotulo: string }[]; setValor: (v: string) => void }) {
  return (
    <div className="filtro">
      <span className="suave">{rotulo}</span>
      <div className="segmentado pequeno" role="group" aria-label={rotulo}>
        {opcoes.map(o => <button key={o.id} className={valor === o.id ? 'ativo' : ''} aria-pressed={valor === o.id} onClick={() => setValor(o.id)}>{o.rotulo}</button>)}
      </div>
    </div>
  )
}
