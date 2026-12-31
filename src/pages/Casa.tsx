import { useCallback, useEffect, useState } from 'react'
import { ok, supabase } from '../lib/supabase'
import type { Cartao, Despesa, Lar, Membro, Receita } from '../lib/tipos'
import Mes from '../components/Mes'
import Receitas from '../components/Receitas'
import Cartoes from '../components/Cartoes'
import Config from '../components/Config'

export interface Dados {
  lar: Lar
  membros: Membro[]
  cartoes: Cartao[]
  despesas: Despesa[]
  receitas: Receita[]
}

const ABAS = [
  { id: 'mes', rotulo: 'Mês' },
  { id: 'receitas', rotulo: 'Receitas' },
  { id: 'cartoes', rotulo: 'Cartões' },
  { id: 'casa', rotulo: 'Casa' },
] as const
type Aba = (typeof ABAS)[number]['id']

const numeros = <T extends object>(linhas: T[], campos: (keyof T)[]): T[] =>
  linhas.map(l => {
    const c = { ...l }
    for (const k of campos) if (c[k] != null) (c[k] as unknown) = Number(c[k])
    return c
  })

export default function Casa({ larId, userId }: { larId: string; userId: string }) {
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState('')
  const [aba, setAba] = useState<Aba>('mes')

  const carregar = useCallback(async () => {
    try {
      const [lar, membros, cartoes, despesas, receitas] = await Promise.all([
        supabase.from('lares').select('id, nome, codigo_convite, divisao').eq('id', larId).single(),
        supabase.from('membros').select('user_id, nome').order('criado_em'),
        supabase.from('cartoes').select('id, nome, dono_id, limite, dia_vencimento, ativo').order('nome'),
        supabase.from('despesas').select('id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, parar_em, categoria').order('inicio'),
        supabase.from('receitas').select('id, descricao, valor, pessoa_id, tipo, inicio, parar_em').order('inicio'),
      ])
      setDados({
        lar: ok(lar) as Lar,
        membros: ok(membros) as Membro[],
        cartoes: numeros(ok(cartoes) as Cartao[], ['limite']),
        despesas: numeros(ok(despesas) as Despesa[], ['valor']),
        receitas: numeros(ok(receitas) as Receita[], ['valor']),
      })
      setErro('')
    } catch (e) {
      setErro((e as Error).message)
    }
  }, [larId])

  useEffect(() => { carregar() }, [carregar])

  // Atualiza sozinho quando a outra pessoa lança algo (ao voltar para a aba do navegador)
  useEffect(() => {
    const aoVoltar = () => document.visibilityState === 'visible' && carregar()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => document.removeEventListener('visibilitychange', aoVoltar)
  }, [carregar])

  if (erro) return <main className="centro"><div className="card estreito"><p className="erro">{erro}</p><button onClick={carregar}>Tentar de novo</button></div></main>
  if (!dados) return <main className="centro"><p className="suave">Carregando…</p></main>

  return (
    <div className="app">
      <header className="topo">
        <strong>{dados.lar.nome}</strong>
        <nav className="abas" aria-label="Seções">
          {ABAS.map(a => (
            <button key={a.id} className={aba === a.id ? 'ativo' : ''} aria-current={aba === a.id ? 'page' : undefined} onClick={() => setAba(a.id)}>{a.rotulo}</button>
          ))}
        </nav>
      </header>
      <main className="conteudo">
        {aba === 'mes' && <Mes dados={dados} userId={userId} recarregar={carregar} />}
        {aba === 'receitas' && <Receitas dados={dados} recarregar={carregar} />}
        {aba === 'cartoes' && <Cartoes dados={dados} recarregar={carregar} />}
        {aba === 'casa' && <Config dados={dados} userId={userId} recarregar={carregar} />}
      </main>
    </div>
  )
}
