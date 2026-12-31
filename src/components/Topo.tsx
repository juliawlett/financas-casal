import { Bell, ChevronLeft, ChevronRight, CircleAlert, Crown, Info, LogOut, Moon, Plus, Settings, Sun, TriangleAlert, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { tituloMes, type MesIdx } from '../lib/mes'
import { iniciais } from '../lib/cores'
import type { Alerta } from '../lib/alertas'
import type { Tema } from '../lib/tema'
import Logo from './Logo'
import Popover from './Popover'

export interface Aba { id: string; rotulo: string }

const ICONE_ALERTA = { ruim: <CircleAlert size={18} />, atencao: <TriangleAlert size={18} />, info: <Info size={18} /> }

export default function Topo(props: {
  nomeCasa: string
  abas: Aba[]
  aba: string
  irPara: (id: string) => void
  mes: MesIdx | null
  minMes: MesIdx
  setMes: (m: MesIdx) => void
  aoLancar: () => void
  alertas: Alerta[]
  nome: string
  email: string
  admin: boolean
  tema: Tema
  setTema: (t: Tema) => void
}) {
  const { abas, aba, irPara, mes, minMes, setMes, alertas, nome, email, admin, tema, setTema } = props
  const escuro = tema === 'escuro' || (tema === 'sistema' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  const importantes = alertas.filter(a => a.tom !== 'info').length

  return (
    <header className="topo">
      <button className="link" style={{ padding: 0, color: 'inherit' }} onClick={() => irPara('mes')} aria-label="Ir para o mês">
        <Logo nome={props.nomeCasa} />
      </button>

      <nav className="abas" aria-label="Seções">
        {abas.map(a => (
          <button key={a.id} className={aba === a.id ? 'ativo' : ''} aria-current={aba === a.id ? 'page' : undefined} onClick={() => irPara(a.id)}>{a.rotulo}</button>
        ))}
      </nav>

      <div className="topo-direita">
        {mes != null && (
          <div className="seletor-mes">
            <button aria-label="Mês anterior" disabled={mes <= minMes} title={mes <= minMes ? 'Início do controle' : undefined} onClick={() => setMes(mes - 1)}><ChevronLeft size={18} /></button>
            <strong>{tituloMes(mes)}</strong>
            <button aria-label="Próximo mês" onClick={() => setMes(mes + 1)}><ChevronRight size={18} /></button>
          </div>
        )}

        <button className="primario" onClick={props.aoLancar}><Plus size={18} /><span className="esconder-celular">Lançar gasto</span></button>

        <Popover className="alertas" gatilho={(aberto, alternar) => (
          <button className="botao-sino" aria-label={`Alertas (${alertas.length})`} aria-expanded={aberto} onClick={alternar}>
            <Bell size={18} />
            {alertas.length > 0 && <span className="contador" style={importantes ? undefined : { background: 'var(--primaria)' }}>{alertas.length}</span>}
          </button>
        )}>
          {() => (
            <>
              <div className="cabeca"><strong>Alertas</strong></div>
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
            <span className="avatar">{iniciais(nome)}</span>
            <span className="esconder-celular">{nome}</span>
          </button>
        )}>
          {fechar => (
            <>
              <div className="cabeca">
                <div className="linha" style={{ gap: 6 }}><strong>{nome}</strong>{admin && <span className="selo selo-atencao"><Crown size={11} style={{ verticalAlign: -1 }} /> Admin</span>}</div>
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
    </header>
  )
}
