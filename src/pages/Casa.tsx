import { useCallback, useEffect, useMemo, useState } from 'react'
import { ok, supabase } from '../lib/supabase'
import type { Cartao, Despesa, Divida, Lar, Membro, OfertaDivida, Receita, Teto } from '../lib/tipos'
import { idx, mesAtual } from '../lib/mes'
import { gerarAlertas } from '../lib/alertas'
import { useTema } from '../lib/tema'
import Topo from '../components/Topo'
import Modal from '../components/Modal'
import FormDespesa from '../components/FormDespesa'
import Mes from '../components/Mes'
import Planejamento from '../components/Planejamento'
import Dividas from '../components/Dividas'
import Receitas from '../components/Receitas'
import Cartoes from '../components/Cartoes'
import Conta from '../components/Conta'
import Familia from '../components/Familia'

export interface Dados {
  lar: Lar
  membros: Membro[]
  cartoes: Cartao[]
  despesas: Despesa[]
  receitas: Receita[]
  dividas: Divida[]
  ofertas: OfertaDivida[]
  tetos: Teto[]
}

const ABAS = [
  { id: 'mes', rotulo: 'Visão geral' },
  { id: 'planejamento', rotulo: 'Metas' },
  { id: 'dividas', rotulo: 'Dívidas' },
  { id: 'receitas', rotulo: 'Receitas' },
  { id: 'cartoes', rotulo: 'Cartões' },
]
const TODAS = [...ABAS.map(a => a.id), 'conta', 'familia']

const numeros = <T extends object>(linhas: T[], campos: (keyof T)[]): T[] =>
  linhas.map(l => {
    const c = { ...l }
    for (const k of campos) if (c[k] != null) (c[k] as unknown) = Number(c[k])
    return c
  })

export default function Casa({ larId, userId, email }: { larId: string; userId: string; email: string }) {
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState('')
  const [aba, setAba] = useState<string>(() => {
    try { const a = localStorage.getItem('aba'); return a && TODAS.includes(a) ? a : 'mes' } catch { return 'mes' }
  })
  const [mes, setMes] = useState(mesAtual())
  const [form, setForm] = useState<{ editando: Despesa | null } | null>(null)
  const [busca, setBusca] = useState('')
  const { tema, setTema } = useTema()

  const irPara = (a: string) => {
    setAba(a)
    window.scrollTo({ top: 0 })
    try { localStorage.setItem('aba', a) } catch { /* sem armazenamento */ }
  }

  const carregar = useCallback(async () => {
    try {
      const [lar, membros, cartoes, despesas, receitas, dividas, ofertas, tetos] = await Promise.all([
        supabase.from('lares').select('id, nome, codigo_convite, divisao, reserva_mensal, folga_mensal, inicio_controle').eq('id', larId).single(),
        supabase.from('membros').select('user_id, nome, papel').order('criado_em'),
        supabase.from('cartoes').select('id, nome, dono_id, limite, dia_vencimento, ativo').order('nome'),
        supabase.from('despesas').select('id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, parar_em, categoria, divida_id').order('inicio'),
        supabase.from('receitas').select('id, descricao, valor, pessoa_id, tipo, inicio, parar_em').order('inicio'),
        supabase.from('dividas').select('id, pessoa_id, nome, valor_cheio, status, no_serasa, observacao').order('criado_em'),
        supabase.from('ofertas_divida').select('id, divida_id, mes, valor, vale_ate').order('mes'),
        supabase.from('tetos').select('id, categoria, pessoa_id, valor').order('categoria'),
      ])
      setDados({
        lar: numeros([ok(lar) as Lar], ['reserva_mensal', 'folga_mensal'])[0],
        membros: ok(membros) as Membro[],
        cartoes: numeros(ok(cartoes) as Cartao[], ['limite']),
        despesas: numeros(ok(despesas) as Despesa[], ['valor']),
        receitas: numeros(ok(receitas) as Receita[], ['valor']),
        dividas: numeros(ok(dividas) as Divida[], ['valor_cheio']),
        ofertas: numeros(ok(ofertas) as OfertaDivida[], ['valor']),
        tetos: numeros(ok(tetos) as Teto[], ['valor']),
      })
      setErro('')
    } catch (e) {
      setErro((e as Error).message)
    }
  }, [larId])

  useEffect(() => { carregar() }, [carregar])

  // Atualiza quando a outra pessoa lança algo (ao voltar para a aba do navegador)
  useEffect(() => {
    const aoVoltar = () => document.visibilityState === 'visible' && carregar()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => document.removeEventListener('visibilitychange', aoVoltar)
  }, [carregar])

  const alertas = useMemo(() => (dados ? gerarAlertas(dados) : []), [dados])
  const inicioCtrl = dados ? idx(dados.lar.inicio_controle) : 0

  // Nunca mostra mês anterior ao início do controle
  useEffect(() => { if (dados && mes < inicioCtrl) setMes(inicioCtrl) }, [dados, mes, inicioCtrl])
  const fecharForm = useCallback(() => setForm(null), [])

  if (erro) {
    return (
      <main className="centro">
        <div className="card estreito pilha">
          <p className="erro">{erro}</p>
          {/tetos|reserva_mensal|divida_id/.test(erro) && <p className="suave">Falta rodar a migração <code>supabase/002_tetos_meta_dividas.sql</code> no SQL Editor.</p>}
          {/inicio_controle/.test(erro) && <p className="suave">Falta rodar a migração <code>supabase/004_inicio_controle.sql</code> no SQL Editor.</p>}
          {/papel/.test(erro) && <p className="suave">Falta rodar a migração <code>supabase/003_admin_familia.sql</code> no SQL Editor.</p>}
          <button onClick={carregar}>Tentar de novo</button>
        </div>
      </main>
    )
  }
  if (!dados) return <main className="centro"><p className="suave">Carregando…</p></main>

  const eu = dados.membros.find(m => m.user_id === userId)
  const admin = eu?.papel === 'admin'

  return (
    <div className="app">
      <Topo
        nomeCasa={dados.lar.nome}
        abas={ABAS}
        aba={aba}
        irPara={irPara}
        mes={aba === 'mes' ? Math.max(mes, inicioCtrl) : null}
        minMes={inicioCtrl}
        setMes={setMes}
        aoLancar={() => setForm({ editando: null })}
        busca={busca}
        setBusca={setBusca}
        alertas={alertas}
        membros={dados.membros}
        userId={userId}
        email={email}
        admin={admin}
        tema={tema}
        setTema={setTema}
      />
      <main className="conteudo">
        {aba === 'mes' && <Mes dados={dados} userId={userId} mes={Math.max(mes, inicioCtrl)} busca={busca} setBusca={setBusca} recarregar={carregar} aoLancar={() => setForm({ editando: null })} aoEditar={d => setForm({ editando: d })} />}
        {aba === 'planejamento' && <Planejamento dados={dados} userId={userId} recarregar={carregar} />}
        {aba === 'dividas' && <Dividas dados={dados} recarregar={carregar} />}
        {aba === 'receitas' && <Receitas dados={dados} recarregar={carregar} mes={Math.max(mes, inicioCtrl)} minMes={inicioCtrl} setMes={setMes} />}
        {aba === 'cartoes' && <Cartoes dados={dados} recarregar={carregar} aoEditarDespesa={d => setForm({ editando: d })} mes={Math.max(mes, inicioCtrl)} minMes={inicioCtrl} setMes={setMes} />}
        {aba === 'conta' && <Conta dados={dados} userId={userId} email={email} tema={tema} setTema={setTema} recarregar={carregar} irPara={irPara} />}
        {aba === 'familia' && <Familia dados={dados} userId={userId} admin={admin} recarregar={carregar} irPara={irPara} />}
      </main>

      {form && (
        <Modal titulo={form.editando ? 'Editar gasto' : 'Lançar gasto'} aoFechar={fecharForm}>
          <FormDespesa
            key={form.editando?.id ?? 'novo'}
            dados={dados}
            userId={userId}
            editando={form.editando}
            aoSalvar={() => { setForm(null); carregar() }}
            aoCancelar={fecharForm}
          />
        </Modal>
      )}
    </div>
  )
}
