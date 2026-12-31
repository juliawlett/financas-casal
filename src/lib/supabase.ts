import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configurado = Boolean(url && key)

export const supabase = createClient(url ?? 'http://localhost', key ?? 'sem-chave')

/** Lança o erro do Supabase em português simples, ou devolve os dados. */
export function ok<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) {
    console.error('[supabase]', res.error)
    throw new Error(res.error.message)
  }
  return res.data as T
}
