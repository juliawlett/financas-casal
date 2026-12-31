-- =====================================================================
-- Migração 002 — tetos por categoria, meta de renda e vínculo gasto ↔ dívida
-- Rode no SQL Editor depois do schema.sql (só uma vez).
-- =====================================================================

-- Meta de renda: quanto guardar e quanto deixar de folga por mês
alter table public.lares
  add column reserva_mensal numeric(12,2) not null default 300 check (reserva_mensal >= 0),
  add column folga_mensal   numeric(12,2) not null default 200 check (folga_mensal >= 0);

-- Gasto que paga uma dívida (acordo parcelado, por exemplo)
alter table public.despesas
  add column divida_id uuid references public.dividas(id) on delete set null;

drop policy despesas_casa on public.despesas;
create policy despesas_casa on public.despesas for all to authenticated
  using (lar_id = public.meu_lar())
  with check (
    lar_id = public.meu_lar()
    and (pessoa_id is null or public.e_do_lar(pessoa_id))
    and (cartao_id is null or public.cartao_do_lar(cartao_id))
    and (divida_id is null or public.divida_do_lar(divida_id))
  );

-- Teto mensal por categoria. pessoa_id nulo = vale para a casa inteira.
create table public.tetos (
  id uuid primary key default gen_random_uuid(),
  lar_id uuid not null default public.meu_lar() references public.lares(id) on delete cascade,
  categoria text not null,
  pessoa_id uuid references auth.users(id) on delete cascade,
  valor numeric(12,2) not null check (valor > 0),
  criado_em timestamptz not null default now(),
  unique nulls not distinct (lar_id, categoria, pessoa_id)
);

alter table public.tetos enable row level security;
create policy tetos_casa on public.tetos for all to authenticated
  using (lar_id = public.meu_lar())
  with check (lar_id = public.meu_lar() and (pessoa_id is null or public.e_do_lar(pessoa_id)));

revoke all on public.tetos from anon;
grant select, insert, update, delete on public.tetos to authenticated;
