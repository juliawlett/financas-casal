// Cor de cada categoria (variáveis --c1..--c10 do tema)
const MAPA: Record<string, string> = {
  'Moradia': 'var(--c1)',
  'Mercado': 'var(--c2)',
  'Contas da casa': 'var(--c3)',
  'Delivery e restaurantes': 'var(--c4)',
  'Pets': 'var(--c5)',
  'Transporte': 'var(--c6)',
  'Educação': 'var(--c7)',
  'Assinaturas': 'var(--c9)',
  'Dívidas': 'var(--negativo)',
  'Saúde': 'var(--c8)',
  'Lazer': 'var(--c4)',
  'Compras': 'var(--c7)',
  'Móveis e eletro': 'var(--c6)',
  'Outros': 'var(--c10)',
}
export const corCategoria = (c: string) => MAPA[c] ?? 'var(--c10)'

export const iniciais = (nome: string) =>
  nome.trim().split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('') || '?'
