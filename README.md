# Finanças do casal

Controle de gastos compartilhado: cada pessoa tem a própria conta, as duas veem a mesma casa.
Parcelas e despesas fixas são lançadas uma vez e aparecem sozinhas nos meses certos.

**Stack:** React 19 + TypeScript + Vite · Supabase (Postgres, Auth, RLS) · Vercel

## 1. Supabase (banco e login)

1. Crie uma conta em https://supabase.com e um projeto novo (região São Paulo).
2. Abra **SQL Editor → New query**, cole o conteúdo de `supabase/schema.sql` e rode.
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
3. Sua namorada cria a conta dela → **Tenho um código** → digita o código.
4. Cadastrem os cartões e as receitas, depois lancem os gastos.

## Como funciona

- **Tipos de gasto:** à vista (só no mês do vencimento), parcelada (N meses a partir da 1ª fatura),
  fixa (todo mês, até a data de *parar em*, se houver).
- **De quem:** pessoal ou casal. A parte de cada uma no casal é proporcional à renda do mês
  ou meio a meio (aba Casa).
- **Segurança:** cada casa tem no máximo 2 pessoas; ninguém lê ou grava dados de outra casa
  (testado em `supabase/schema.sql` com RLS).

## Estrutura

```
supabase/schema.sql     tabelas, RLS e funções (criar_lar, entrar_no_lar, novo_codigo_convite)
src/lib/mes.ts          regras do mês (parcelas, fixas, divisão) + mes.test.ts
src/pages/              Login, EntrarNaCasa, Casa (carrega os dados e as abas)
src/components/         Mes, FormDespesa, Receitas, Cartoes, Config
```

## Próximos passos

- Dívidas e ofertas mensais do Serasa (tabelas já existem)
- Próximos 12 meses e meta de renda
- Tetos por categoria (Transporte, Delivery) com alerta
- Importar os dados da planilha atual
