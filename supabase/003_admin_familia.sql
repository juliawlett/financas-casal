-- =====================================================================
-- Migração 003 — papel de admin na família
-- Rode no SQL Editor depois da 002 (só uma vez).
-- Quem criou a casa vira admin. Só a admin muda as configurações da casa,
-- os tetos, o código de convite e os membros.
-- =====================================================================

alter table public.membros
  add column papel text not null default 'membro' check (papel in ('admin', 'membro'));

-- Quem entrou primeiro em cada casa vira admin
update public.membros m set papel = 'admin'
where m.criado_em = (select min(x.criado_em) from public.membros x where x.lar_id = m.lar_id);

create or replace function public.sou_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.membros where user_id = auth.uid() and papel = 'admin') $$;

-- Criar casa: quem cria é admin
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
  insert into public.membros (lar_id, user_id, nome, papel) values (v.id, auth.uid(), trim(p_meu_nome), 'admin');
  return v;
end $$;

-- Novo código: só admin
create or replace function public.novo_codigo_convite()
returns text language plpgsql security definer set search_path = public
as $$
declare c text := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
begin
  if not public.sou_admin() then raise exception 'Só a admin da casa pode gerar um código novo'; end if;
  update public.lares set codigo_convite = c where id = public.meu_lar();
  return c;
end $$;

-- Remover alguém da casa (não pode remover a si mesma)
create or replace function public.remover_membro(p_user uuid)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.sou_admin() then raise exception 'Só a admin da casa pode remover membros'; end if;
  if p_user = auth.uid() then raise exception 'Você não pode remover a si mesma. Passe a admin para outra pessoa antes.'; end if;
  delete from public.membros where user_id = p_user and lar_id = public.meu_lar();
  if not found then raise exception 'Essa pessoa não é da sua casa'; end if;
end $$;

-- Passar a admin para outra pessoa da casa
create or replace function public.tornar_admin(p_user uuid)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.sou_admin() then raise exception 'Só a admin da casa pode passar a admin'; end if;
  if not public.e_do_lar(p_user) then raise exception 'Essa pessoa não é da sua casa'; end if;
  update public.membros set papel = 'admin' where user_id = p_user;
  update public.membros set papel = 'membro' where user_id = auth.uid() and p_user <> auth.uid();
end $$;

-- Casa: só admin edita
drop policy lar_editar on public.lares;
create policy lar_editar on public.lares for update to authenticated
  using (id = public.meu_lar() and public.sou_admin())
  with check (id = public.meu_lar() and public.sou_admin());

-- Membros: cada uma muda só o próprio nome (papel só pelas funções)
revoke update on public.membros from authenticated;
grant update (nome) on public.membros to authenticated;

-- Tetos: todas veem, só admin muda
drop policy tetos_casa on public.tetos;
create policy tetos_ver on public.tetos for select to authenticated using (lar_id = public.meu_lar());
create policy tetos_admin_inserir on public.tetos for insert to authenticated
  with check (lar_id = public.meu_lar() and public.sou_admin() and (pessoa_id is null or public.e_do_lar(pessoa_id)));
create policy tetos_admin_editar on public.tetos for update to authenticated
  using (lar_id = public.meu_lar() and public.sou_admin())
  with check (lar_id = public.meu_lar() and public.sou_admin() and (pessoa_id is null or public.e_do_lar(pessoa_id)));
create policy tetos_admin_excluir on public.tetos for delete to authenticated
  using (lar_id = public.meu_lar() and public.sou_admin());

revoke execute on function public.sou_admin(), public.remover_membro(uuid), public.tornar_admin(uuid) from public, anon;
grant execute on function public.sou_admin(), public.remover_membro(uuid), public.tornar_admin(uuid) to authenticated;
