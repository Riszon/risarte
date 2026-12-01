-- =============================================================================
-- 0428 — VENDA DIRETA: DESMARCAR O TERMO É SÓ DO GERENTE, COM MOTIVO (D5, NO BANCO)
--
-- Decisão D5 (docs/comercial/VENDA-DIRETA-V3-PLANO.md §5): desfazer à mão o
-- termo assinado é só do Gerente (ou do Admin Master), com motivo escrito.
-- Na 0.478.0 a regra entrou no servidor do app; o banco ainda deixava QUEM
-- FECHA a venda (Recepção, SDR) desmarcar pela `direct_sale_close_step`.
--
-- O que muda:
--   1) `direct_sale_unmark_term(venda, motivo)`: confere Gerente/Admin e o
--      motivo (≥ 5 letras), desmarca pelo caminho de sempre e grava o motivo
--      na Auditoria — numa transação;
--   2) a trava `direct_sales_term_guard` (0415) ganha a outra mão: uma pessoa
--      logada só DESMARCA o termo por essa porta. Qualquer outro caminho
--      (`direct_sale_close_step(..., 'contract', false)`, update direto) é
--      recusado com MANAGER_REQUIRED. Sem usuário (rotinas, ensaios por SQL)
--      não muda nada.
--
-- Idempotente. Nada apaga dado.
-- =============================================================================

-- 2) A trava (a mesma da 0415, com o desmarcar somado) ---------------------------
create or replace function public.direct_sales_term_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.contract_signed
     and (tg_op = 'INSERT' or not coalesce(old.contract_signed, false))
     and (select auth.uid()) is not null
     and coalesce(new.final_cents, 0) > 0
     and not (
       coalesce(new.contract_signed_source, '') = 'assinatura_digital'
       or (coalesce(new.contract_signed_source, '') = 'papel'
           and coalesce(btrim(new.contract_paper_path), '') <> '')
     ) then
    raise exception 'PAPER_REQUIRED';
  end if;
  -- 0428 (D5): pessoa logada desmarca o termo SÓ pela porta do Gerente, que
  -- marca a transação antes (o motivo já está gravado por ela).
  if tg_op = 'UPDATE'
     and not new.contract_signed and coalesce(old.contract_signed, false)
     and (select auth.uid()) is not null
     and coalesce(current_setting('risarte.desmarcar_termo', true), '') <> new.id::text then
    raise exception 'MANAGER_REQUIRED';
  end if;
  -- Desmarcar apaga a origem (a próxima marcação diz de novo de onde veio).
  if not new.contract_signed and coalesce(old.contract_signed, false) then
    new.contract_signed_source := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.direct_sales_term_guard() from public, anon, authenticated;

drop trigger if exists direct_sales_term_guard on public.direct_sales;
create trigger direct_sales_term_guard
  before insert or update of contract_signed, contract_signed_source, contract_paper_path
  on public.direct_sales
  for each row execute function public.direct_sales_term_guard();

-- 1) A porta do Gerente ---------------------------------------------------------
create or replace function public.direct_sale_unmark_term(p_sale_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_sale public.direct_sales%rowtype;
  v_motivo text := btrim(coalesce(p_reason, ''));
  v_res jsonb;
begin
  if v_uid is null then raise exception 'NOT_ALLOWED'; end if;
  select * into v_sale from public.direct_sales where id = p_sale_id for update;
  if v_sale.id is null then raise exception 'NOT_FOUND'; end if;
  if not (public.is_admin_master()
          or public.has_role_in_clinic(v_sale.clinic_id, array['unit_manager']::public.user_role[])) then
    raise exception 'MANAGER_REQUIRED';
  end if;
  if char_length(v_motivo) < 5 then raise exception 'REASON_REQUIRED'; end if;
  if not coalesce(v_sale.contract_signed, false) then raise exception 'NOT_SIGNED'; end if;

  -- Libera a trava SÓ para esta venda, nesta transação.
  perform set_config('risarte.desmarcar_termo', p_sale_id::text, true);
  v_res := public.direct_sale_close_step(p_sale_id, 'contract', false);
  perform set_config('risarte.desmarcar_termo', '', true);

  insert into public.audit_logs (user_id, clinic_id, action, entity_type, entity_id, details)
  values (v_uid, v_sale.clinic_id, 'update', 'direct_sale_term_unmarked', p_sale_id::text,
          jsonb_build_object('motivo', left(v_motivo, 300),
                             'origem_anterior', v_sale.contract_signed_source));
  return v_res;
end;
$$;
revoke execute on function public.direct_sale_unmark_term(uuid, text) from public, anon, authenticated;
grant execute on function public.direct_sale_unmark_term(uuid, text) to authenticated;

notify pgrst, 'reload schema';

-- Conferência (rodar depois; esperado: true · 1 · false):
-- select
--   position('MANAGER_REQUIRED' in pg_get_functiondef('public.direct_sales_term_guard()'::regprocedure)) > 0 as trava,
--   (select count(*) from pg_proc where proname = 'direct_sale_unmark_term') as porta,
--   has_function_privilege('anon', 'public.direct_sale_unmark_term(uuid, text)', 'execute') as porta_sem_login;
