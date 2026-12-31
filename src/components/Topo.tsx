import { useState } from 'react'
import {
  Bell, Calendar, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Crown, Info, LogOut, Moon, Plus,
  Search, Settings, Sun, TriangleAlert, Users,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { tituloMes, type MesIdx } from '../lib/mes'
import { iniciais } from '../lib/cores'
import type { Alerta } from '../lib/alertas'
import type { Tema } from '../lib/tema'
import type { Membro } from '../lib/tipos'
import Logo from './Logo'
import Popover from './Popover'

export interface Aba { id: string; rotulo: string }

const ICONE_ALERTA = { ruim: <CircleAlert size={18} />, atencao: <TriangleAlert size={18} />, info: <Info size={18} /> }
const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

function SeletorMes({ mes, minMes, setMes }: { mes: MesIdx; minMes: MesIdx; setMes: (m: MesIdx) => void }) {
  const [ano, setAno] = useState(Math.floor(mes / 12))
  return (
    <Popover className="seletor-mes-pop" gatilho={(aberto, alternar) => (
      <button className="botao-mes" aria-expanded={aberto} onClick={() => { setAno(Math.floor(mes / 12)); alternar() }}>
        <Calendar size={16} /> {tituloMes(mes)} <ChevronDown size={15} />
      </button>
    )}>
      {fechar => (
        <>
          <div className="linha" style={{ justifyContent: 'space-between', padding: '4px 4px 8px' }}>
            <button className="icone" aria-label="Ano anterior" disabled={ano * 12 + 11 < minMes} onClick={() => setAno(ano - 1)}><ChevronLeft size={16} /></button>
            <strong>{ano}</strong>
            <button className="icone" aria-label="Próximo ano" onClick={() => setAno(ano + 1)}><ChevronRight size={16} /></button>
          </div>
          <div className="grade-meses">
            {MESES.map((rot, i) => {
              const m = ano * 12 + i
              return (
                <button key={rot} disabled={m < minMes} className={m === mes ? 'ativo' : ''} onClick={() => { setMes(m); fechar() }}>{rot}</button>
              )
            })}
          </div>
        </>
      )}
    </Popover>
  )
}

export default function Topo(props: {
  nomeCasa: string
  abas: Aba[]
  aba: string
  irPara: (id: string) => void
  mes: MesIdx | null
  minMes: MesIdx
  setMes: (m: MesIdx) => void
  aoLancar: () => void
  busca: string
  setBusca: (t: string) => void
  alertas: Alerta[]
  membros: Membro[]
  userId: string
  email: string
  admin: boolean
  tema: Tema
  setTema: (t: Tema) => void
}) {
  const { abas, aba, irPara, mes, minMes, setMes, alertas, membros, userId, email, admin, tema, setTema } = props
  const escuro = tema === 'escuro' || (tema === 'sistema' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  const importantes = alertas.filter(a => a.tom !== 'info').length
  const eu = membros.find(m => m.user_id === userId)
  const nomes = [...membros].sort((a, b) => (a.user_id === userId ? 1 : b.user_id === userId ? -1 : 0)).map(m => m.nome)

  return (
    <header className="topo">
      <div className="topo-linha">
        <button className="link" style={{ padding: 0, color: 'inherit' }} onClick={() => irPara('mes')} aria-label="Ir para a visão geral">
          <Logo nome={props.nomeCasa} />
        </button>
        <span className="selo selo-neutro esconder-celular">Gestão familiar</span>

        <div className="topo-direita">
          <div className="busca busca-global esconder-celular">
            <Search size={16} />
            <input type="search" placeholder="Buscar despesa, categoria, moradora…" aria-label="Buscar despesa"
              value={props.busca} onChange={e => { props.setBusca(e.target.value); if (aba !== 'mes') irPara('mes') }} />
          </div>

          <button className="primario" onClick={props.aoLancar}><Plus size={17} /><span className="esconder-celular">Lançar gasto</span></button>

          <Popover className="alertas" gatilho={(aberto, alternar) => (
            <button className="icone botao-sino" aria-label={`Alertas (${alertas.length})`} aria-expanded={aberto} onClick={alternar}>
              <Bell size={19} />
              {alertas.length > 0 && <span className={`ponto ${importantes ? '' : 'info'}`} />}
            </button>
          )}>
            {() => (
              <>
                <div className="cabeca"><strong>Alertas</strong> <small className="suave">({alertas.length})</small></div>
                {alertas.length === 0 ? <p className="suave" style={{ padding: 10 }}>Tudo em ordem por aqui.</p> : alertas.map(a => (
                  <div key={a.id} className={`alerta alerta-${a.tom}`}>
                    {ICONE_ALERTA[a.tom]}
                    <div><div>{a.titulo}</div><small className="suave">{a.detalhe}</small></div>
                  </div>
                ))}
              </>
            )}
          </Popover>

          <Popover gatilho={(aberto, alternar) => (
            <button className="botao-usuario" aria-label="Menu da conta" aria-expanded={aberto} onClick={alternar}>
              <span className="avatares">
                {membros.map((m, i) => <span key={m.user_id} className={`avatar ${i % 2 ? 'b' : ''}`}>{iniciais(m.nome)}</span>)}
              </span>
              <span className="esconder-celular">{nomes.join(' & ')}</span>
              <ChevronDown size={15} className="esconder-celular" />
            </button>
          )}>
            {fechar => (
              <>
                <div className="cabeca">
                  <div className="linha" style={{ gap: 6 }}><strong>{eu?.nome}</strong>{admin && <span className="selo selo-atencao"><Crown size={11} style={{ verticalAlign: -1 }} /> Admin</span>}</div>
                  <small className="suave">{email}</small>
                </div>
                <button className="item" onClick={() => { irPara('conta'); fechar() }}><Settings size={16} /> Minha conta</button>
                <button className="item" onClick={() => { irPara('familia'); fechar() }}><Users size={16} /> Família{admin ? ' (admin)' : ''}</button>
                <button className="item" onClick={() => setTema(escuro ? 'claro' : 'escuro')}>
                  {escuro ? <Sun size={16} /> : <Moon size={16} />} {escuro ? 'Modo claro' : 'Modo escuro'}
                  {tema === 'sistema' && <small className="suave" style={{ marginLeft: 'auto' }}>auto</small>}
                </button>
                <hr />
                <button className="item perigo" onClick={() => supabase.auth.signOut()}><LogOut size={16} /> Sair</button>
              </>
            )}
          </Popover>
        </div>
      </div>

      <div className="topo-linha abas-linha">
        <nav className="abas" aria-label="Seções">
          {abas.map(a => (
            <button key={a.id} className={aba === a.id ? 'ativo' : ''} aria-current={aba === a.id ? 'page' : undefined} onClick={() => irPara(a.id)}>{a.rotulo}</button>
          ))}
        </nav>
        {mes != null && <><span className="divisor" aria-hidden /><SeletorMes mes={mes} minMes={minMes} setMes={setMes} /></>}
      </div>
    </header>
  )
}
