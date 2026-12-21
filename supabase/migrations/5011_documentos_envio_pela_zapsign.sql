-- =============================================================================
-- 5011 — DOCUMENTOS, DOC6b2: O ENVIO PELA ZAPSIGN
-- =============================================================================
-- Planos: docs/documentos/DOC6b-PLANO.md (K1 a K14, aprovados em 20/12/2026)
-- e docs/documentos/DOC6b2-PLANO.md (L1 a L9, aprovados em 21/12/2026).
--
-- O que entra:
--   1. Os pacotes de assinatura ganham os públicos FRANQUEADO e PARCEIRO, a
--      origem "documento" (`doc_document`) e os tipos de quem assina
--      "franqueado" e "representante do parceiro". Paciente e empresa NÃO
--      mudam.
--   2. A porta `doc_signature_create_package`: confere no banco quem envia
--      (K13), o modelo publicado, o processo aberto (L6), a trava dos 10 dias
--      (K9), os campos do envio (K5), a qualificação (K4) e a vigência (L1).
--   3. Quem vê o pacote da franquia (K11): o SIGILO do documento, não a
--      permissão geral de assinaturas. Cancelar e reenviar (L9): quem gere a
--      franquia.
--   4. Assinado por todos (K8): `doc_signature_register_signed` (só a chave de
--      serviço, chamada pelo servidor depois de guardar o PDF) cria a versão
--      JÁ ACEITA, com a versão do modelo e o ASS-, e preenche as datas do
--      processo quando vazias (L2: o dia da última assinatura). Falha vira
--      aviso e a rotina de hora em hora tenta de novo (L5).
--   5. A parceria por parceiro (K10): FRA-12 com `subject_key` = 'supplier:<id>'.
--   6. Versão nova do modelo que exige assinatura (K12): o documento conta
--      como pendente; o contrato antigo continua no histórico.
--
-- ⚠️ Ao recriar `_doc_checklist_raw` ou `_doc_doc_state`, partir DESTA.
-- ⚠️ Ao recriar `signature_can_view_package`, `signature_cancel_package` ou
-- `signature_mark_notified` (core), levar o ramo dos públicos da franquia.
-- ⚠️ A lista de origens dos pacotes é recriada com TODAS as de hoje (o arquivo
-- 4017 a recria sem a venda direta; a 0415 a põe de volta).
--
-- Idempotente. Não apaga dado.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) OS PÚBLICOS, A ORIGEM E QUEM ASSINA
-- -----------------------------------------------------------------------------
alter table public.signature_packages drop constraint if exists signature_packages_audience_check;
alter table public.signature_packages add constraint signature_packages_audience_check
  check (audience in ('patient', 'company', 'franchisee', 'partner'));

alter table public.signature_packages drop constraint if exists signature_packages_origin_type_check;
alter table public.signature_packages add constraint signature_packages_origin_type_check
  check (origin_type in ('client', 'plan_negotiation', 'treatment_plan', 'company', 'company_document', 'commercial_lead',
                         'payment_renegotiation', 'direct_sale', 'doc_document'));

alter table public.signature_signers drop constraint if exists signature_signers_signer_type_check;
alter table public.signature_signers add constraint signature_signers_signer_type_check
  check (signer_type in ('client', 'legal_guardian', 'company_representative', 'witness', 'risarte_representative', 'other',
                         'franchisee', 'partner_representative'));

-- O que o envio da franquia guarda: a versão do modelo e a vigência (L1).
alter table public.signature_packages
  add column if not exists doc_template_version_id uuid references public.signature_template_versions (id);
alter table public.signature_packages
  add column if not exists doc_extra jsonb check (doc_extra is null or jsonb_typeof(doc_extra) = 'object');

-- A versão do documento que nasceu de uma assinatura (K8).
alter table public.doc_versions
  add column if not exists signature_package_id uuid references public.signature_packages (id);
alter table public.doc_versions
  add column if not exists template_version_id uuid references public.signature_template_versions (id);
create unique index if not exists doc_versions_one_per_package
  on public.doc_versions (signature_package_id) where signature_package_id is not null;

create index if not exists signature_packages_doc_origin_idx
  on public.signature_packages (origin_id) where origin_type = 'doc_document';

-- -----------------------------------------------------------------------------
-- 2) QUEM PODE (K11, K13, L9)
-- -----------------------------------------------------------------------------
-- Gere o documento da franquia: o processo dele (J12) ou, na parceria e no
-- documento da unidade ligada, a permissão da franquia no lugar do documento.
create or replace function public._doc_sig_can_manage(p_user uuid, p_document uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and exists (
    select 1 from public.doc_documents d
     where d.id = p_document
       and (
         (d.franchise_id is not null and public._doc_can_manage_franchise(p_user, d.franchise_id))
         or public._doc_user_can(p_user, 'acao.documentos.franquia', d.clinic_id)
         or exists (select 1 from public.doc_franchise_processes f
                     where f.clinic_id = d.clinic_id and f.closed_at is null
                       and public._doc_can_manage_franchise(p_user, f.id))
       ));
$$;

revoke execute on function public._doc_sig_can_manage(uuid, uuid) from public, anon, authenticated;

-- A pergunta que a tela faz sobre um pacote: posso cancelar, reenviar, enviar?
create or replace function public.doc_signature_can_manage_package(p_package_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.signature_packages p
     where p.id = p_package_id
       and p.audience in ('franchisee', 'partner')
       and p.origin_type = 'doc_document'
       and public._doc_sig_can_manage((select auth.uid()), p.origin_id));
$$;

revoke execute on function public.doc_signature_can_manage_package(uuid) from public, anon, authenticated;
grant execute on function public.doc_signature_can_manage_package(uuid) to authenticated;

-- Quem vê o pacote (K11): na franquia, o sigilo do documento; nos outros, a
-- regra de sempre (0340), sem mudar nada.
create or replace function public.signature_can_view_package(p_package_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.signature_packages p
     where p.id = p_package_id
       and case
             when p.audience in ('franchisee', 'partner') then
               p.origin_type = 'doc_document' and public.doc_can_view_document(p.origin_id)
             else
               (public.signature_can('acao.assinaturas.visualizar', p.clinic_id)
                or public.signature_can('acao.assinaturas.painel_rede', null))
               and public.signature_consultant_scope_ok(p.company_id, p.lead_id)
           end
  );
$$;

revoke execute on function public.signature_can_view_package(uuid) from public, anon, authenticated;
grant execute on function public.signature_can_view_package(uuid) to authenticated;

drop policy if exists "signature_packages_select" on public.signature_packages;
create policy "signature_packages_select" on public.signature_packages
  for select to authenticated
  using (
    case
      when audience in ('franchisee', 'partner') then
        origin_type = 'doc_document' and public.doc_can_view_document(origin_id)
      else
        (public.signature_can('acao.assinaturas.visualizar', clinic_id)
         or public.signature_can('acao.assinaturas.painel_rede', null))
        and public.signature_consultant_scope_ok(company_id, lead_id)
    end
  );

-- Cancelar (0344), com o ramo da franquia (L9).
create or replace function public.signature_cancel_package(p_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_pkg public.signature_packages;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;

  select * into v_pkg from public.signature_packages where id = p_id for update;
  if not found then
    raise exception 'PACKAGE_NOT_FOUND';
  end if;

  if v_pkg.audience in ('franchisee', 'partner') then
    if v_pkg.origin_type <> 'doc_document' or not public._doc_sig_can_manage(v_uid, v_pkg.origin_id) then
      raise exception 'NOT_ALLOWED';
    end if;
  elsif not public.signature_can('acao.assinaturas.cancelar', v_pkg.clinic_id)
     or not public.signature_consultant_scope_ok(v_pkg.company_id, v_pkg.lead_id) then
    raise exception 'NOT_ALLOWED';
  end if;

  if v_reason is null then
    raise exception 'REASON_REQUIRED';
  end if;
  if length(v_reason) > 500 then
    v_reason := left(v_reason, 500);
  end if;

  if v_pkg.status = 'signed' then
    raise exception 'PACKAGE_SIGNED';
  end if;
  if v_pkg.status = 'cancelled' then
    raise exception 'ALREADY_CANCELLED';
  end if;
  if v_pkg.status not in ('draft', 'sent', 'partially_signed') then
    raise exception 'NOT_CANCELLABLE';
  end if;

  update public.signature_packages
     set status = 'cancelled',
         cancel_reason = v_reason,
         cancelled_by = v_uid,
         cancelled_at = now()
   where id = p_id;

  insert into public.signature_events (package_id, event_type, actor_user_id, payload)
  values (p_id, 'action:cancel', v_uid, jsonb_build_object('from_status', v_pkg.status));

  return jsonb_build_object('id', p_id, 'number', v_pkg.number, 'status', 'cancelled');
end;
$$;

revoke execute on function public.signature_cancel_package(uuid, text) from public, anon, authenticated;
grant execute on function public.signature_cancel_package(uuid, text) to authenticated;

-- Reenviar (0344), com o ramo da franquia (L9).
create or replace function public.signature_mark_notified(
  p_package_id uuid,
  p_signer_ids uuid[],
  p_channel text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_pkg public.signature_packages;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into v_pkg from public.signature_packages where id = p_package_id;
  if not found then
    raise exception 'PACKAGE_NOT_FOUND';
  end if;
  if v_pkg.audience in ('franchisee', 'partner') then
    if v_pkg.origin_type <> 'doc_document' or not public._doc_sig_can_manage(v_uid, v_pkg.origin_id) then
      raise exception 'NOT_ALLOWED';
    end if;
  elsif not public.signature_can('acao.assinaturas.enviar', v_pkg.clinic_id)
     or not public.signature_consultant_scope_ok(v_pkg.company_id, v_pkg.lead_id) then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_pkg.status not in ('sent', 'partially_signed') then
    raise exception 'NOT_WAITING';
  end if;
  if p_channel is null or p_channel not in ('whatsapp_link', 'copy_link', 'sign_now', 'zapsign_email') then
    raise exception 'CHANNEL_INVALID';
  end if;

  update public.signature_signers
     set last_notified_at = now()
   where package_id = p_package_id
     and status in ('pending', 'link_opened')
     and (p_signer_ids is null or id = any (p_signer_ids));
  get diagnostics v_count = row_count;

  insert into public.signature_events (package_id, event_type, actor_user_id, payload)
  values (p_package_id, 'action:resend', v_uid,
          jsonb_build_object('channel', p_channel, 'signers', v_count,
                             'signer_ids', coalesce(to_jsonb(p_signer_ids), 'null'::jsonb)));

  return v_count;
end;
$$;

revoke execute on function public.signature_mark_notified(uuid, uuid[], text) from public, anon, authenticated;
grant execute on function public.signature_mark_notified(uuid, uuid[], text) to authenticated;

-- -----------------------------------------------------------------------------
-- 3) A QUALIFICAÇÃO QUE FALTA (K4) — espelho de `faltaNaQualificacao`
-- -----------------------------------------------------------------------------
create or replace function public._doc_qualification_gaps(p_process uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select array_remove(array[
    case when nullif(btrim(coalesce(f.document, '')), '') is null
         then case when f.party_kind = 'empresa' then 'CNPJ' else 'CPF' end end,
    case when nullif(btrim(coalesce(f.address_street, '')), '') is null
           or nullif(btrim(coalesce(f.address_city, '')), '') is null then 'endereço (rua e cidade)' end,
    case when f.party_kind = 'pessoa' and f.nationality is null then 'nacionalidade' end,
    case when f.party_kind = 'pessoa' and f.marital_status is null then 'estado civil' end,
    case when f.party_kind = 'pessoa' and f.profession is null then 'profissão' end,
    case when f.party_kind = 'pessoa' and f.rg is null then 'RG' end,
    case when f.party_kind = 'empresa' and f.rep_name is null then 'nome do representante legal' end,
    case when f.party_kind = 'empresa' and f.rep_cpf is null then 'CPF do representante legal' end,
    case when f.party_kind = 'empresa' and f.rep_role is null then 'cargo do representante legal' end
  ]::text[], null)
    from public.doc_franchise_processes f
   where f.id = p_process;
$$;

revoke execute on function public._doc_qualification_gaps(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4) A VERSÃO NOVA QUE EXIGE ASSINATURA (K12)
-- -----------------------------------------------------------------------------
-- Assinado na versão `p_template_version`: devolve o número da versão
-- PUBLICADA quando alguma versão depois da assinada (até a publicada) exige
-- nova assinatura; senão, nulo.
create or replace function public._doc_resign_needed_no(p_template_version uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select pub.version_no
    from public.signature_template_versions v1
    join public.signature_templates t on t.id = v1.template_id
    join public.signature_template_versions pub on pub.id = t.published_version_id
   where v1.id = p_template_version
     and pub.version_no > v1.version_no
     and exists (
       select 1 from public.signature_template_versions v2
        where v2.template_id = v1.template_id
          and v2.version_no > v1.version_no and v2.version_no <= pub.version_no
          and v2.requires_resign
          and v2.status in ('publicada', 'substituida'));
$$;

revoke execute on function public._doc_resign_needed_no(uuid) from public, anon, authenticated;

-- A situação de um documento firmado (5009), com a versão nova que exige
-- assinatura contando como pendente (K12). Partir DESTA ao recriar.
create or replace function public._doc_doc_state(p_document uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with d as (
    select d.id, d.current_version_id, cur.valid_until, cur.extra,
           (select max(x) from unnest(t.alert_days) x) as max_alert,
           exists (select 1 from public.doc_contract_closures cl where cl.version_id = cur.id) as fechado,
           (select v.id from public.doc_versions v
             where v.document_id = d.id and v.version_no > coalesce(cur.version_no, 0)
             order by v.version_no desc limit 1) as nv,
           public._doc_resign_needed_no(cur.template_version_id) as resign
      from public.doc_documents d
      join public.doc_types t on t.id = d.type_id
      left join public.doc_versions cur on cur.id = d.current_version_id
     where d.id = p_document
  )
  select case
    when d.id is null then 'pendente'
    when d.current_version_id is null or d.fechado then
      case
        when d.nv is not null and not exists (select 1 from public.doc_version_reviews r where r.version_id = d.nv) then 'em_conferencia'
        when exists (select 1 from public.doc_version_reviews r where r.version_id = d.nv and r.decision = 'devolvida') then 'devolvido'
        when d.fechado then 'encerrado'
        else 'pendente'
      end
    when d.resign is not null then 'pendente'
    when coalesce(d.extra ->> 'renovacao_automatica', '') = 'true' then 'em_dia'
    when d.valid_until is not null and d.valid_until < public.today_br() then 'vencido'
    when d.valid_until is not null and d.max_alert is not null
         and d.valid_until - public.today_br() <= d.max_alert then 'a_vencer'
    else 'em_dia'
  end
    from (select 1) one
    left join d on true;
$$;

revoke execute on function public._doc_doc_state(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5) O MODELO PUBLICADO DE UM TIPO, PARA O ENVIO
-- -----------------------------------------------------------------------------
create or replace function public.doc_signature_model(p_type_code text)
returns table (
  template_id uuid,
  template_code text,
  template_name text,
  audience text,
  type_id uuid,
  type_code text,
  type_name text,
  family text,
  validity_kind text,
  auth_level text,
  witness_count integer,
  risarte_signer_mode text,
  risarte_signer_role public.user_role,
  risarte_signer_user_id uuid,
  version_id uuid,
  version_no integer,
  body jsonb,
  send_fields jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.code, t.name, t.audience, dt.id, dt.code, dt.name, dt.family, dt.validity_kind,
         t.auth_level, t.witness_count, t.risarte_signer_mode, t.risarte_signer_role, t.risarte_signer_user_id,
         v.id, v.version_no, v.body, v.send_fields
    from public.signature_templates t
    join public.doc_types dt on dt.id = t.doc_type_id
    join public.signature_template_versions v on v.id = t.published_version_id and v.status = 'publicada'
   where t.source = 'doc_models' and t.is_active
     and dt.code = upper(btrim(p_type_code))
     and public._doc_models_can((select auth.uid()), 'acao.documentos.franquia');
$$;

revoke execute on function public.doc_signature_model(text) from public, anon, authenticated;
grant execute on function public.doc_signature_model(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 6) A PORTA DO ENVIO (K4, K5, K9, K13, L1, L6)
-- -----------------------------------------------------------------------------
-- Um processo (p_process) para os documentos do franqueado, OU um fornecedor
-- (p_supplier) e a franqueadora (p_clinic_id) para a parceria. Cria o
-- documento se ainda não existe e o pacote em RASCUNHO; o PDF e o envio à
-- ZapSign seguem pelo caminho de sempre (servidor).
create or replace function public.doc_signature_create_package(
  p_process uuid,
  p_supplier uuid,
  p_clinic_id uuid,
  p_template_version_id uuid,
  p_send_values jsonb,
  p_contract jsonb,
  p_auth_level text,
  p_auth_reason text,
  p_expires_at timestamptz,
  p_title text,
  p_rendered jsonb,
  p_signers jsonb,
  p_cover_data jsonb,
  p_issuer_cnpj text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_hoje date := public.today_br();
  v_ver public.signature_template_versions;
  v_tpl public.signature_templates;
  v_type public.doc_types;
  v_f public.doc_franchise_processes;
  v_clinic uuid;
  v_subject text;
  v_doc uuid;
  v_field jsonb;
  v_gaps text[];
  v_body text;
  v_extra jsonb := '{}'::jsonb;
  v_inicio date;
  v_fim date;
  v_aviso integer;
  v_renova boolean;
  v_open text;
  v_id uuid;
  v_number text;
  v_signer jsonb;
  v_audience text;
begin
  if v_uid is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if (p_process is null) = (p_supplier is null) then
    raise exception 'ORIGIN_INVALID';
  end if;

  select * into v_ver from public.signature_template_versions where id = p_template_version_id;
  if v_ver.id is null or v_ver.status <> 'publicada' then
    raise exception 'MODEL_NOT_PUBLISHED';
  end if;
  select * into v_tpl from public.signature_templates where id = v_ver.template_id;
  if v_tpl.source is distinct from 'doc_models' or not v_tpl.is_active or v_tpl.published_version_id <> v_ver.id then
    raise exception 'MODEL_NOT_PUBLISHED';
  end if;
  select * into v_type from public.doc_types where id = v_tpl.doc_type_id;
  v_audience := v_tpl.audience;
  v_body := v_ver.body::text;

  -- De onde é o documento.
  if p_process is not null then
    if v_audience <> 'franchisee' or v_type.owner_kind <> 'franqueado' then
      raise exception 'TYPE_NOT_FOR_FRANCHISE';
    end if;
    select * into v_f from public.doc_franchise_processes where id = p_process for update;
    if v_f.id is null then
      raise exception 'NOT_FOUND';
    end if;
    if not public._doc_can_manage_franchise(v_uid, p_process) then
      raise exception 'NOT_ALLOWED';
    end if;
    if v_f.closed_at is not null then
      raise exception 'CLOSED';
    end if;
    -- K9: pré-contrato e contrato só a partir da entrega da COF + 10 dias.
    if v_type.code in ('FRA-03', 'FRA-04') and not v_f.legacy then
      if v_f.cof_delivered_on is null then
        raise exception 'COF_REQUIRED';
      end if;
      if v_hoje < v_f.cof_delivered_on + 10 then
        raise exception 'COF_10_DAYS:%', to_char(v_f.cof_delivered_on + 10, 'YYYY-MM-DD');
      end if;
    end if;
    -- K4: a qualificação, quando o texto a usa.
    if v_body ~ '\{\{\s*franqueado_(qualificacao|endereco|representante|representante_cpf)\s*\}\}' then
      v_gaps := public._doc_qualification_gaps(p_process);
      if coalesce(array_length(v_gaps, 1), 0) > 0 then
        raise exception 'QUALIFICATION_INCOMPLETE:%', array_to_string(v_gaps, ', ');
      end if;
    end if;
    v_clinic := coalesce(v_f.clinic_id, v_f.franchisor_clinic_id);
    v_subject := case when v_f.clinic_id is null then 'franchise:' || p_process::text end;
  else
    if v_audience <> 'partner' or v_type.code <> 'FRA-12' then
      raise exception 'TYPE_NOT_FOR_PARTNER';
    end if;
    if not exists (select 1 from public.suppliers s where s.id = p_supplier and s.active) then
      raise exception 'SUPPLIER_NOT_FOUND';
    end if;
    if not exists (select 1 from public.clinics c where c.id = p_clinic_id and c.type = 'franchisor') then
      raise exception 'CLINIC_NOT_FOUND';
    end if;
    if not public._doc_user_can(v_uid, 'acao.documentos.franquia', p_clinic_id) then
      raise exception 'NOT_ALLOWED';
    end if;
    v_clinic := p_clinic_id;
    v_subject := 'supplier:' || p_supplier::text;
  end if;

  -- K5: nenhum campo do envio vazio.
  for v_field in select * from jsonb_array_elements(v_ver.send_fields) loop
    if nullif(btrim(coalesce(p_send_values ->> (v_field ->> 'key'), '')), '') is null then
      raise exception 'SEND_FIELD_MISSING:%', coalesce(v_field ->> 'label', v_field ->> 'key');
    end if;
  end loop;

  -- L1: a vigência dos contratos (início obrigatório; fim opcional).
  if v_type.code in ('FRA-04', 'FRA-12') then
    begin
      v_inicio := nullif(p_contract ->> 'inicio', '')::date;
      v_fim := nullif(p_contract ->> 'fim', '')::date;
      v_aviso := nullif(p_contract ->> 'aviso_previo_dias', '')::integer;
    exception when others then
      raise exception 'CONTRACT_INVALID';
    end;
    v_renova := coalesce((p_contract ->> 'renovacao_automatica')::boolean, false);
    if v_inicio is null then
      raise exception 'CONTRACT_START_REQUIRED';
    end if;
    if v_fim is not null and v_fim < v_inicio then
      raise exception 'CONTRACT_INVALID';
    end if;
    if v_renova and v_fim is null then
      raise exception 'CONTRACT_INVALID';
    end if;
    if v_aviso is not null and (not v_renova or v_aviso < 0 or v_aviso > 3650) then
      raise exception 'CONTRACT_INVALID';
    end if;
    v_extra := jsonb_build_object('inicio', to_char(v_inicio, 'YYYY-MM-DD'));
    if v_fim is not null then
      v_extra := v_extra || jsonb_build_object('fim', to_char(v_fim, 'YYYY-MM-DD'));
    end if;
    if v_renova then
      v_extra := v_extra || jsonb_build_object('renovacao_automatica', true);
    end if;
    if v_aviso is not null then
      v_extra := v_extra || jsonb_build_object('aviso_previo_dias', v_aviso);
    end if;
  end if;
  if p_supplier is not null then
    v_extra := v_extra || jsonb_build_object('contraparte_tipo', 'fornecedor', 'contraparte_id', p_supplier::text);
  end if;

  if jsonb_typeof(p_signers) <> 'array' or jsonb_array_length(p_signers) = 0 then
    raise exception 'SIGNERS_REQUIRED';
  end if;
  if exists (select 1 from jsonb_array_elements(p_signers) s
              where s ->> 'signer_type' not in ('franchisee', 'partner_representative', 'witness', 'risarte_representative')) then
    raise exception 'SIGNERS_INVALID';
  end if;

  -- O documento (o mesmo caminho do envio de arquivo, 5009).
  select id into v_doc from public.doc_documents d
   where d.clinic_id = v_clinic and d.type_id = v_type.id
     and d.subject_key is not distinct from v_subject;
  if v_doc is null then
    insert into public.doc_documents (clinic_id, type_id, subject_key, franchise_id, created_by)
    values (v_clinic, v_type.id, v_subject, p_process, v_uid)
    returning id into v_doc;
    insert into public.doc_events (clinic_id, type_id, document_id, kind, actor)
    values (v_clinic, v_type.id, v_doc, 'criado', v_uid);
  elsif p_process is not null then
    update public.doc_documents set franchise_id = p_process where id = v_doc and franchise_id is null;
  end if;

  -- Um envio aguardando assinatura por documento.
  perform pg_advisory_xact_lock(hashtext('doc-signature:' || v_doc::text));
  select p.number into v_open from public.signature_packages p
   where p.origin_type = 'doc_document' and p.origin_id = v_doc and p.status in ('sent', 'partially_signed')
   limit 1;
  if v_open is not null then
    raise exception 'OPEN_PACKAGE_EXISTS:%', v_open;
  end if;

  insert into public.signature_packages (
    clinic_id, issuer_cnpj, audience, origin_type, origin_id, status, current_stage,
    auth_level_applied, auth_reason, expires_at, cover_data, created_by,
    doc_template_version_id, doc_extra
  ) values (
    v_clinic, nullif(btrim(coalesce(p_issuer_cnpj, '')), ''), v_audience, 'doc_document', v_doc, 'draft', 'client',
    p_auth_level, p_auth_reason, p_expires_at, p_cover_data, v_uid,
    v_ver.id, v_extra
  )
  returning id, number into v_id, v_number;

  insert into public.signature_package_items (package_id, sort_order, template_id, title, rendered_data, origin_type, origin_id)
  values (v_id, 0, v_tpl.id, coalesce(nullif(btrim(p_title), ''), v_tpl.name),
          coalesce(p_rendered, '{}'::jsonb) || jsonb_build_object('campos_do_envio', coalesce(p_send_values, '{}'::jsonb)),
          'doc_document', v_doc);

  for v_signer in select * from jsonb_array_elements(p_signers) loop
    insert into public.signature_signers (
      package_id, sort_order, order_group, signer_type, name, cpf, email, phone,
      user_id, staff_member_id, auth_mode_applied
    ) values (
      v_id,
      coalesce((v_signer->>'sort_order')::integer, 0),
      coalesce((v_signer->>'order_group')::integer, 1),
      v_signer->>'signer_type',
      v_signer->>'name',
      nullif(v_signer->>'cpf', ''),
      nullif(v_signer->>'email', ''),
      nullif(v_signer->>'phone', ''),
      nullif(v_signer->>'user_id', '')::uuid,
      nullif(v_signer->>'staff_member_id', '')::uuid,
      nullif(v_signer->>'auth_mode_applied', '')
    );
  end loop;

  insert into public.signature_events (package_id, event_type, actor_user_id, payload)
  values (v_id, 'package_created', v_uid,
          jsonb_build_object('items', 1, 'signers', jsonb_array_length(p_signers),
                             'model_version', v_ver.version_no, 'document', v_doc));

  return jsonb_build_object('id', v_id, 'number', v_number, 'document_id', v_doc);
end;
$$;

revoke execute on function public.doc_signature_create_package(uuid, uuid, uuid, uuid, jsonb, jsonb, text, text, timestamptz, text, jsonb, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.doc_signature_create_package(uuid, uuid, uuid, uuid, jsonb, jsonb, text, text, timestamptz, text, jsonb, jsonb, jsonb, text) to authenticated;

-- A corrida do envio: dois rascunhos do mesmo documento não saem os dois.
create or replace function public._doc_signature_send_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_open text;
begin
  if new.audience not in ('franchisee', 'partner') or new.origin_type <> 'doc_document'
     or old.status <> 'draft' or new.status <> 'sent' then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('doc-signature:' || new.origin_id::text));
  select p.number into v_open from public.signature_packages p
   where p.origin_type = 'doc_document' and p.origin_id = new.origin_id
     and p.id <> new.id and p.status in ('sent', 'partially_signed')
   limit 1;
  if v_open is not null then
    raise exception 'OPEN_PACKAGE_EXISTS:%', v_open;
  end if;
  return new;
end;
$$;

revoke execute on function public._doc_signature_send_guard() from public, anon, authenticated;

drop trigger if exists signature_packages_doc_send_guard on public.signature_packages;
create trigger signature_packages_doc_send_guard
  before update of status on public.signature_packages
  for each row execute function public._doc_signature_send_guard();

-- -----------------------------------------------------------------------------
-- 7) ASSINADO POR TODOS: A VERSÃO JÁ ACEITA (K8, L2, L5)
-- -----------------------------------------------------------------------------
-- Só a chave de serviço: o servidor chama depois de copiar o PDF assinado
-- para a pasta do documento. Idempotente pelo pacote.
create or replace function public.doc_signature_register_signed(
  p_package_id uuid,
  p_file_path text,
  p_file_size bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pkg public.signature_packages;
  v_doc public.doc_documents;
  v_type public.doc_types;
  v_ver public.signature_template_versions;
  v_existing uuid;
  v_no integer;
  v_version uuid;
  v_signed_on date;
  v_valid date;
  v_issued date;
  v_extra jsonb;
  v_f public.doc_franchise_processes;
  v_link text;
  v_users uuid[];
begin
  select * into v_pkg from public.signature_packages where id = p_package_id for update;
  if v_pkg.id is null or v_pkg.audience not in ('franchisee', 'partner') or v_pkg.origin_type <> 'doc_document' then
    raise exception 'NOT_FOUND';
  end if;
  if v_pkg.status <> 'signed' then
    raise exception 'NOT_SIGNED';
  end if;

  select id into v_existing from public.doc_versions where signature_package_id = v_pkg.id;
  if v_existing is not null then
    return jsonb_build_object('version_id', v_existing, 'duplicate', true);
  end if;

  select * into v_doc from public.doc_documents where id = v_pkg.origin_id for update;
  select * into v_type from public.doc_types where id = v_doc.type_id;
  select * into v_ver from public.signature_template_versions where id = v_pkg.doc_template_version_id;

  if nullif(btrim(coalesce(p_file_path, '')), '') is null
     or p_file_path not like (v_doc.clinic_id::text || '/' || v_doc.id::text || '/%') then
    raise exception 'BAD_PATH';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'documentos' and o.name = p_file_path) then
    raise exception 'FILE_NOT_UPLOADED';
  end if;

  -- L2: o dia em que a última pessoa assinou, no fuso do Brasil.
  v_signed_on := coalesce(
    (select max(s.signed_at) from public.signature_signers s where s.package_id = v_pkg.id),
    v_pkg.completed_at, now())::date;
  v_signed_on := least(v_signed_on, public.today_br());

  v_extra := coalesce(v_pkg.doc_extra, '{}'::jsonb) - 'fim'
             || jsonb_build_object('assinatura', v_pkg.number);
  v_valid := case when v_type.validity_kind = 'sem_validade' then null
                  else nullif(v_pkg.doc_extra ->> 'fim', '')::date end;
  v_issued := v_signed_on;
  if v_valid is not null and v_valid < v_issued then
    v_issued := null;
  end if;

  select coalesce(max(version_no), 0) + 1 into v_no from public.doc_versions where document_id = v_doc.id;

  insert into public.doc_versions (
    document_id, version_no, file_path, file_name, file_mime, file_size,
    issued_on, valid_until, valid_until_source, number, extra, change_note, created_by,
    needs_review, signature_package_id, template_version_id)
  values (
    v_doc.id, v_no, p_file_path, v_pkg.number || ' assinado.pdf', 'application/pdf', nullif(p_file_size, 0),
    v_issued, v_valid, case when v_valid is not null then 'informada' end, v_pkg.number, v_extra,
    'Assinado pela ZapSign (' || v_pkg.number || '), modelo versão ' || coalesce(v_ver.version_no::text, '?')
      || '. Aceito sem conferência (DOC6b, K8).',
    v_pkg.sent_by, false, v_pkg.id, v_ver.id)
  returning id into v_version;

  update public.doc_documents set current_version_id = v_version where id = v_doc.id;
  perform public._doc_conclude_renewal(v_doc.id, v_pkg.sent_by);

  insert into public.doc_events (clinic_id, type_id, document_id, version_id, kind, note, actor)
  values (v_doc.clinic_id, v_doc.type_id, v_doc.id, v_version, 'versao_aceita',
          'Versão ' || v_no || ' assinada pela ZapSign (' || v_pkg.number || '); aceita sem conferência',
          v_pkg.sent_by);

  -- K8: a data das assinaturas preenche o processo, quando vazia.
  if v_doc.franchise_id is not null and v_type.code in ('FRA-02', 'FRA-03', 'FRA-04') then
    begin
      select * into v_f from public.doc_franchise_processes where id = v_doc.franchise_id for update;
      if v_type.code = 'FRA-02' and v_f.cof_delivered_on is null then
        update public.doc_franchise_processes
           set cof_delivered_on = v_signed_on,
               cof_version_id = coalesce(cof_version_id, public._doc_cof_current(franchisor_clinic_id)),
               cof_means = coalesce(cof_means, 'Recibo assinado pela ZapSign (' || v_pkg.number || ')'),
               updated_at = now(), updated_by = v_pkg.sent_by
         where id = v_f.id;
      elsif v_type.code = 'FRA-03' and v_f.precontract_signed_on is null then
        update public.doc_franchise_processes
           set precontract_signed_on = v_signed_on, updated_at = now(), updated_by = v_pkg.sent_by
         where id = v_f.id;
      elsif v_type.code = 'FRA-04' and v_f.contract_signed_on is null then
        update public.doc_franchise_processes
           set contract_signed_on = v_signed_on, updated_at = now(), updated_by = v_pkg.sent_by
         where id = v_f.id;
      end if;
    exception when others then
      insert into public.signature_events (package_id, event_type, error)
      values (v_pkg.id, 'doc_dates_failed', left(sqlerrm, 300));
    end;
  end if;

  -- O aviso a quem enviou.
  if v_doc.franchise_id is not null then
    select '/documentos/franquia/' || f.code into v_link from public.doc_franchise_processes f where f.id = v_doc.franchise_id;
  end if;
  v_link := coalesce(v_link, '/documentos/' || v_doc.code);
  perform public._doc_notify(
    'sig-registered:' || v_pkg.id::text, 'assinatura_registrada', v_doc.clinic_id, v_doc.type_id,
    array[v_pkg.sent_by],
    'Contrato assinado guardado',
    v_type.code || ' — ' || v_type.name || ': o ' || v_pkg.number || ' foi assinado por todos e virou a versão ' || v_no || ' do documento.',
    v_link);

  return jsonb_build_object('version_id', v_version, 'version_no', v_no, 'duplicate', false);
end;
$$;

revoke execute on function public.doc_signature_register_signed(uuid, text, bigint) from public, anon, authenticated;
grant execute on function public.doc_signature_register_signed(uuid, text, bigint) to service_role;

-- L5: a falha avisa quem enviou e quem gere a franquia (uma vez por pacote e dia).
create or replace function public.doc_signature_register_failed(p_package_id uuid, p_error text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pkg public.signature_packages;
  v_doc public.doc_documents;
  v_users uuid[];
begin
  select * into v_pkg from public.signature_packages where id = p_package_id;
  if v_pkg.id is null or v_pkg.audience not in ('franchisee', 'partner') then
    return;
  end if;
  select * into v_doc from public.doc_documents where id = v_pkg.origin_id;
  insert into public.signature_events (package_id, event_type, error)
  values (v_pkg.id, 'doc_register_failed', left(coalesce(p_error, 'falha'), 300));

  select array_agg(distinct r.user_id) into v_users
    from public.user_clinic_roles_all r
    join public.profiles pr on pr.id = r.user_id and pr.is_active
   where r.clinic_id = v_doc.clinic_id
     and public._doc_user_can(r.user_id, 'acao.documentos.franquia', v_doc.clinic_id);
  v_users := coalesce(v_users, '{}'::uuid[]) || v_pkg.sent_by;

  perform public._doc_notify(
    'sig-register-failed:' || v_pkg.id::text || ':' || public.today_br()::text, 'assinatura_nao_guardada',
    v_doc.clinic_id, v_doc.type_id, v_users,
    'Contrato assinado não foi guardado',
    'O ' || v_pkg.number || ' foi assinado por todos, mas não entrou no documento ' || coalesce(v_doc.code, '') ||
    '. O sistema tenta de novo de hora em hora; se continuar, avise o suporte.',
    '/assinaturas/pacotes/' || v_pkg.id::text);
end;
$$;

revoke execute on function public.doc_signature_register_failed(uuid, text) from public, anon, authenticated;
grant execute on function public.doc_signature_register_failed(uuid, text) to service_role;

-- O que a rotina de hora em hora tenta de novo (L5): assinado, com o PDF
-- guardado e ainda sem a versão do documento.
create or replace function public.doc_signature_pending_registration()
returns table (package_id uuid, clinic_id uuid, document_id uuid, signed_pdf_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, d.clinic_id, d.id, p.signed_pdf_path
    from public.signature_packages p
    join public.doc_documents d on d.id = p.origin_id
   where p.audience in ('franchisee', 'partner') and p.origin_type = 'doc_document'
     and p.status = 'signed' and p.signed_pdf_path is not null
     and not exists (select 1 from public.doc_versions v where v.signature_package_id = p.id)
   order by p.completed_at
   limit 50;
$$;

revoke execute on function public.doc_signature_pending_registration() from public, anon, authenticated;
grant execute on function public.doc_signature_pending_registration() to service_role;

-- -----------------------------------------------------------------------------
-- 8) O QUE A FICHA DO FRANQUEADO MOSTRA DO ENVIO
-- -----------------------------------------------------------------------------
-- Por tipo do franqueado: o modelo publicado, o envio aberto, o último
-- assinado e a versão nova que exige assinatura (K12).
create or replace function public.doc_franchise_signing(p_id uuid)
returns table (
  type_id uuid,
  type_code text,
  model_published_no integer,
  document_id uuid,
  open_package_id uuid,
  open_package_number text,
  open_package_status text,
  signed_model_no integer,
  resign_no integer,
  can_send boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_f public.doc_franchise_processes;
  v_manage boolean;
begin
  select * into v_f from public.doc_franchise_processes where id = p_id;
  if v_f.id is null or not public._doc_can_see_franchise(v_uid, p_id) then
    return;
  end if;
  v_manage := public._doc_can_manage_franchise(v_uid, p_id) and v_f.closed_at is null;
  return query
  select t.id, t.code, pub.version_no, d.id,
         op.id, op.number, op.status,
         sv.version_no, public._doc_resign_needed_no(cur.template_version_id),
         v_manage and pub.id is not null
    from public.doc_types t
    left join public.signature_templates tpl on tpl.doc_type_id = t.id and tpl.source = 'doc_models' and tpl.is_active
    left join public.signature_template_versions pub on pub.id = tpl.published_version_id and pub.status = 'publicada'
    left join lateral (
      select x.* from public.doc_documents x
       where x.type_id = t.id
         and ((v_f.clinic_id is not null and v_f.closed_at is null
               and x.clinic_id = v_f.clinic_id and x.subject_key is null)
              or x.franchise_id = p_id)
       order by (x.subject_key is null) desc, x.created_at desc
       limit 1
    ) d on true
    left join public.doc_versions cur on cur.id = d.current_version_id
    left join public.signature_template_versions sv on sv.id = cur.template_version_id
    left join lateral (
      select p.id, p.number, p.status from public.signature_packages p
       where p.origin_type = 'doc_document' and p.origin_id = d.id and p.status in ('draft', 'sent', 'partially_signed')
         and (p.status <> 'draft' or p.created_by = v_uid)
       order by (p.status = 'draft'), p.created_at desc
       limit 1
    ) op on true
   where t.active and t.owner_kind = 'franqueado'
   order by t.criticality desc, t.code;
end;
$$;

revoke execute on function public.doc_franchise_signing(uuid) from public, anon, authenticated;
grant execute on function public.doc_franchise_signing(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 9) A PARCERIA POR PARCEIRO (K10, L8)
-- -----------------------------------------------------------------------------
create or replace function public.doc_partner_contracts()
returns table (
  document_id uuid,
  document_code text,
  clinic_id uuid,
  clinic_name text,
  supplier_id uuid,
  supplier_name text,
  version_no integer,
  starts_on date,
  ends_on date,
  auto_renew boolean,
  situacao text,
  open_package_id uuid,
  open_package_number text,
  open_package_status text,
  resign_no integer,
  can_manage boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.code, d.clinic_id, c.name, s.id, coalesce(s.legal_name, s.name),
         cur.version_no,
         case when coalesce(cur.extra ->> 'inicio', '') ~ '^\d{4}-\d{2}-\d{2}$' then (cur.extra ->> 'inicio')::date end,
         cur.valid_until,
         coalesce(cur.extra ->> 'renovacao_automatica', '') = 'true',
         public._doc_doc_state(d.id),
         op.id, op.number, op.status,
         public._doc_resign_needed_no(cur.template_version_id),
         public._doc_user_can((select auth.uid()), 'acao.documentos.franquia', d.clinic_id)
    from public.doc_documents d
    join public.doc_types t on t.id = d.type_id and t.code = 'FRA-12'
    join public.clinics c on c.id = d.clinic_id
    join public.suppliers s on s.id = substring(d.subject_key from 10)::uuid
    left join public.doc_versions cur on cur.id = d.current_version_id
    left join lateral (
      select p.id, p.number, p.status from public.signature_packages p
       where p.origin_type = 'doc_document' and p.origin_id = d.id and p.status in ('sent', 'partially_signed')
       order by p.created_at desc limit 1
    ) op on true
   where d.subject_key like 'supplier:%'
     and public.doc_can_view_document(d.id)
   order by coalesce(s.legal_name, s.name);
$$;

revoke execute on function public.doc_partner_contracts() from public, anon, authenticated;
grant execute on function public.doc_partner_contracts() to authenticated;

-- L8: o último representante usado com o parceiro, como sugestão.
create or replace function public.doc_partner_last_representative(p_supplier uuid)
returns table (name text, cpf text, email text, phone text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.name, s.cpf, s.email, s.phone
    from public.signature_packages p
    join public.doc_documents d on d.id = p.origin_id and d.subject_key = 'supplier:' || p_supplier::text
    join public.signature_signers s on s.package_id = p.id and s.signer_type = 'partner_representative'
   where p.origin_type = 'doc_document' and p.audience = 'partner' and p.status <> 'draft'
     and public._doc_user_can((select auth.uid()), 'acao.documentos.franquia', d.clinic_id)
   order by p.created_at desc
   limit 1;
$$;

revoke execute on function public.doc_partner_last_representative(uuid) from public, anon, authenticated;
grant execute on function public.doc_partner_last_representative(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 10) QUEM ASSINOU A VERSÃO ANTERIOR (K12), NA TELA DO MODELO
-- -----------------------------------------------------------------------------
create or replace function public.doc_model_resign_list(p_template_id uuid)
returns table (
  document_id uuid,
  document_code text,
  who text,
  franchise_code text,
  signed_model_no integer,
  published_no integer,
  open_package_number text
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.code,
         coalesce(f.name, coalesce(s.legal_name, s.name), c.name),
         f.code, sv.version_no, public._doc_resign_needed_no(cur.template_version_id),
         (select p.number from public.signature_packages p
           where p.origin_type = 'doc_document' and p.origin_id = d.id and p.status in ('sent', 'partially_signed')
           order by p.created_at desc limit 1)
    from public.doc_documents d
    join public.doc_versions cur on cur.id = d.current_version_id
    join public.signature_template_versions sv on sv.id = cur.template_version_id and sv.template_id = p_template_id
    join public.clinics c on c.id = d.clinic_id
    left join public.doc_franchise_processes f on f.id = d.franchise_id
    left join public.suppliers s on d.subject_key like 'supplier:%' and s.id = substring(d.subject_key from 10)::uuid
   where public._doc_resign_needed_no(cur.template_version_id) is not null
     and public._doc_models_can_see((select auth.uid()))
     and public.doc_can_view_document(d.id)
   order by 3;
$$;

revoke execute on function public.doc_model_resign_list(uuid) from public, anon, authenticated;
grant execute on function public.doc_model_resign_list(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 11) O CHECKLIST (K10, K12) — partir DESTA ao recriar
-- -----------------------------------------------------------------------------
create or replace function public._doc_checklist_raw(p_clinic_id uuid)
returns table (
  type_id uuid,
  type_code text,
  type_name text,
  category_id uuid,
  category_name text,
  root_category_id uuid,
  root_category_name text,
  root_position integer,
  is_clinical boolean,
  family text,
  criticality smallint,
  secrecy text,
  validity_kind text,
  validity_days integer,
  is_proposal boolean,
  requires_characteristic text,
  characteristic_value boolean,
  situacao text,
  motivo text,
  document_id uuid,
  document_code text,
  version_no integer,
  issued_on date,
  valid_until date,
  waiver_id uuid,
  waiver_status text,
  alert_days integer[],
  days_left integer,
  review_version_id uuid,
  review_version_no integer,
  review_state text,
  review_note text,
  renewal_id uuid,
  renewal_number text,
  renewal_requested_on date,
  renewal_expires_on date,
  assignee_id uuid,
  assignee_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_type public.clinic_type;
  v_hoje date := public.today_br();
  v_serie record;
  v_conta boolean := public._doc_people_counting();
  v_conta_eq boolean := public._doc_equipment_counting();
  v_leitura record;
  v_conflito text;
  v_ownership text;
  v_conta_fq boolean := public._doc_franchise_counting();
begin
  select c.type, c.ownership into v_type, v_ownership from public.clinics c where c.id = p_clinic_id;
  if v_type is null then
    raise exception 'CLINIC_NOT_FOUND';
  end if;
  select * into v_serie from public._doc_norm_serie_summary(p_clinic_id);
  select * into v_leitura from public._doc_serie_reading(p_clinic_id);
  v_conflito := public._doc_equipment_answer_conflict(p_clinic_id);

  return query
  with base as (
    select t.*, cat.name as cat_name,
           coalesce(parent.id, cat.id) as root_id,
           coalesce(parent.name, cat.name) as root_name,
           coalesce(parent.position, cat.position) as root_pos,
           cat.is_clinical as clinical,
           r.applies as rule_applies, r.validity_days as rule_days, r.rule_level,
           cc.value as char_value
      from public.doc_types t
      join public.doc_categories cat on cat.id = t.category_id
      left join public.doc_categories parent on parent.id = cat.parent_id
      cross join lateral public._doc_rule_for(t.id, p_clinic_id) r
      left join public.doc_clinic_characteristics cc
        on cc.clinic_id = p_clinic_id and cc.key = t.requires_characteristic
     where t.active
       and t.family <> 'normativo'
       and public._doc_owner_fits(t.owner_kind, v_type)
       -- Os documentos do franqueado só na unidade FRANQUEADA (DOC6a, J5).
       and (t.owner_kind <> 'franqueado' or v_ownership = 'franchised')
  ),
  linhas as (
    select b.*, d.id as doc_id, d.code as doc_code,
           cur.version_no as cur_no, cur.issued_on as cur_issued, cur.valid_until as cur_valid,
           cur.extra as cur_extra, cl.id as cl_id, cl.kind as cl_kind, cl.closed_on as cl_on, cl.reason as cl_reason,
           nv.id as nv_id, nv.version_no as nv_no, rv.decision as nv_decision, rv.note as nv_note,
           rn.id as rn_id, rn.number as rn_number, rn.requested_on as rn_requested, rn.expires_on as rn_expires,
           w.id as w_id, w.status as w_status, w.reason as w_reason,
           a.user_id as a_user, pa.full_name as a_name,
           (select max(x) from unnest(b.alert_days) x) as max_alert,
           public._doc_resign_needed_no(cur.template_version_id) as resign_no,
           pp.pa_total, pp.pa_vig, pp.pa_pior
      from base b
      left join public.doc_documents d
        on d.clinic_id = p_clinic_id and d.type_id = b.id and d.subject_key is null
      left join public.doc_versions cur on cur.id = d.current_version_id
      left join public.doc_contract_closures cl on cl.version_id = cur.id
      -- A versão mais nova ainda não aceita (em conferência ou devolvida).
      left join lateral (
        select v.* from public.doc_versions v
         where v.document_id = d.id and v.version_no > coalesce(cur.version_no, 0)
         order by v.version_no desc limit 1
      ) nv on true
      left join public.doc_version_reviews rv on rv.version_id = nv.id
      left join public.doc_renewals rn
        on rn.document_id = d.id and rn.status = 'aberto' and rn.expires_on >= v_hoje
      left join public.doc_waivers w
        on w.clinic_id = p_clinic_id and w.type_id = b.id and w.status in ('pedido', 'aprovado')
      left join public.doc_assignees a on a.clinic_id = p_clinic_id and a.type_id = b.id
      left join public.profiles pa on pa.id = a.user_id
      -- K10 (5011): os contratos de parceria, um por parceiro.
      left join lateral (
        select count(*)::integer as pa_total,
               count(*) filter (where x.st in ('em_dia', 'a_vencer'))::integer as pa_vig,
               case when bool_or(x.st = 'vencido') then 'vencido'
                    when bool_or(x.st = 'a_vencer') then 'a_vencer'
                    when bool_or(x.st = 'em_dia') then 'em_dia'
                    else 'pendente' end as pa_pior
          from (select public._doc_doc_state(dp.id) as st
                  from public.doc_documents dp
                 where b.code = 'FRA-12' and dp.clinic_id = p_clinic_id and dp.type_id = b.id
                   and dp.subject_key like 'supplier:%') x
      ) pp on true
  ),
  sit as (
    select l.*,
      case
        when not l.rule_applies then 'fora'
        when l.requires_characteristic is not null and l.char_value is false then 'fora'
        when l.w_status = 'aprovado' then 'nao_se_aplica'
        -- K10 (5011): sem o contrato antigo, valem os contratos por parceiro.
        when l.code = 'FRA-12' and l.cur_no is null and coalesce(l.pa_total, 0) > 0 then l.pa_pior
        when l.cur_no is null then
          case
            when l.nv_id is not null and l.nv_decision is null then 'em_conferencia'
            when l.nv_decision = 'devolvida' then 'devolvido'
            else 'pendente'
          end
        -- Contrato encerrado ou rescindido: precisa de um novo (DOC6a, J7).
        when l.cl_id is not null then
          case
            when l.nv_id is not null and l.nv_decision is null then 'em_conferencia'
            when l.nv_decision = 'devolvida' then 'devolvido'
            else 'pendente'
          end
        -- K12 (5011): versão nova do modelo que exige assinatura.
        when l.resign_no is not null then 'pendente'
        -- Contrato com renovação automática não vence.
        when coalesce(l.cur_extra ->> 'renovacao_automatica', '') = 'true' then 'em_dia'
        when l.cur_valid is not null and l.cur_valid < v_hoje then
          case when l.rn_id is not null then 'em_renovacao' else 'vencido' end
        when l.cur_valid is not null and l.max_alert is not null
             and l.cur_valid - v_hoje <= l.max_alert then
          case when l.rn_id is not null then 'em_renovacao' else 'a_vencer' end
        else 'em_dia'
      end as sit_base,
      case
        when not l.rule_applies then 'Não vale neste lugar (regra: ' || l.rule_level || ')'
        when l.requires_characteristic is not null and l.char_value is false then
          'A unidade respondeu "não" para: ' ||
          coalesce((select ch.label from public.doc_characteristics ch
                     where ch.key = l.requires_characteristic), l.requires_characteristic)
        when l.w_status = 'aprovado' then l.w_reason
        when l.code = 'FRA-12' and l.cur_no is null and coalesce(l.pa_total, 0) > 0 then
          'Parcerias: ' || l.pa_vig || ' de ' || l.pa_total ||
          case when l.pa_total = 1 then ' contrato vigente' else ' contratos vigentes' end ||
          ' (veja em Documentos, Franquia, Parceiros)'
        when l.cl_id is not null then
          'Contrato ' || case l.cl_kind when 'rescindido' then 'rescindido' else 'encerrado' end ||
          ' em ' || to_char(l.cl_on, 'DD/MM/YYYY') || ': ' || l.cl_reason || '. Envie o contrato novo'
        when l.resign_no is not null then
          'O modelo mudou: a versão ' || l.resign_no || ' exige nova assinatura. O contrato assinado continua no histórico até o novo ser assinado'
        when coalesce(l.cur_extra ->> 'renovacao_automatica', '') = 'true' and l.cur_valid is not null then
          'Renova sozinho em ' || to_char(l.cur_valid, 'DD/MM/YYYY') ||
          case when coalesce(l.cur_extra ->> 'aviso_previo_dias', '') ~ '^\d{1,4}$'
                and (l.cur_extra ->> 'aviso_previo_dias')::integer > 0
               then '; para não renovar, avise a outra parte até ' ||
                    to_char(l.cur_valid - (l.cur_extra ->> 'aviso_previo_dias')::integer, 'DD/MM/YYYY')
               else '' end
        -- A janela da ação renovatória da locação (Lei 8.245/1991, art. 51, §5º; J8).
        when l.code = 'FRA-07' and l.cur_valid is not null then
          case
            when l.cur_valid < v_hoje then null
            when (l.cur_valid - interval '1 year')::date > v_hoje then
              'Ação renovatória: a janela abre em ' || to_char((l.cur_valid - interval '1 year')::date, 'DD/MM/YYYY') ||
              ' e fecha em ' || to_char((l.cur_valid - interval '6 months')::date, 'DD/MM/YYYY')
            when (l.cur_valid - interval '6 months')::date >= v_hoje then
              'Janela da ação renovatória aberta até ' || to_char((l.cur_valid - interval '6 months')::date, 'DD/MM/YYYY') ||
              ' (a ação entra entre 1 ano e 6 meses antes do fim do contrato)'
            else 'Janela da ação renovatória perdida em ' || to_char((l.cur_valid - interval '6 months')::date, 'DD/MM/YYYY')
          end
        else null
      end as mot_base,
      -- A Série pelos normativos (G9): só quando há Série na rede.
      (l.code = 'SAN-03' and coalesce(v_serie.total, 0) > 0) as pela_serie,
      -- A SAN-04 pela leitura (DOC5b, H10): só com a Série publicada para a unidade.
      (l.code = 'SAN-04' and coalesce(v_leitura.publicados, 0) > 0) as pela_leitura
      from linhas l
  ),
  fim as (
    select s.*,
      case
        when s.pela_leitura and s.sit_base not in ('fora', 'nao_se_aplica') then
          case when v_leitura.atrasadas > 0 then 'pendente' else 'em_dia' end
        when not s.pela_serie or s.sit_base in ('fora', 'nao_se_aplica', 'em_dia', 'a_vencer', 'em_renovacao')
          then s.sit_base
        when v_serie.ok = v_serie.total then 'em_dia'
        when v_serie.ok + v_serie.vencidos = v_serie.total then 'vencido'
        else s.sit_base
      end as sit_final
      from sit s
  )
  select
    f.id, f.code, f.name, f.category_id, f.cat_name, f.root_id, f.root_name, f.root_pos,
    f.clinical, f.family, f.criticality, f.secrecy, f.validity_kind, f.rule_days,
    f.is_proposal, f.requires_characteristic, f.char_value,
    -- Documento do franqueado antes da data de início (J11): fora da nota.
    case when f.owner_kind = 'franqueado' and not v_conta_fq and f.sit_final not in ('fora', 'nao_se_aplica')
         then 'em_implantacao' else f.sit_final end,
    case
      when f.owner_kind = 'franqueado' and not v_conta_fq and f.sit_final not in ('fora', 'nao_se_aplica') then
        'Em implantação (ainda não conta na nota). ' || coalesce(f.mot_base, '')
      when f.pela_serie and f.sit_base not in ('fora', 'nao_se_aplica') then
        'Série no sistema: ' || v_serie.ok || ' de ' || v_serie.total ||
        ' publicados para a unidade, adotados e com a revisão em dia' ||
        case when v_serie.vencidos > 0 then '; ' || v_serie.vencidos || ' com a revisão vencida' else '' end ||
        case when v_serie.faltam is not null then '. Faltam: ' || left(v_serie.faltam, 600) else '' end ||
        case when f.sit_base in ('em_dia', 'a_vencer', 'em_renovacao') then '. O papel anexado vale até a data dele.' else '' end
      when f.pela_leitura and f.sit_base not in ('fora', 'nao_se_aplica') then
        'Ciência pela leitura da Série: ' || v_leitura.pessoas ||
        case when v_leitura.pessoas = 1 then ' pessoa da equipe; ' else ' pessoas da equipe; ' end ||
        case when v_leitura.atrasadas = 0 then 'ninguém com leitura atrasada'
             when v_leitura.atrasadas = 1 then '1 com leitura atrasada (mais de 15 dias)'
             else v_leitura.atrasadas || ' com leitura atrasada (mais de 15 dias)' end
      else f.mot_base
    end,
    f.doc_id, f.doc_code, f.cur_no, f.cur_issued,
    case when f.pela_leitura and f.sit_base not in ('fora', 'nao_se_aplica') then null
         when f.pela_serie and f.sit_final = 'em_dia' and f.sit_base <> 'em_dia' then v_serie.next_review_on
         else f.cur_valid end,
    f.w_id, f.w_status,
    f.alert_days,
    case
      when f.pela_serie and f.sit_final = 'em_dia' and f.sit_base <> 'em_dia' then v_serie.next_review_on - v_hoje
      when f.pela_leitura and f.sit_base not in ('fora', 'nao_se_aplica') then null
      when f.cur_valid is null then null
      else f.cur_valid - v_hoje
    end,
    f.nv_id, f.nv_no,
    case when f.nv_id is null then null
         when f.nv_decision is null then 'em_conferencia'
         when f.nv_decision = 'devolvida' then 'devolvida' end,
    case when f.nv_decision = 'devolvida' then f.nv_note end,
    f.rn_id, f.rn_number, f.rn_requested, f.rn_expires,
    f.a_user, f.a_name
  from fim f
  order by f.root_pos, f.cat_name, f.criticality desc, f.name;

  -- As linhas normativas: uma por TIPO com algo publicado para a unidade
  -- (G9). "Vencido" quando algum deles está com a revisão vencida; a data é
  -- a próxima revisão. Não há documento a enviar: a tela leva aos normativos.
  return query
  with pub as (
    select n.type_id, n.own_code, public._doc_norm_review_overdue(n.id) as vencido,
           case when t.review_months is not null and n.reviewed_on is not null
                then (n.reviewed_on + make_interval(months => t.review_months))::date end as proxima
      from public.doc_norms n
      join public.doc_types t on t.id = n.type_id
     where n.retired_at is null and n.current_revision_id is not null
       and public._doc_norm_in_audience(n.id, p_clinic_id)
  ),
  por_tipo as (
    select p.type_id, count(*)::integer as qtd, bool_or(p.vencido) as algum_vencido,
           min(p.proxima) as proxima,
           string_agg(p.own_code, ', ' order by p.own_code) filter (where p.vencido) as vencidos
      from pub p
     group by p.type_id
  )
  select t.id, t.code, t.name, t.category_id, cat.name,
         coalesce(parent.id, cat.id), coalesce(parent.name, cat.name), coalesce(parent.position, cat.position),
         cat.is_clinical, t.family, t.criticality, t.secrecy, t.validity_kind, null::integer,
         t.is_proposal, null::text, null::boolean,
         case when pt.algum_vencido then 'vencido' else 'em_dia' end,
         pt.qtd || case when pt.qtd = 1 then ' publicado para a unidade' else ' publicados para a unidade' end ||
           case when pt.vencidos is not null then '; revisão vencida: ' || left(pt.vencidos, 600)
                else '; revisão em dia' end,
         null::uuid, null::text, null::integer, null::date,
         pt.proxima,
         null::uuid, null::text, t.alert_days,
         case when pt.proxima is null then null else pt.proxima - v_hoje end,
         null::uuid, null::integer, null::text, null::text,
         null::uuid, null::text, null::date, null::date,
         null::uuid, null::text
    from por_tipo pt
    join public.doc_types t on t.id = pt.type_id
    join public.doc_categories cat on cat.id = t.category_id
    left join public.doc_categories parent on parent.id = cat.parent_id
   where t.active
   order by coalesce(parent.position, cat.position), cat.name, t.name;

  -- As linhas de PESSOA (DOC5a, H8): uma por TIPO com alguém da unidade
  -- devendo, com a contagem. A situação é a PIOR entre as pessoas; antes da
  -- data de entrada na nota (H9) sai como "em implantação" e não conta. O
  -- sigilo da linha é "equipe" de propósito: ela só traz números.
  return query
  select t.id, t.code, t.name, t.category_id, cat.name,
         coalesce(parent.id, cat.id), coalesce(parent.name, cat.name), coalesce(parent.position, cat.position),
         cat.is_clinical, t.family, t.criticality, 'equipe'::text, t.validity_kind, null::integer,
         t.is_proposal, null::text, null::boolean,
         case when v_conta then b.pior else 'em_implantacao' end,
         case when v_conta then '' else 'Em implantação (ainda não conta na nota). ' end ||
         case
           when t.code = 'PES-19' then
             (b.total - b.pendente) || ' de ' || b.total || ' fichas com o vínculo informado' ||
             case when b.pendente > 0 then '. Preencha o vínculo (CLT, PJ, autônomo) em Risartanos' else '' end
           else
             (b.em_dia + b.a_vencer + b.em_renovacao) || ' de ' || b.total || ' em dia' ||
             case when b.a_vencer > 0 then '; ' || b.a_vencer || ' a vencer' else '' end ||
             case when b.vencido = 1 then '; 1 vencido' when b.vencido > 1 then '; ' || b.vencido || ' vencidos' else '' end ||
             case when b.pendente = 1 then '; 1 pendente' when b.pendente > 1 then '; ' || b.pendente || ' pendentes' else '' end ||
             case when b.em_conferencia > 0 then '; ' || b.em_conferencia || ' em conferência' else '' end ||
             case when b.devolvido = 1 then '; 1 devolvido' when b.devolvido > 1 then '; ' || b.devolvido || ' devolvidos' else '' end
         end,
         null::uuid, null::text, null::integer, null::date,
         b.proxima,
         null::uuid, null::text, t.alert_days,
         case when b.proxima is null then null else b.proxima - v_hoje end,
         null::uuid, null::integer, null::text, null::text,
         null::uuid, null::text, null::date, null::date,
         null::uuid, null::text
    from public._doc_people_by_type(p_clinic_id) b
    join public.doc_types t on t.id = b.type_id
    join public.doc_categories cat on cat.id = t.category_id
    left join public.doc_categories parent on parent.id = cat.parent_id
   order by coalesce(parent.position, cat.position), cat.name, t.criticality desc, t.name;

  -- As linhas de EQUIPAMENTO (DOC5b): uma por TIPO, com a contagem; o que
  -- falta cadastrar conta como pendente (H12). Antes da data de entrada na
  -- nota (I4) sai como "em implantação".
  return query
  select t.id, t.code, t.name, t.category_id, cat.name,
         coalesce(parent.id, cat.id), coalesce(parent.name, cat.name), coalesce(parent.position, cat.position),
         cat.is_clinical, t.family, t.criticality, t.secrecy, t.validity_kind, null::integer,
         t.is_proposal, null::text, null::boolean,
         case when v_conta_eq then b.pior else 'em_implantacao' end,
         case when v_conta_eq then '' else 'Em implantação (ainda não conta na nota). ' end ||
         case when b.total > b.sem_cadastro then
           (b.em_dia + b.a_vencer + b.em_renovacao) || ' de ' || (b.total - b.sem_cadastro) ||
           case when b.total - b.sem_cadastro = 1 then ' equipamento em dia' else ' equipamentos em dia' end ||
           case when b.a_vencer > 0 then '; ' || b.a_vencer || ' a vencer' else '' end ||
           case when b.vencido = 1 then '; 1 vencido' when b.vencido > 1 then '; ' || b.vencido || ' vencidos' else '' end ||
           case when b.pendente = 1 then '; 1 pendente' when b.pendente > 1 then '; ' || b.pendente || ' pendentes' else '' end ||
           case when b.em_conferencia > 0 then '; ' || b.em_conferencia || ' em conferência' else '' end ||
           case when b.devolvido = 1 then '; 1 devolvido' when b.devolvido > 1 then '; ' || b.devolvido || ' devolvidos' else '' end
         else '' end ||
         case when b.sem_cadastro > 0 then
           case when b.total > b.sem_cadastro then '. ' else '' end ||
           'Cadastre o equipamento (' || b.faltam || ') em Documentos, Equipamentos'
         else '' end ||
         case when v_conflito is not null and t.equipment_kinds && array['raio_x_intraoral', 'raio_x_extraoral', 'avental']::text[]
              then '. ' || v_conflito else '' end,
         null::uuid, null::text, null::integer, null::date,
         b.proxima,
         null::uuid, null::text, t.alert_days,
         case when b.proxima is null then null else b.proxima - v_hoje end,
         null::uuid, null::integer, null::text, null::text,
         null::uuid, null::text, null::date, null::date,
         null::uuid, null::text
    from public._doc_equipment_by_type(p_clinic_id) b
    join public.doc_types t on t.id = b.type_id
    join public.doc_categories cat on cat.id = t.category_id
    left join public.doc_categories parent on parent.id = cat.parent_id
   order by coalesce(parent.position, cat.position), cat.name, t.criticality desc, t.name;
end;
$$;

revoke execute on function public._doc_checklist_raw(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 12) AUDITORIA (0288): nenhuma tabela nova; idempotente
-- -----------------------------------------------------------------------------
select public.audit_attach_all();

notify pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- Conferência (só contagens). Esperado: true · true · true · 0 · 9 · 4 · 2
-- -----------------------------------------------------------------------------
select
  (select pg_get_constraintdef(oid) like '%franchisee%' from pg_constraint where conname = 'signature_packages_audience_check') as publicos,
  (select pg_get_constraintdef(oid) like '%direct_sale%' and pg_get_constraintdef(oid) like '%doc_document%'
     from pg_constraint where conname = 'signature_packages_origin_type_check') as origens,
  (select not has_function_privilege('anon', 'public.doc_signature_create_package(uuid, uuid, uuid, uuid, jsonb, jsonb, text, text, timestamptz, text, jsonb, jsonb, jsonb, text)', 'execute')) as porta_sem_login,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'doc_signature_register_signed'
      and has_function_privilege('authenticated', p.oid, 'execute')) as registrar_logado,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('doc_signature_create_package', 'doc_signature_register_signed',
      'doc_signature_register_failed', 'doc_signature_pending_registration', 'doc_franchise_signing',
      'doc_partner_contracts', 'doc_partner_last_representative', 'doc_model_resign_list', 'doc_signature_model')) as funcoes,
  (select count(*) from information_schema.columns where table_schema = 'public'
     and ((table_name = 'signature_packages' and column_name in ('doc_template_version_id', 'doc_extra'))
       or (table_name = 'doc_versions' and column_name in ('signature_package_id', 'template_version_id')))) as colunas,
  (select count(*) from pg_trigger where tgname in ('signature_packages_doc_send_guard', 'signature_packages_guard_signed')) as gatilhos;
