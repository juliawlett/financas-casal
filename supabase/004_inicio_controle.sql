-- =====================================================================
-- Migração 004 — mês de início do controle
-- Meses antes desta data não contam em nada (sobra, metas, alertas).
-- A admin muda em Família → Casa.
-- =====================================================================

alter table public.lares
  add column inicio_controle date not null default (date_trunc('month', now())::date)
  check (extract(day from inicio_controle) = 1);
