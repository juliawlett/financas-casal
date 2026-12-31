-- =====================================================================
-- Importa os dados da planilha (30/12/2026) para o sistema.
-- Rode UMA vez no SQL Editor, depois que as duas pessoas entraram na casa
-- e depois do schema.sql e da 002_tetos_meta_dividas.sql.
-- Ajuste abaixo o nome da Júlia, se no app estiver diferente.
-- =====================================================================
do $$
declare
  v_nome_julia text := 'Júlia';
  v_lar uuid; v_julia uuid; v_outra uuid; v_nome_outra text;
  v_cartao jsonb := '{}'::jsonb; v_id uuid; v_div uuid;
begin
  select lar_id, user_id into v_lar, v_julia from public.membros where nome ilike v_nome_julia || '%' limit 1;
  if v_julia is null then raise exception 'Não achei a pessoa "%" em membros. Ajuste v_nome_julia.', v_nome_julia; end if;
  select user_id, nome into v_outra, v_nome_outra from public.membros where lar_id = v_lar and user_id <> v_julia;
  if v_outra is null then raise exception 'A segunda pessoa ainda não entrou na casa. Rode depois que ela usar o código de convite.'; end if;
  if exists (select 1 from public.despesas where lar_id = v_lar) then
    raise exception 'A casa já tem gastos lançados. Para não duplicar, a importação foi cancelada.';
  end if;

  -- Cartões

  insert into public.cartoes (lar_id, nome, dono_id, limite, dia_vencimento) values (v_lar, 'Cartão Júlia Nubank', v_julia, null, 9) returning id into v_id;
  v_cartao := v_cartao || jsonb_build_object('Cartão Júlia Nubank', v_id);
  insert into public.cartoes (lar_id, nome, dono_id, limite, dia_vencimento) values (v_lar, 'Cartão Júlia Itaú 0707', v_julia, 1350, 10) returning id into v_id;
  v_cartao := v_cartao || jsonb_build_object('Cartão Júlia Itaú 0707', v_id);
  insert into public.cartoes (lar_id, nome, dono_id, limite, dia_vencimento) values (v_lar, 'Cartão Júlia Itaú 2929', v_julia, 400, null) returning id into v_id;
  v_cartao := v_cartao || jsonb_build_object('Cartão Júlia Itaú 2929', v_id);
  insert into public.cartoes (lar_id, nome, dono_id, limite, dia_vencimento) values (v_lar, 'Cartão Júlia Inter', v_julia, 150, null) returning id into v_id;
  v_cartao := v_cartao || jsonb_build_object('Cartão Júlia Inter', v_id);
  insert into public.cartoes (lar_id, nome, dono_id, limite, dia_vencimento) values (v_lar, 'Cartão Júlia PicPay', v_julia, 200, null) returning id into v_id;
  v_cartao := v_cartao || jsonb_build_object('Cartão Júlia PicPay', v_id);
  insert into public.cartoes (lar_id, nome, dono_id, limite, dia_vencimento) values (v_lar, 'Cartão do pai', null, null, 10) returning id into v_id;
  v_cartao := v_cartao || jsonb_build_object('Cartão do pai', v_id);

  -- Despesas
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Aluguel', 1300, 'casal', null, null, 'fixa', '2026-12-07', null, 'Moradia', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Energia (estimativa)', 550, 'casal', null, null, 'fixa', '2026-12-11', null, 'Contas da casa', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Mercado', 700, 'casal', null, null, 'fixa', '2026-12-05', null, 'Mercado', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Uber (22 viagens)', 294.49, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'avista', '2027-01-09', null, 'Transporte', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, '99 (4 corridas)', 52.08, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'avista', '2027-01-09', null, 'Transporte', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'iFood', 47.45, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'avista', '2027-01-09', null, 'Delivery e restaurantes', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, '99Food', 42.48, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'avista', '2027-01-09', null, 'Delivery e restaurantes', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Restaurantes e bares', 108.02, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'avista', '2027-01-09', null, 'Delivery e restaurantes', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Supermercado no cartão', 57.7, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'avista', '2027-01-09', null, 'Mercado', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Petz (fatura de janeiro)', 139.33, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'avista', '2027-01-09', null, 'Pets', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'ChatGPT, Deepresearchai e Google (com IOF)', 173.49, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'avista', '2027-01-09', null, 'Assinaturas', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Josianemazetto', 100, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'avista', '2027-01-09', null, 'Outros', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Luan Telas', 100, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'parcelada', '2027-01-09', 2, 'Compras', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Iugu Llsitescomia', 31.64, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'parcelada', '2026-10-09', 4, 'Outros', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Ajuste da fatura (encargos menos pagamento)', -17.4, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'avista', '2027-01-09', null, 'Outros', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Renegociação Nubank (parcelas 12 a 18)', 247.21, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'parcelada', '2027-02-09', 7, 'Dívidas', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Uber e 99 (estimativa)', 200, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'fixa', '2027-02-09', null, 'Transporte', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Delivery e restaurantes (estimativa)', 150, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'fixa', '2027-02-09', null, 'Delivery e restaurantes', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Claude', 110, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'fixa', '2027-02-09', null, 'Assinaturas', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Google', 23.99, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'fixa', '2027-02-09', null, 'Assinaturas', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Spotify Universitário', 15, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'fixa', '2027-02-09', null, 'Assinaturas', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Streaming', 15, 'pessoal', v_julia, null, 'fixa', '2027-01-10', null, 'Assinaturas', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Uber Itaú (fatura de janeiro, 11 corridas)', 147.89, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Itaú 0707')::uuid, 'avista', '2027-01-10', null, 'Transporte', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Compra parcelada no cartão do pai', 231, 'pessoal', v_julia, (v_cartao->>'Cartão do pai')::uuid, 'parcelada', '2026-06-10', 8, 'Outros', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Faculdade Júlia (R$ 370 se pagar atrasado)', 320, 'pessoal', v_julia, null, 'fixa', '2026-12-10', null, 'Educação', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, replace('Faculdade {outra} (R$ 210 com provas e adicionais)', '{outra}', v_nome_outra), 130, 'pessoal', v_outra, null, 'fixa', '2026-12-10', null, 'Educação', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Petlove, plano de saúde da gata (fatura de janeiro)', 22.8, 'pessoal', v_julia, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'avista', '2027-01-09', null, 'Pets', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Petlove, plano de saúde da gata', 22.8, 'casal', null, (v_cartao->>'Cartão Júlia Nubank')::uuid, 'fixa', '2027-02-09', null, 'Pets', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Gata: ração, areia e brinquedos (estimativa)', 200, 'casal', null, null, 'fixa', '2027-02-10', null, 'Pets', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Empréstimo parcelado', 174.03, 'pessoal', v_julia, null, 'parcelada', '2026-10-10', 8, 'Dívidas', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Gás (botijão, a cada 4 meses)', 150, 'casal', null, null, 'avista', '2027-01-15', null, 'Contas da casa', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Gás (botijão, a cada 4 meses)', 150, 'casal', null, null, 'avista', '2027-05-15', null, 'Contas da casa', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Gás (botijão, a cada 4 meses)', 150, 'casal', null, null, 'avista', '2027-09-15', null, 'Contas da casa', v_julia);
  insert into public.despesas (lar_id, descricao, valor, de_quem, pessoa_id, cartao_id, tipo, inicio, parcelas, categoria, criado_por) values (v_lar, 'Gás (botijão, a cada 4 meses)', 150, 'casal', null, null, 'avista', '2028-01-15', null, 'Contas da casa', v_julia);

  -- Receitas
  insert into public.receitas (lar_id, descricao, valor, pessoa_id, tipo, inicio, parar_em) values (v_lar, 'Salário Júlia', 3100, v_julia, 'fixa', '2026-12-05', '2027-01-31');
  insert into public.receitas (lar_id, descricao, valor, pessoa_id, tipo, inicio, parar_em) values (v_lar, replace('Salário {outra} janeiro (proporcional, cerca de 10 dias)', '{outra}', v_nome_outra), 583.33, v_outra, 'avulsa', '2027-01-05', null);
  insert into public.receitas (lar_id, descricao, valor, pessoa_id, tipo, inicio, parar_em) values (v_lar, replace('Salário {outra}', '{outra}', v_nome_outra), 1750, v_outra, 'fixa', '2027-02-05', null);
  insert into public.receitas (lar_id, descricao, valor, pessoa_id, tipo, inicio, parar_em) values (v_lar, 'Salário Júlia fevereiro (férias, estimativa)', 500, v_julia, 'avulsa', '2027-02-05', null);
  insert into public.receitas (lar_id, descricao, valor, pessoa_id, tipo, inicio, parar_em) values (v_lar, 'Salário Júlia', 3100, v_julia, 'fixa', '2027-03-05', null);

  -- Dívidas e ofertas de dezembro/2026
  insert into public.dividas (lar_id, pessoa_id, nome, valor_cheio) values (v_lar, v_outra, 'Claro', 277.35) returning id into v_div;
  insert into public.ofertas_divida (lar_id, divida_id, mes, valor) values (v_lar, v_div, '2026-12-01', 97.07);
  insert into public.dividas (lar_id, pessoa_id, nome, valor_cheio) values (v_lar, v_outra, 'Nubank', 790.45) returning id into v_div;
  insert into public.ofertas_divida (lar_id, divida_id, mes, valor) values (v_lar, v_div, '2026-12-01', 107.14);
  insert into public.dividas (lar_id, pessoa_id, nome, valor_cheio) values (v_lar, v_outra, 'Renner', 959.63) returning id into v_div;
  insert into public.ofertas_divida (lar_id, divida_id, mes, valor) values (v_lar, v_div, '2026-12-01', 136.32);
  insert into public.dividas (lar_id, pessoa_id, nome, valor_cheio) values (v_lar, v_julia, 'Mercado Livre (empréstimo)', 710.28) returning id into v_div;
  insert into public.ofertas_divida (lar_id, divida_id, mes, valor) values (v_lar, v_div, '2026-12-01', 497.2);
  insert into public.dividas (lar_id, pessoa_id, nome, valor_cheio) values (v_lar, v_julia, 'Mercado Pago (cartão de crédito)', 3575.02) returning id into v_div;
  insert into public.ofertas_divida (lar_id, divida_id, mes, valor) values (v_lar, v_div, '2026-12-01', 679.25);

  -- Tetos
  insert into public.tetos (lar_id, categoria, pessoa_id, valor) values (v_lar, 'Transporte', v_julia, 200);
  insert into public.tetos (lar_id, categoria, pessoa_id, valor) values (v_lar, 'Delivery e restaurantes', v_julia, 150);

  raise notice 'Importação concluída: 6 cartões, 34 gastos, 5 receitas, 5 dívidas.';
end $$;
