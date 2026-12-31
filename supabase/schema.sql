-- =====================================================================
-- Finanças do casal — schema do Supabase
-- Rode uma vez no SQL Editor do Supabase (Project > SQL Editor > New query).
-- Modelo: cada pessoa pertence a uma "casa" (lar). Tudo é separado por lar
-- e protegido por RLS: ninguém vê dados de outra casa.
-- =====================================================================

-- ---------- Casa e membros ----------
create table public.lares (
  id uuid primary key default gen_random_uuid(),
  nome text not null default 'Nossa casa',
  codigo_convite text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  divisao text not null default 'proporcional'
    check (divisao in ('proporcional', 'meio_a_meio')),
  criado_em timestamptz not null default now()
);

create table public.membros (
  lar_id uuid not null references public.lares(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  criado_em timestamptz not null default now(),
  primary key (lar_id, user_id)
);

-- ---------- Funções de apoio para as regras de acesso ----------
-- security definer: leem membros sem cair na própria RLS (evita recursão).
create or replace function public.meu_lar()
returns uuid language sql stable security definer set search_path = public
as $$ select lar_id from public.membros where user_id = auth.uid() $$;

create or replace function public.e_do_lar(p_user uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (
  select 1 from public.membros where user_id = p_user and lar_id = public.meu_lar()
) $$;

-- ---------- Cartões ----------
create table public.cartoes (
  id uuid primary key default gen_random_uuid(),
  lar_id uuid not null default public.meu_lar() references public.lares(id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  dono_id uuid references auth.users(id) on delete set null,
  limite numeric(12,2) check (limite is null or limite >= 0),
  dia_vencimento smallint check (dia_vencimento between 1 and 31),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create or replace function public.cartao_do_lar(p_cartao uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (
  select 1 from public.cartoes where id = p_cartao and lar_id = public.meu_lar()
) $$;

-- ---------- Despesas ----------
-- tipo: avista (um mês), parcelada (N meses a partir de inicio), fixa (todo mês até parar_em)
-- de_quem: casal (dividido pela regra da casa) ou pessoal (de pessoa_id)
-- cartao_id nulo = Pix, débito ou boleto
create table public.despesas (
  id uuid primary key default gen_random_uuid(),
  lar_id uuid not null default public.meu_lar() references public.lares(id) on delete cascade,
  descricao text not null check (length(trim(descricao)) > 0),
  valor numeric(12,2) not null check (valor <> 0),
  de_quem text not null check (de_quem in ('casal', 'pessoal')),
  pessoa_id uuid references auth.users(id) on delete set null,
  cartao_id uuid references public.cartoes(id) on delete set null,
  tipo text not null check (tipo in ('avista', 'parcelada', 'fixa')),
  inicio date not null,
  parcelas smallint check (parcelas between 1 and 120),
  parar_em date,
  categoria text not null default 'Outros',
  criado_por uuid default auth.uid() references auth.users(id) on delete set null,
  criado_em timestamptz not null default now(),
  constraint parcelada_tem_parcelas check (tipo <> 'parcelada' or parcelas is not null),
  constraint pessoal_tem_pessoa check (de_quem <> 'pessoal' or pessoa_id is not null),
  constraint parar_depois_do_inicio check (parar_em is null or parar_em >= inicio)
);

-- ---------- Receitas ----------
create table public.receitas (
  id uuid primary key default gen_random_uuid(),
  lar_id uuid not null default public.meu_lar() references public.lares(id) on delete cascade,
  descricao text not null check (length(trim(descricao)) > 0),
  valor numeric(12,2) not null check (valor > 0),
  pessoa_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('fixa', 'avulsa')),
  inicio date not null,
  parar_em date,
  criado_em timestamptz not null default now(),
  constraint receita_parar_depois_do_inicio check (parar_em is null or parar_em >= inicio)
);

-- ---------- Dívidas e ofertas mensais (Serasa) ----------
create table public.dividas (
  id uuid primary key default gen_random_uuid(),
  lar_id uuid not null default public.meu_lar() references public.lares(id) on delete cascade,
  pessoa_id uuid not null references auth.users(id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  valor_cheio numeric(12,2) not null check (valor_cheio > 0),
  status text not null default 'avaliar'
    check (status in ('avaliar', 'esperar_desconto', 'negociando', 'acordo_fechado', 'quitada')),
  no_serasa boolean not null default true,
  observacao text,
  criado_em timestamptz not null default now()
);

create or replace function public.divida_do_lar(p_divida uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (
  select 1 from public.dividas where id = p_divida and lar_id = public.meu_lar()
) $$;

create table public.ofertas_divida (
  id uuid primary key default gen_random_uuid(),
  lar_id uuid not null default public.meu_lar() references public.lares(id) on delete cascade,
  divida_id uuid not null references public.dividas(id) on delete cascade,
  mes date not null check (extract(day from mes) = 1),
  valor numeric(12,2) not null check (valor > 0),
  vale_ate date,
  criado_em timestamptz not null default now(),
  unique (divida_id, mes)
);

-- ---------- Índices ----------
create index on public.cartoes (lar_id);
create index on public.despesas (lar_id, inicio);
create index on public.receitas (lar_id, inicio);
create index on public.dividas (lar_id);
create index on public.ofertas_divida (divida_id, mes);

-- ---------- RLS ----------
alter table public.lares          enable row level security;
alter table public.membros        enable row level security;
alter table public.cartoes        enable row level security;
alter table public.despesas       enable row level security;
alter table public.receitas       enable row level security;
alter table public.dividas        enable row level security;
alter table public.ofertas_divida enable row level security;

-- Casa: só vê e edita a própria. Criar e entrar só pelas funções abaixo.
create policy lar_ver    on public.lares for select to authenticated using (id = public.meu_lar());
create policy lar_editar on public.lares for update to authenticated
  using (id = public.meu_lar()) with check (id = public.meu_lar());

-- Membros: vê quem é da casa; edita só o próprio nome.
create policy membros_ver on public.membros for select to authenticated using (lar_id = public.meu_lar());
create policy membros_editar_proprio on public.membros for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and lar_id = public.meu_lar());

create policy cartoes_casa on public.cartoes for all to authenticated
  using (lar_id = public.meu_lar())
  with check (lar_id = public.meu_lar() and (dono_id is null or public.e_do_lar(dono_id)));

create policy despesas_casa on public.despesas for all to authenticated
  using (lar_id = public.meu_lar())
  with check (
    lar_id = public.meu_lar()
    and (pessoa_id is null or public.e_do_lar(pessoa_id))
    and (cartao_id is null or public.cartao_do_lar(cartao_id))
  );

create policy receitas_casa on public.receitas for all to authenticated
  using (lar_id = public.meu_lar())
  with check (lar_id = public.meu_lar() and public.e_do_lar(pessoa_id));

create policy dividas_casa on public.dividas for all to authenticated
  using (lar_id = public.meu_lar())
  with check (lar_id = public.meu_lar() and public.e_do_lar(pessoa_id));

create policy ofertas_casa on public.ofertas_divida for all to authenticated
  using (lar_id = public.meu_lar())
  with check (lar_id = public.meu_lar() and public.divida_do_lar(divida_id));

-- ---------- Criar casa / entrar com código ----------
create or replace function public.criar_lar(p_nome_lar text, p_meu_nome text)
returns public.lares language plpgsql security definer set search_path = public
as $$
declare v public.lares;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro'; end if;
  if exists (select 1 from public.membros where user_id = auth.uid()) then
    raise exception 'Você já participa de uma casa';
  end if;
  insert into public.lares (nome)
    values (coalesce(nullif(trim(p_nome_lar), ''), 'Nossa casa')) returning * into v;
  insert into public.membros (lar_id, user_id, nome) values (v.id, auth.uid(), trim(p_meu_nome));
  return v;
end $$;

create or replace function public.entrar_no_lar(p_codigo text, p_meu_nome text)
returns public.lares language plpgsql security definer set search_path = public
as $$
declare v public.lares;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro'; end if;
  if exists (select 1 from public.membros where user_id = auth.uid()) then
    raise exception 'Você já participa de uma casa';
  end if;
  select * into v from public.lares where codigo_convite = upper(trim(p_codigo));
  if v.id is null then raise exception 'Código de convite inválido'; end if;
  if (select count(*) from public.membros where lar_id = v.id) >= 2 then
    raise exception 'Essa casa já tem duas pessoas';
  end if;
  insert into public.membros (lar_id, user_id, nome) values (v.id, auth.uid(), trim(p_meu_nome));
  return v;
end $$;

create or replace function public.novo_codigo_convite()
returns text language plpgsql security definer set search_path = public
as $$
declare c text := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
begin
  if public.meu_lar() is null then raise exception 'Você não participa de uma casa'; end if;
  update public.lares set codigo_convite = c where id = public.meu_lar();
  return c;
end $$;

-- ---------- Permissões ----------
revoke all on all tables in schema public from anon;
revoke execute on function public.meu_lar(), public.e_do_lar(uuid), public.cartao_do_lar(uuid),
  public.divida_do_lar(uuid), public.criar_lar(text, text), public.entrar_no_lar(text, text),
  public.novo_codigo_convite() from public, anon;
grant execute on function public.meu_lar(), public.e_do_lar(uuid), public.cartao_do_lar(uuid),
  public.divida_do_lar(uuid), public.criar_lar(text, text), public.entrar_no_lar(text, text),
  public.novo_codigo_convite() to authenticated;
grant select, insert, update, delete on public.cartoes, public.despesas, public.receitas,
  public.dividas, public.ofertas_divida to authenticated;
grant select, update on public.lares, public.membros to authenticated;
