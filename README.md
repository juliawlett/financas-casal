# Finanças do casal

Controle de gastos compartilhado: cada pessoa tem a própria conta, as duas veem a mesma casa.
Parcelas e despesas fixas são lançadas uma vez e aparecem sozinhas nos meses certos.

**Stack:** React 19 + TypeScript + Vite · Supabase (Postgres, Auth, RLS) · Vercel

## 1. Supabase (banco e login)

1. Crie uma conta em https://supabase.com e um projeto novo (região São Paulo).
2. Abra **SQL Editor → New query** e rode, nesta ordem (cada arquivo uma vez):
   1. `supabase/schema.sql`
   2. `supabase/002_tetos_meta_dividas.sql`
   3. `supabase/003_admin_familia.sql`
   4. `supabase/004_inicio_controle.sql`
3. Em **Authentication → URL Configuration**, coloque em *Site URL* o endereço do app
   (no começo `http://localhost:5173`; depois o da Vercel).
4. Em **Project Settings → API**, copie a *Project URL* e a *anon public key*.

> A anon key pode ficar no front: quem protege os dados são as regras de RLS do `schema.sql`.
> Nunca use a `service_role` key no front.

## 2. Rodar local

```bash
npm install
cp .env.example .env   # no Windows: copy .env.example .env
# preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev            # http://localhost:5173
npm test               # testes da lógica dos meses
```

## 3. Publicar grátis na Vercel

1. Suba o projeto para o GitHub (`.env` já está no `.gitignore`).
2. Em https://vercel.com → **Add New → Project** → importe o repositório (preset Vite).
3. Em **Environment Variables**, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
4. Deploy. Atualize o *Site URL* do Supabase com o endereço gerado.

A cada `git push`, a Vercel publica de novo.

## Primeiro uso

1. Você cria sua conta e confirma o e-mail.
2. Escolhe **Criar casa** → aparece o código de convite na aba **Casa**.
3. A outra pessoa cria a conta dela → **Tenho um código** → digita o código e o próprio nome.
4. Cadastrem os cartões e as receitas, depois lancem os gastos.

## Importar os dados da planilha

Depois que as **duas** entrarem na casa, rode `supabase/importar_planilha.sql` no SQL Editor.
Ele cria os 6 cartões, 34 gastos, 5 receitas, 5 dívidas (com a oferta de dez/26) e os tetos
de Transporte e Delivery. Se o seu nome no app não começar com "Júlia", ajuste `v_nome_julia`
no topo do arquivo. Ele se recusa a rodar se a casa já tiver gastos, para não duplicar.

## Telas

- **Mês:** sobra da casa e de cada uma, tetos com alerta (80% e estourado), faturas por cartão,
  gastos por categoria e lista com editar/excluir. Filtro por pessoa mostra a parte de cada uma.
- **Planejamento:** 12 meses a partir de qualquer mês, meta de renda (reserva + folga),
  gráfico da sobra contra a meta, saldo acumulado e **simulador** de compra nova ou quitação de
  dívidas (nada é salvo).
- **Dívidas:** valor cheio, oferta do mês (histórico mês a mês, menor oferta, variação),
  desconto, status, "cabe na sobra?" e andamento. Gastos da categoria Dívidas podem ser
  vinculados a uma dívida e contam como já pago.
- **Receitas e Cartões:** listas compactas com criar/editar em janela. Cada cartão abre a fatura
  mês a mês (com "parcela x de n") e todos os lançamentos (valor, valor cheio, período, quanto falta).
- **Início do controle:** em Família → Casa. Meses antes não aparecem nem entram em sobra, metas
  ou alertas; o que vence depois (ex.: fatura de janeiro) conta no mês em que vence.
- **Visão geral (home):** saldo da casa com comprometimento da renda, divisão de responsabilidades,
  gestão de despesas com filtros (moradora, categoria, pagamento, vencimento, busca) e coluna com
  categorias, vencimentos, tetos e faturas.
- **Topo:** busca global, seletor de mês em lista, botão de lançar gasto (abre em janela), sino de alertas (tetos,
  limite do cartão, vencimentos em até 3 dias, meses no vermelho, ofertas a conferir) e menu da conta.
- **Minha conta:** nome, troca de e-mail e senha, tema (automático, claro ou escuro, salvo na conta).
- **Família:** nome da casa, membros, convite, divisão e tetos. Só a admin (quem criou a casa)
  altera; ela pode passar a admin para outra pessoa ou remover alguém.

## Como funciona

- **Tipos de gasto:** à vista (só no mês do vencimento), parcelada (N meses a partir da 1ª fatura),
  fixa (todo mês, até a data de *parar em*, se houver).
- **De quem:** pessoal ou casal. A parte de cada uma no casal é proporcional à renda do mês
  ou meio a meio (aba Casa).
- **Segurança:** cada casa tem no máximo 2 pessoas; ninguém lê ou grava dados de outra casa
  (testado em `supabase/schema.sql` com RLS).

## Estrutura

```
supabase/schema.sql                 tabelas, RLS e funções (criar_lar, entrar_no_lar, novo_codigo_convite)
supabase/002_tetos_meta_dividas.sql tetos, meta de renda, vínculo gasto ↔ dívida
supabase/003_admin_familia.sql      papel admin/membro e regras da família
supabase/004_inicio_controle.sql    mês de início do controle (meses antes não contam)
supabase/importar_planilha.sql      dados atuais da planilha
src/lib/mes.ts                      regras do mês, projeção, meta, tetos, dívidas (+ mes.test.ts)
src/pages/                          Login, EntrarNaCasa, Casa (carrega os dados e as abas)
src/components/                     Topo, Mes, FormDespesa, Planejamento, Dividas, Receitas, Cartoes, Conta, Familia
src/lib/tema.ts, alertas.ts          tema claro/escuro e alertas do sino
```

## Testes

```bash
npm test
```

Cobrem as regras dos meses (parcelas, fixas, divisão, pago até hoje), meta de renda, tetos,
dívidas e a renderização de cada tela.
