-- =============================================================================
-- 0441 — SUGERIR PPR+ NA AVALIAÇÃO (cockpit do Coordenador, etapa 2)
--
-- Pedido do dono (02/12/2026): "deve ter como sugerir também o PPR+, assim
-- como ortodontia". O Coordenador marca, na rodada aberta da avaliação ou da
-- reavaliação, que o paciente é um bom candidato ao programa de prevenção. O
-- Consultor vê a sugestão no cockpit da apresentação e a ficha mostra em
-- "Precisa de atenção", enquanto o cliente não participar.
--
-- Espelha a indicação de ortodontia (0333): colunas na rodada + uma função.
-- É só uma SUGESTÃO: não vende, não cobra, não avisa no sino e nunca impede o
-- envio ao Centro de Planejamento.
--
-- Idempotente. Não cria tabela (nada a prender na auditoria: a rodada já é
-- auditada). Não apaga nem altera dado existente.
-- =============================================================================

alter table public.clinical_evaluations
  add column if not exists ppr_suggested boolean not null default false,
  add column if not exists ppr_suggestion_note text,
  add column if not exists ppr_suggested_by uuid,
  add column if not exists ppr_suggested_at timestamptz;

-- A ligação com nome fixo: a rodada já tem outras ligações para `profiles`
-- (quem abriu, quem fechou, quem indicou ortodontia), e o app embute pelo nome.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'clinical_evaluations_ppr_suggested_by_fkey') then
    alter table public.clinical_evaluations
      add constraint clinical_evaluations_ppr_suggested_by_fkey
      foreign key (ppr_suggested_by) references public.profiles (id);
  end if;
end $$;

create index if not exists clinical_evaluations_ppr_suggested_idx
  on public.clinical_evaluations (client_id, ppr_suggested_at desc) where ppr_suggested;

-- -----------------------------------------------------------------------------
-- A porta: o Coordenador da unidade (ou o Admin) sugere ou desfaz, na rodada
-- aberta. Mesmas guardas da indicação de ortodontia, mais uma: quem já
-- participa do PPR+ não recebe sugestão (desfazer continua permitido).
-- -----------------------------------------------------------------------------
create or replace function public.set_evaluation_ppr_suggestion(
  p_client uuid,
  p_clinic uuid,
  p_suggested boolean,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_eval uuid;
  v_finalized timestamptz;
  v_sim boolean := coalesce(p_suggested, false);
begin
  if v_user is null then raise exception 'NOT_ALLOWED'; end if;
  if not (public.is_admin_master()
          or public.has_role_in_clinic(p_clinic, array['clinical_coordinator']::public.user_role[])) then
    raise exception 'NOT_ALLOWED';
  end if;
  if not exists (select 1 from public.clients c where c.id = p_client
                   and (c.clinic_id = p_clinic
                        or exists (select 1 from public.client_shares s
                                    where s.client_id = c.id and s.clinic_id = p_clinic and s.ended_at is null))) then
    raise exception 'CLIENT_NOT_IN_CLINIC';
  end if;

  -- Já participa (adesão viva: aguardando ativação, ativa ou suspensa).
  if v_sim and exists (
    select 1
      from public.ppr_beneficiaries b
      join public.ppr_memberships m on m.id = b.membership_id
     where b.client_id = p_client
       and b.left_at is null
       and m.status <> 'cancelado'
  ) then
    raise exception 'PPR_ALREADY_MEMBER';
  end if;

  v_eval := public.ensure_open_evaluation(p_client, p_clinic);
  if v_eval is null then raise exception 'EVALUATION_NOT_FOUND'; end if;
  select diagnosis_finalized_at into v_finalized from public.clinical_evaluations where id = v_eval;
  if v_finalized is not null then raise exception 'EVALUATION_LOCKED'; end if;

  update public.clinical_evaluations set
    ppr_suggested = v_sim,
    ppr_suggestion_note = case when v_sim then nullif(btrim(p_note), '') else null end,
    ppr_suggested_by = case when v_sim then v_user else null end,
    ppr_suggested_at = case when v_sim then now() else null end
  where id = v_eval;
  return v_eval;
end;
$$;
revoke execute on function public.set_evaluation_ppr_suggestion(uuid, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.set_evaluation_ppr_suggestion(uuid, uuid, boolean, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Conferência (só contagens — nenhum dado pessoal). Esperado: 4 · 1 · 1 · false
-- -----------------------------------------------------------------------------
select
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'clinical_evaluations'
      and column_name in ('ppr_suggested','ppr_suggestion_note','ppr_suggested_by','ppr_suggested_at')) as colunas_na_rodada,
  (select count(*) from pg_constraint
    where conname = 'clinical_evaluations_ppr_suggested_by_fkey') as ligacao_com_nome,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'set_evaluation_ppr_suggestion') as funcao_nova,
  has_function_privilege('anon', 'public.set_evaluation_ppr_suggestion(uuid, uuid, boolean, text)', 'execute') as sem_login_executa;
