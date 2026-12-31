const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 })

export const reais = (v: number) => brl.format(v)
export const porcento = (v: number) => pct.format(v)
export const hojeISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
/** Aceita "1.234,56", "1234,56" ou "1234.56". */
export const lerValor = (texto: string): number => {
  const t = texto.trim().replace(/\s|R\$/g, '')
  const n = t.includes(',') ? Number(t.replace(/\./g, '').replace(',', '.')) : Number(t)
  return Number.isFinite(n) ? n : NaN
}
