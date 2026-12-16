-- =============================================================================
-- 0447 — Chamar em outra sala (AP225, OC-00055) e quem desmarcou (AP227,
-- OC-00053). Decisões do dono, 16/12/2026.
--
-- 1) QUEM DESMARCOU. O cancelamento gravava só `status = 'cancelled'`. Agora
--    guarda a origem (paciente, clínica ou comercial — OBRIGATÓRIA), um motivo
--    opcional, quem cancelou e quando.
--    ⚠️ A obrigatoriedade mora no BANCO, num gatilho `security invoker`: ele
--    só cobra a origem de quem cancela pela API (`current_user =
--    'authenticated'`). As funções do banco que cancelam sozinhas
--    (`transfer_client`, `update_attendance` na desistência) são `security
--    definer` e passam — conferido em 16/12/2026, varrendo a versão mais nova
--    de toda função que grava `status = 'cancelled'` em `appointments`.
--    Ao criar função NOVA que cancele agendamento: ou ela é `security
--    definer`, ou grava a origem.
--    Voltar o agendamento de "cancelado" para outra situação apaga a origem.
--
-- 2) CHAMAR EM OUTRA SALA. O banco já sabia chamar numa sala escolhida
--    (`call_attendance_with_room`, 0424); a tela só oferecia isso ao
--    agendamento SEM sala. `rooms_for_call` diz, para quem pode chamar, a
--    situação de cada sala ativa da unidade: livre, em atendimento (ROOM_BUSY)
--    ou reservada por outro agendamento no mesmo horário (o gatilho
--    `check_appointment_conflict` recusaria: ROOM_TIME_CONFLICT). A régua de
--    "reservada" é a do gatilho (0424): urgência, emergência e encaixe passam.
--    Lê com permissão do banco porque o dentista não enxerga os agendamentos
--    dos outros pela regra da tabela.
-- =============================================================================

-- 1) Quem desmarcou --------------------------------------------------------------
alter table public.appointments
  add column if not exists cancel_origin text,
  add column if not exists cancel_note text,
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_by uuid references public.profiles (id) on delete set null;

do $$
begin
  alter table public.appointments
    add constraint appointments_cancel_origin_check
    check (cancel_origin is null or cancel_origin in ('paciente', 'clinica', 'comercial'));
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.appointments
    add constraint appointments_cancel_note_len
    check (cancel_note is null or char_length(cancel_note) <= 500);
exception when duplicate_object then null;
end $$;

create or replace function public.appointments_cancel_origin_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.status::text = 'cancelled' and old.status::text is distinct from 'cancelled' then
    if current_user = 'authenticated' and new.cancel_origin is null then
      raise exception 'CANCEL_ORIGIN_REQUIRED';
    end if;
    new.cancel_note := nullif(btrim(coalesce(new.cancel_note, '')), '');
    new.cancelled_at := now();
    new.cancelled_by := coalesce(new.cancelled_by, (select auth.uid()));
  elsif new.status::text <> 'cancelled' and old.status::text = 'cancelled' then
    new.cancel_origin := null;
    new.cancel_note := null;
    new.cancelled_at := null;
    new.cancelled_by := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.appointments_cancel_origin_guard() from public, anon, authenticated;

drop trigger if exists appointments_cancel_origin_guard on public.appointments;
create trigger appointments_cancel_origin_guard
  before update on public.appointments
  for each row execute function public.appointments_cancel_origin_guard();

-- 2) A situação das salas ao chamar -------------------------------------------------
drop function if exists public.rooms_for_call(uuid);
create function public.rooms_for_call(p_appointment_id uuid)
returns table (room_id uuid, room_name text, situacao text, is_current boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_appt public.appointments%rowtype;
  v_user uuid := (select auth.uid());
  v_encaixe boolean;
begin
  if v_user is null then raise exception 'NOT_ALLOWED'; end if;
  select * into v_appt from public.appointments where id = p_appointment_id;
  if v_appt.id is null then raise exception 'APPOINTMENT_NOT_FOUND'; end if;
  -- A mesma régua de quem pode chamar em outra sala (call_attendance_with_room).
  if not (
    public.is_admin_master()
    or v_appt.provider_user_id = v_user
    or (
      v_appt.provider_user_id is null
      and public.has_role_in_clinic(
        v_appt.clinic_id,
        array['clinical_coordinator', 'dentist', 'commercial_consultant']::public.user_role[]
      )
    )
  ) then
    raise exception 'NOT_PROVIDER';
  end if;

  v_encaixe := v_appt.type::text in ('urgency', 'emergency') or coalesce(v_appt.is_fit_in, false);

  return query
  select r.id,
         r.name::text,
         case
           when exists (select 1 from public.appointments a
                         where a.room_id = r.id and a.id <> v_appt.id
                           and a.attendance = 'in_service') then 'em_atendimento'
           when not v_encaixe and exists (
                  select 1 from public.appointments a
                   where a.room_id = r.id and a.id <> v_appt.id
                     and a.status::text not in ('cancelled', 'no_show')
                     and not (a.type::text in ('urgency', 'emergency') or coalesce(a.is_fit_in, false))
                     and a.starts_at < v_appt.ends_at
                     and a.ends_at > v_appt.starts_at) then 'reservada'
           else 'livre'
         end,
         r.id = v_appt.room_id
    from public.clinic_rooms r
   where r.clinic_id = v_appt.clinic_id
     and r.is_active
     and r.deleted_at is null
   order by r.sort_order, r.name;
end;
$$;
revoke execute on function public.rooms_for_call(uuid) from public, anon, authenticated;
grant execute on function public.rooms_for_call(uuid) to authenticated;

-- Conferência (esperado: 4 · true · 1 · false):
-- select
--   (select count(*) from information_schema.columns
--     where table_schema = 'public' and table_name = 'appointments'
--       and column_name in ('cancel_origin', 'cancel_note', 'cancelled_at', 'cancelled_by')) as colunas,
--   exists (select 1 from pg_trigger where tgname = 'appointments_cancel_origin_guard') as trava,
--   (select count(*) from pg_proc where proname = 'rooms_for_call') as salas,
--   has_function_privilege('anon', 'public.rooms_for_call(uuid)', 'execute') as salas_sem_login;
