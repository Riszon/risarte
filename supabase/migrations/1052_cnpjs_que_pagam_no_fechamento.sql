-- =============================================================================
-- 1052 — OS CNPJs QUE PAGAM JÁ NO FECHAMENTO (pedido do dono, 01/12/2026)
--
-- Pedido: *"quando a empresa está no funil e indo para o fechamento, e a
-- empresa tem mais de 01 cnpj que fará o pagamento, precisa ter como fazer
-- esta emissão de cobrança já no fechamento, como é feito quando já tem uma
-- empresa constituída"*.
--
-- DECISÕES DO DONO (01/12/2026):
--   D1 • o valor de cada CNPJ é sugerido pela quantidade de titulares e de
--        dependentes dele; pode ser ajustado, e a soma fecha com a
--        implantação da proposta (a conferência da soma é do app);
--   D2 • o selo "1º pagamento" só marca quando TODOS os CNPJs pagaram;
--   D3 • o contrato lista os CNPJs participantes (escrito pelo app).
--
-- O QUE EXISTIA: a proposta já perguntava "uma empresa ou um conjunto de
-- CNPJs?", mas o lead só tinha UM CNPJ e UM pagamento. A empresa criada pelo
-- funil nascia sem documento nenhum em `company_documents`.
--
-- O que muda:
--   1) `lead_documents`: os OUTROS CNPJs que pagam (o do lead é o principal;
--      a quantidade dele é o que sobra da proposta). Entra na trava da
--      proposta assinada (1041);
--   2) `lead_implantation_payments`: o 1º pagamento por CNPJ. O selo do lead
--      (`implantation_paid_*`) vira o CONSOLIDADO, posto e tirado só por
--      `_lead_sync_implantation_seal`;
--   3) `company_documents` guarda a quantidade contratada de cada CNPJ;
--   4) `post_lead_implantation` (recriada a partir da 1041): com pagamentos
--      por CNPJ, leva os documentos para a empresa e cria UMA Implantação
--      paga por CNPJ; sem eles, faz o que fazia;
--   5) a trava "uma implantação viva por lead" passa a ser por lead E por
--      documento.
--
-- ⚠️ Com o Asaas do Empresarial LIGADO o registro à mão continua recusado
-- pelo app (AP194): a emissão por CNPJ pelo Asaas é a etapa 2, da sessão do
-- Asaas. Esta migração não toca nas funções dela (4023).
--
-- Idempotente. Nada é apagado.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Os outros CNPJs que pagam
-- -----------------------------------------------------------------------------
create table if not exists empresarial.lead_documents (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references empresarial.commercial_leads (id) on delete cascade,
  -- Só dígitos.
  doc_number varchar(14) not null check (doc_number ~ '^[0-9]{14}$'),
  -- Razão social ou apelido: é como o CNPJ aparece no contrato e na cobrança.
  nickname varchar(120) not null check (length(btrim(nickname)) > 0),
  holders int not null check (holders >= 1),
  dependents int not null default 0 check (dependents >= 0),
  position int not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  unique (lead_id, doc_number)
);
create index if not exists lead_documents_lead_idx
  on empresarial.lead_documents (lead_id, position);

comment on table empresarial.lead_documents is
  '1052: os OUTROS CNPJs que pagam, na proposta de "conjunto de CNPJs". O '
  'CNPJ do lead é o principal e fica com o que sobra da quantidade contratada. '
  'Grava só por save_lead_documents.';

alter table empresarial.lead_documents enable row level security;
drop policy if exists lead_documents_select on empresarial.lead_documents;
create policy lead_documents_select on empresarial.lead_documents
  for select to authenticated
  using (empresarial.can_access_lead(lead_id));
-- Sem regra de escrita: grava só pela porta.
revoke all on empresarial.lead_documents from anon;
grant select on empresarial.lead_documents to authenticated;
grant all on empresarial.lead_documents to service_role;

-- A lista faz parte da proposta: trava junto com ela (1041).
drop trigger if exists lead_documents_proposta_travada on empresarial.lead_documents;
create trigger lead_documents_proposta_travada
  before insert or update or delete on empresarial.lead_documents
  for each row execute function empresarial.guard_lead_proposal();

-- -----------------------------------------------------------------------------
-- 2) O 1º pagamento por CNPJ
-- -----------------------------------------------------------------------------
create table if not exists empresarial.lead_implantation_payments (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references empresarial.commercial_leads (id) on delete cascade,
  -- Nulo = o CNPJ principal (o do lead).
  lead_document_id uuid references empresarial.lead_documents (id) on delete restrict,
  amount_cents bigint not null check (amount_cents > 0),
  paid_at timestamptz not null,
  payment_method text not null
    check (payment_method in ('BOLETO','PIX','CARD','TRANSFER','CASH')),
  paid_by uuid references public.profiles (id) on delete set null,
  -- A cobrança de Implantação que nasceu deste pagamento, na empresa.
  billing_id uuid references empresarial.adhesion_billing (id) on delete set null,
  created_at timestamptz not null default now()
);
-- Um pagamento por CNPJ.
create unique index if not exists lead_implantation_payments_um_por_cnpj
  on empresarial.lead_implantation_payments
     (lead_id, coalesce(lead_document_id, '00000000-0000-0000-0000-000000000000'::uuid));

comment on table empresarial.lead_implantation_payments is
  '1052: o 1º pagamento (implantação) de cada CNPJ que paga. O selo do lead '
  '(implantation_paid_*) é o consolidado. Grava só por '
  'set_lead_document_payment / clear_lead_document_payment.';

alter table empresarial.lead_implantation_payments enable row level security;
drop policy if exists lead_implantation_payments_select on empresarial.lead_implantation_payments;
create policy lead_implantation_payments_select on empresarial.lead_implantation_payments
  for select to authenticated
  using (empresarial.can_access_lead(lead_id));
revoke all on empresarial.lead_implantation_payments from anon;
grant select on empresarial.lead_implantation_payments to authenticated;
grant all on empresarial.lead_implantation_payments to service_role;

-- -----------------------------------------------------------------------------
-- 3) A quantidade contratada de cada CNPJ, na empresa
-- -----------------------------------------------------------------------------
alter table empresarial.company_documents
  add column if not exists contracted_holders int,
  add column if not exists contracted_dependents int;

comment on column empresarial.company_documents.contracted_holders is
  '1052: quantos titulares este CNPJ contratou (veio da proposta do funil). '
  'Nulo nos documentos cadastrados à mão.';

-- -----------------------------------------------------------------------------
-- 4) Quem paga: o principal (com o que sobra) e os outros CNPJs
-- -----------------------------------------------------------------------------
create or replace function empresarial._lead_paying_parts_raw(p_lead_id uuid)
returns table (
  lead_document_id uuid,
  is_primary boolean,
  doc_number text,
  nickname text,
  holders int,
  dependents int,
  pays boolean,
  ordem int
)
language sql
stable
security definer
set search_path = ''
as $fn$
  with q as (
    select l.id,
           regexp_replace(coalesce(l.cnpj, ''), '\D', '', 'g') as cnpj,
           coalesce(nullif(btrim(lq.legal_name), ''), l.company_name) as nome,
           lq.employee_count,
           case when lq.includes_dependents then coalesce(lq.dependents_estimate, 0) else 0 end as deps
      from empresarial.commercial_leads l
      join empresarial.lead_qualification lq on lq.lead_id = l.id
     where l.id = p_lead_id
       and lq.billing_model = 'por_cnpj'
       and exists (select 1 from empresarial.lead_documents d where d.lead_id = l.id)
  ),
  outros as (
    select coalesce(sum(d.holders), 0)::int as h, coalesce(sum(d.dependents), 0)::int as dp
      from empresarial.lead_documents d where d.lead_id = p_lead_id
  ),
  partes as (
    select null::uuid as lead_document_id, true as is_primary, q.cnpj::text as doc_number,
           q.nome::text as nickname,
           greatest(coalesce(q.employee_count, 0) - o.h, 0) as holders,
           greatest(q.deps - o.dp, 0) as dependents,
           -- Sem a quantidade na proposta não dá para dizer que o principal
           -- não paga: ele entra.
           (q.employee_count is null
            or coalesce(q.employee_count, 0) - o.h > 0
            or q.deps - o.dp > 0) as pays,
           -1 as ordem
      from q, outros o
    union all
    select d.id, false, d.doc_number::text, d.nickname::text, d.holders, d.dependents, true, d.position
      from empresarial.lead_documents d, q
     where d.lead_id = q.id
  )
  select p.lead_document_id, p.is_primary, p.doc_number, p.nickname,
         p.holders, p.dependents, p.pays, p.ordem
    from partes p
   order by p.ordem, p.doc_number;
$fn$;
revoke execute on function empresarial._lead_paying_parts_raw(uuid) from public, anon, authenticated;

create or replace function empresarial.lead_paying_parts(p_lead_id uuid)
returns table (
  lead_document_id uuid,
  is_primary boolean,
  doc_number text,
  nickname text,
  holders int,
  dependents int,
  pays boolean,
  ordem int
)
language plpgsql
stable
security definer
set search_path = ''
as $fn$
begin
  if auth.uid() is null
     or not (public.is_admin_master() or empresarial.can_access_lead(p_lead_id)) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
    select r.lead_document_id, r.is_primary, r.doc_number, r.nickname,
           r.holders, r.dependents, r.pays, r.ordem
      from empresarial._lead_paying_parts_raw(p_lead_id) r;
end;
$fn$;
revoke execute on function empresarial.lead_paying_parts(uuid) from public, anon, authenticated;
grant execute on function empresarial.lead_paying_parts(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 5) O selo do lead é o consolidado (D2: só com TODOS pagos)
-- -----------------------------------------------------------------------------
create or replace function empresarial._lead_sync_implantation_seal(p_lead_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v record;
begin
  select count(*) filter (where p.pays) as partes,
         count(*) filter (where p.pays and pg.id is not null) as pagas,
         sum(pg.amount_cents) filter (where p.pays) as total,
         max(pg.paid_at) filter (where p.pays) as quando,
         count(distinct pg.payment_method) filter (where p.pays) as formas,
         min(pg.payment_method) filter (where p.pays) as forma
    into v
    from empresarial._lead_paying_parts_raw(p_lead_id) p
    left join empresarial.lead_implantation_payments pg
      on pg.lead_id = p_lead_id
     and pg.lead_document_id is not distinct from p.lead_document_id;

  -- Lead de um CNPJ só: o selo é do registro simples (1041), não daqui.
  if coalesce(v.partes, 0) = 0 then
    return null;
  end if;

  if v.pagas = v.partes then
    update empresarial.commercial_leads
       set implantation_paid_at = v.quando,
           implantation_paid_cents = v.total,
           implantation_payment_method = case when v.formas = 1 then v.forma end,
           implantation_paid_by = coalesce(auth.uid(), implantation_paid_by)
     where id = p_lead_id
       and (implantation_paid_at is distinct from v.quando
            or implantation_paid_cents is distinct from v.total
            or implantation_payment_method is distinct from (case when v.formas = 1 then v.forma end));
    return true;
  end if;

  update empresarial.commercial_leads
     set implantation_paid_at = null,
         implantation_paid_cents = null,
         implantation_payment_method = null,
         implantation_paid_by = null
   where id = p_lead_id
     and (implantation_paid_at is not null or implantation_paid_cents is not null);
  return false;
end;
$fn$;
revoke execute on function empresarial._lead_sync_implantation_seal(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6) Gravar a lista de CNPJs da proposta
-- -----------------------------------------------------------------------------
create or replace function empresarial.save_lead_documents(p_lead_id uuid, p_docs jsonb)
returns int
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_lead record;
  v_q record;
  v_doc jsonb;
  v_num text;
  v_nome text;
  v_tit int;
  v_dep int;
  v_pos int := 0;
  v_vistos text[] := '{}';
  v_soma_tit int := 0;
  v_soma_dep int := 0;
begin
  if auth.uid() is null
     or not (public.is_admin_master() or empresarial.can_access_lead(p_lead_id)) then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_docs is null or jsonb_typeof(p_docs) <> 'array' then
    raise exception 'DOCS_INVALID';
  end if;

  select id, regexp_replace(coalesce(cnpj, ''), '\D', '', 'g') as cnpj
    into v_lead
    from empresarial.commercial_leads where id = p_lead_id for update;
  if not found then raise exception 'LEAD_NOT_FOUND'; end if;
  select employee_count, includes_dependents, dependents_estimate
    into v_q
    from empresarial.lead_qualification where lead_id = p_lead_id;

  for v_doc in select * from jsonb_array_elements(p_docs) loop
    v_num := regexp_replace(coalesce(v_doc->>'doc_number', ''), '\D', '', 'g');
    v_nome := btrim(coalesce(v_doc->>'nickname', ''));
    v_tit := coalesce(nullif(v_doc->>'holders', '')::int, 0);
    v_dep := coalesce(nullif(v_doc->>'dependents', '')::int, 0);
    if length(v_num) <> 14 then raise exception 'DOC_INVALID'; end if;
    if v_num = v_lead.cnpj then raise exception 'DOC_IS_PRIMARY'; end if;
    if v_num = any (v_vistos) then raise exception 'DOC_DUPLICATED'; end if;
    if v_nome = '' then raise exception 'DOC_NAME_REQUIRED'; end if;
    if v_tit < 1 then raise exception 'DOC_HOLDERS_REQUIRED'; end if;
    if v_dep < 0 then raise exception 'DOC_INVALID'; end if;
    v_vistos := v_vistos || v_num;
    v_soma_tit := v_soma_tit + v_tit;
    v_soma_dep := v_soma_dep + v_dep;
  end loop;

  if v_q.employee_count is not null and v_soma_tit > v_q.employee_count then
    raise exception 'DOCS_ABOVE_HOLDERS';
  end if;
  if v_soma_dep > 0
     and v_soma_dep > (case when v_q.includes_dependents then coalesce(v_q.dependents_estimate, 0) else 0 end) then
    raise exception 'DOCS_ABOVE_DEPENDENTS';
  end if;

  -- Saiu da lista: só sai se não tem pagamento registrado.
  if exists (
    select 1
      from empresarial.lead_documents d
      join empresarial.lead_implantation_payments pg on pg.lead_document_id = d.id
     where d.lead_id = p_lead_id and not (d.doc_number = any (v_vistos))
  ) then
    raise exception 'DOC_HAS_PAYMENT'
      using hint = 'Desfaça o pagamento deste CNPJ antes de tirá-lo da lista.';
  end if;
  -- DESTRUTIVO: tira da proposta o CNPJ que a pessoa removeu da lista (sem pagamento).
  delete from empresarial.lead_documents d
   where d.lead_id = p_lead_id and not (d.doc_number = any (v_vistos));

  for v_doc in select * from jsonb_array_elements(p_docs) loop
    v_num := regexp_replace(coalesce(v_doc->>'doc_number', ''), '\D', '', 'g');
    v_nome := btrim(coalesce(v_doc->>'nickname', ''));
    v_tit := coalesce(nullif(v_doc->>'holders', '')::int, 0);
    v_dep := coalesce(nullif(v_doc->>'dependents', '')::int, 0);
    -- Só toca na linha que mudou: salvar a proposta sem mexer na lista não
    -- pode esbarrar na trava da proposta assinada.
    update empresarial.lead_documents d
       set nickname = v_nome, holders = v_tit, dependents = v_dep, position = v_pos
     where d.lead_id = p_lead_id and d.doc_number = v_num
       and (d.nickname, d.holders, d.dependents, d.position)
           is distinct from (v_nome, v_tit, v_dep, v_pos);
    insert into empresarial.lead_documents
      (lead_id, doc_number, nickname, holders, dependents, position, created_by)
    select p_lead_id, v_num, v_nome, v_tit, v_dep, v_pos, auth.uid()
     where not exists (
       select 1 from empresarial.lead_documents d
        where d.lead_id = p_lead_id and d.doc_number = v_num);
    v_pos := v_pos + 1;
  end loop;

  -- Já havia pagamento: o selo é refeito (CNPJ novo sem pagamento desfaz o
  -- selo, D2).
  if exists (select 1 from empresarial.lead_implantation_payments where lead_id = p_lead_id) then
    perform empresarial._lead_sync_implantation_seal(p_lead_id);
  end if;
  return v_pos;
end;
$fn$;
revoke execute on function empresarial.save_lead_documents(uuid, jsonb) from public, anon, authenticated;
grant execute on function empresarial.save_lead_documents(uuid, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- 7) Registrar e desfazer o pagamento de um CNPJ
-- -----------------------------------------------------------------------------
create or replace function empresarial.set_lead_document_payment(
  p_lead_id uuid,
  p_lead_document_id uuid,
  p_amount_cents bigint,
  p_paid_on date,
  p_method text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_id uuid;
  v_billing uuid;
begin
  if auth.uid() is null
     or not (public.is_admin_master() or empresarial.can_access_lead(p_lead_id)) then
    raise exception 'NOT_ALLOWED';
  end if;
  if coalesce(p_amount_cents, 0) <= 0 then raise exception 'VALUE_REQUIRED'; end if;
  if p_paid_on is null
     or p_paid_on > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'PAID_ON_INVALID';
  end if;
  if p_method is null or p_method not in ('BOLETO','PIX','CARD','TRANSFER','CASH') then
    raise exception 'METHOD_INVALID';
  end if;

  perform 1 from empresarial.commercial_leads where id = p_lead_id for update;
  if not found then raise exception 'LEAD_NOT_FOUND'; end if;
  if not exists (
    select 1 from empresarial._lead_paying_parts_raw(p_lead_id) p
     where p.pays and p.lead_document_id is not distinct from p_lead_document_id
  ) then
    raise exception 'PART_NOT_FOUND';
  end if;

  select pg.id, pg.billing_id into v_id, v_billing
    from empresarial.lead_implantation_payments pg
   where pg.lead_id = p_lead_id
     and pg.lead_document_id is not distinct from p_lead_document_id
   for update;
  if v_billing is not null and exists (
    select 1 from empresarial.adhesion_billing b
     where b.id = v_billing and b.status <> 'CANCELLED'
  ) then
    raise exception 'IMPLANTATION_IN_FINANCE'
      using hint = 'O pagamento já está nas cobranças da empresa. Para '
                   'desfazer, o Financeiro estorna a cobrança lá.';
  end if;

  if v_id is not null then
    update empresarial.lead_implantation_payments
       set amount_cents = p_amount_cents,
           paid_at = (p_paid_on + time '12:00') at time zone 'America/Sao_Paulo',
           payment_method = p_method,
           paid_by = auth.uid(),
           billing_id = null
     where id = v_id;
  else
    insert into empresarial.lead_implantation_payments
      (lead_id, lead_document_id, amount_cents, paid_at, payment_method, paid_by)
    values
      (p_lead_id, p_lead_document_id, p_amount_cents,
       (p_paid_on + time '12:00') at time zone 'America/Sao_Paulo', p_method, auth.uid());
  end if;

  return coalesce(empresarial._lead_sync_implantation_seal(p_lead_id), false);
end;
$fn$;
revoke execute on function empresarial.set_lead_document_payment(uuid, uuid, bigint, date, text) from public, anon, authenticated;
grant execute on function empresarial.set_lead_document_payment(uuid, uuid, bigint, date, text) to authenticated;

create or replace function empresarial.clear_lead_document_payment(
  p_lead_id uuid,
  p_lead_document_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_id uuid;
  v_billing uuid;
begin
  if auth.uid() is null
     or not (public.is_admin_master() or empresarial.can_access_lead(p_lead_id)) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform 1 from empresarial.commercial_leads where id = p_lead_id for update;
  if not found then raise exception 'LEAD_NOT_FOUND'; end if;

  select pg.id, pg.billing_id into v_id, v_billing
    from empresarial.lead_implantation_payments pg
   where pg.lead_id = p_lead_id
     and pg.lead_document_id is not distinct from p_lead_document_id
   for update;
  if v_id is null then return; end if;
  if v_billing is not null and exists (
    select 1 from empresarial.adhesion_billing b
     where b.id = v_billing and b.status <> 'CANCELLED'
  ) then
    raise exception 'IMPLANTATION_IN_FINANCE'
      using hint = 'O pagamento já está nas cobranças da empresa. Para '
                   'desfazer, o Financeiro estorna a cobrança lá.';
  end if;

  -- DESTRUTIVO: desfaz o registro de UM pagamento, a pedido de quem registrou (ainda fora das cobranças).
  delete from empresarial.lead_implantation_payments where id = v_id;
  perform empresarial._lead_sync_implantation_seal(p_lead_id);
end;
$fn$;
revoke execute on function empresarial.clear_lead_document_payment(uuid, uuid) from public, anon, authenticated;
grant execute on function empresarial.clear_lead_document_payment(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 8) Os CNPJs da proposta viram os documentos da empresa
-- -----------------------------------------------------------------------------
create or replace function empresarial._lead_documents_to_company_raw(p_lead_id uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_company uuid;
  v_p record;
  v_n int := 0;
  v_linhas int;
begin
  select company_id into v_company
    from empresarial.commercial_leads where id = p_lead_id;
  if v_company is null then raise exception 'NO_COMPANY'; end if;

  for v_p in select * from empresarial._lead_paying_parts_raw(p_lead_id) loop
    if v_p.is_primary then
      if length(v_p.doc_number) <> 14 then continue; end if;
      -- A empresa criada pelo funil nasce sem documento: o principal entra aqui.
      insert into empresarial.company_documents
        (company_id, doc_type, doc_number, is_primary, nickname, contracted_holders, contracted_dependents)
      select v_company, 'CNPJ', v_p.doc_number, true, null, v_p.holders, v_p.dependents
       where not exists (
         select 1 from empresarial.company_documents d
          where d.company_id = v_company and d.is_primary);
      get diagnostics v_linhas = row_count;
      v_n := v_n + v_linhas;
      update empresarial.company_documents d
         set contracted_holders = v_p.holders, contracted_dependents = v_p.dependents
       where d.company_id = v_company and d.is_primary
         and (d.contracted_holders, d.contracted_dependents)
             is distinct from (v_p.holders, v_p.dependents);
    else
      insert into empresarial.company_documents
        (company_id, doc_type, doc_number, is_primary, nickname, contracted_holders, contracted_dependents)
      select v_company, 'CNPJ', v_p.doc_number, false, v_p.nickname, v_p.holders, v_p.dependents
       where not exists (
         select 1 from empresarial.company_documents d
          where d.company_id = v_company and d.doc_number = v_p.doc_number);
      get diagnostics v_linhas = row_count;
      v_n := v_n + v_linhas;
      update empresarial.company_documents d
         set contracted_holders = v_p.holders, contracted_dependents = v_p.dependents
       where d.company_id = v_company and d.doc_number = v_p.doc_number and not d.is_primary
         and (d.contracted_holders, d.contracted_dependents)
             is distinct from (v_p.holders, v_p.dependents);
    end if;
  end loop;
  return v_n;
end;
$fn$;
revoke execute on function empresarial._lead_documents_to_company_raw(uuid) from public, anon, authenticated;

create or replace function empresarial.lead_documents_to_company(p_lead_id uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $fn$
begin
  if auth.uid() is null
     or not (public.is_admin_master() or empresarial.can_access_lead(p_lead_id)) then
    raise exception 'NOT_ALLOWED';
  end if;
  return empresarial._lead_documents_to_company_raw(p_lead_id);
end;
$fn$;
revoke execute on function empresarial.lead_documents_to_company(uuid) from public, anon, authenticated;
grant execute on function empresarial.lead_documents_to_company(uuid) to authenticated;

-- Antes de criar a empresa: algum CNPJ da lista já é de OUTRA empresa?
create or replace function empresarial.lead_documents_in_use(p_lead_id uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $fn$
begin
  if auth.uid() is null
     or not (public.is_admin_master() or empresarial.can_access_lead(p_lead_id)) then
    raise exception 'NOT_ALLOWED';
  end if;
  return coalesce((
    select array_agg(distinct d.doc_number::text)
      from empresarial.lead_documents d
      join empresarial.commercial_leads l on l.id = d.lead_id
     where d.lead_id = p_lead_id
       and (exists (select 1 from empresarial.company_documents cd
                     where cd.doc_number = d.doc_number
                       and cd.company_id is distinct from l.company_id)
            or exists (select 1 from empresarial.companies c
                        where regexp_replace(coalesce(c.cnpj, ''), '\D', '', 'g') = d.doc_number
                          and c.id is distinct from l.company_id))
  ), '{}');
end;
$fn$;
revoke execute on function empresarial.lead_documents_in_use(uuid) from public, anon, authenticated;
grant execute on function empresarial.lead_documents_in_use(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 9) Uma implantação viva por lead E por documento
-- -----------------------------------------------------------------------------
create unique index if not exists adhesion_billing_implantacao_do_lead_por_doc
  on empresarial.adhesion_billing
     (origin_lead_id, coalesce(company_document_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where origin_lead_id is not null
    and billing_type = 'IMPLANTATION'
    and status <> 'CANCELLED';
drop index if exists empresarial.adhesion_billing_implantacao_do_lead;

-- -----------------------------------------------------------------------------
-- 10) O pagamento do funil vira a(s) cobrança(s) de Implantação paga(s)
--     (recriada a partir da 1041; o caminho de um CNPJ só não mudou)
-- -----------------------------------------------------------------------------
create or replace function empresarial.post_lead_implantation(p_lead_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_lead record;
  v_company record;
  v_doc uuid;
  v_id uuid;
  v_primeira uuid;
  v_dia date;
  v_forma text;
  v_p record;
  v_novas int := 0;
begin
  if auth.uid() is not null
     and not (public.is_admin_master() or empresarial.can_access_lead(p_lead_id)) then
    raise exception 'NOT_ALLOWED';
  end if;

  select id, company_id, implantation_paid_at, implantation_paid_cents,
         implantation_payment_method
    into v_lead
    from empresarial.commercial_leads where id = p_lead_id for update;
  if not found then raise exception 'LEAD_NOT_FOUND'; end if;
  if v_lead.company_id is null then raise exception 'NO_COMPANY'; end if;

  -- ---- 1052: pagamento por CNPJ → uma Implantação paga por CNPJ
  if exists (select 1 from empresarial.lead_implantation_payments where lead_id = p_lead_id)
     and exists (select 1 from empresarial._lead_paying_parts_raw(p_lead_id))
  then
    perform empresarial._lead_documents_to_company_raw(p_lead_id);

    for v_p in
      select pg.id as payment_id, pg.amount_cents, pg.paid_at, pg.payment_method, pg.billing_id,
             p.is_primary, p.doc_number, p.nickname, p.holders
        from empresarial._lead_paying_parts_raw(p_lead_id) p
        join empresarial.lead_implantation_payments pg
          on pg.lead_id = p_lead_id
         and pg.lead_document_id is not distinct from p.lead_document_id
       where p.pays
       order by p.ordem, p.doc_number
    loop
      v_id := null;
      select b.id into v_id
        from empresarial.adhesion_billing b
       where b.id = v_p.billing_id and b.status <> 'CANCELLED';
      if v_id is not null then
        v_primeira := coalesce(v_primeira, v_id);
        continue;
      end if;

      v_doc := null;
      select d.id into v_doc
        from empresarial.company_documents d
       where d.company_id = v_lead.company_id
         and case when v_p.is_primary then d.is_primary else d.doc_number = v_p.doc_number end
       limit 1;
      if v_doc is null then raise exception 'DOCUMENT_NOT_FOUND'; end if;

      v_dia := (v_p.paid_at at time zone 'America/Sao_Paulo')::date;
      v_forma := case v_p.payment_method
        when 'BOLETO' then 'boleto'
        when 'PIX' then 'Pix'
        when 'CARD' then 'cartão'
        when 'TRANSFER' then 'transferência'
        when 'CASH' then 'dinheiro'
        else null end;

      insert into empresarial.adhesion_billing
        (company_id, company_document_id, billing_type, reference_month,
         total_amount_cents, status, due_date, description, holders_covered,
         origin_lead_id)
      values
        (v_lead.company_id, v_doc, 'IMPLANTATION', date_trunc('month', v_dia)::date,
         v_p.amount_cents, 'PENDING', v_dia,
         'Implantação (1º pagamento) — registrada no funil'
           || coalesce(' · ' || v_forma, '')
           || ' · ' || v_p.nickname,
         v_p.holders, p_lead_id)
      returning id into v_id;

      perform empresarial._settle_billing_raw(v_id, v_p.paid_at);
      update empresarial.lead_implantation_payments
         set billing_id = v_id where id = v_p.payment_id;
      v_primeira := coalesce(v_primeira, v_id);
      v_novas := v_novas + 1;
    end loop;

    if v_primeira is null then raise exception 'NO_PAYMENT'; end if;
    if v_novas > 0 then
      insert into empresarial.commercial_lead_activities (lead_id, author_id, kind, note)
      values (p_lead_id, auth.uid(), 'NOTE',
              '1º pagamento (implantação) lançado nas cobranças da empresa, já pago: '
              || v_novas
              || case when v_novas = 1 then ' cobrança (por CNPJ).' else ' cobranças (uma por CNPJ).' end);
    end if;
    return v_primeira;
  end if;

  -- ---- um CNPJ só (1041, sem mudança)
  if v_lead.implantation_paid_at is null or coalesce(v_lead.implantation_paid_cents, 0) <= 0 then
    raise exception 'NO_PAYMENT';
  end if;

  select id into v_id
    from empresarial.adhesion_billing
   where origin_lead_id = p_lead_id
     and billing_type = 'IMPLANTATION'
     and status <> 'CANCELLED'
   limit 1;
  if v_id is not null then return v_id; end if;

  select id, contracted_holders into v_company
    from empresarial.companies where id = v_lead.company_id;
  select id into v_doc
    from empresarial.company_documents
   where company_id = v_lead.company_id and is_primary
   limit 1;

  v_dia := (v_lead.implantation_paid_at at time zone 'America/Sao_Paulo')::date;
  v_forma := case v_lead.implantation_payment_method
    when 'BOLETO' then 'boleto'
    when 'PIX' then 'Pix'
    when 'CARD' then 'cartão'
    when 'TRANSFER' then 'transferência'
    when 'CASH' then 'dinheiro'
    else null end;

  insert into empresarial.adhesion_billing
    (company_id, company_document_id, billing_type, reference_month,
     total_amount_cents, status, due_date, description, holders_covered,
     origin_lead_id)
  values
    (v_lead.company_id, v_doc, 'IMPLANTATION', date_trunc('month', v_dia)::date,
     v_lead.implantation_paid_cents, 'PENDING', v_dia,
     'Implantação (1º pagamento) — registrada no funil'
       || coalesce(' · ' || v_forma, ''),
     v_company.contracted_holders, p_lead_id)
  returning id into v_id;

  perform empresarial._settle_billing_raw(v_id, v_lead.implantation_paid_at);

  insert into empresarial.commercial_lead_activities (lead_id, author_id, kind, note)
  values (p_lead_id, auth.uid(), 'NOTE',
          '1º pagamento (implantação) lançado nas cobranças da empresa, já pago.');
  return v_id;
end;
$fn$;
revoke execute on function empresarial.post_lead_implantation(uuid) from public, anon, authenticated;
grant execute on function empresarial.post_lead_implantation(uuid) to authenticated, service_role;

select public.audit_attach_all();

notify pgrst, 'reload schema';

-- Conferência (só leitura): esperado 2 · 2 · 1 · 1 · 0 · true · true · true
select
  (select count(*) from information_schema.tables
    where table_schema = 'empresarial'
      and table_name in ('lead_documents','lead_implantation_payments')) as tabelas_novas,
  (select count(*) from information_schema.columns
    where table_schema = 'empresarial' and table_name = 'company_documents'
      and column_name in ('contracted_holders','contracted_dependents')) as colunas_do_documento,
  (select count(*) from pg_trigger where tgname = 'lead_documents_proposta_travada') as trava_da_lista,
  (select count(*) from pg_indexes
    where schemaname = 'empresarial' and indexname = 'adhesion_billing_implantacao_do_lead_por_doc') as trava_por_documento,
  (select count(*) from pg_indexes
    where schemaname = 'empresarial' and indexname = 'adhesion_billing_implantacao_do_lead') as trava_antiga,
  not has_function_privilege('anon', 'empresarial.save_lead_documents(uuid,jsonb)', 'execute') as lista_sem_login_fechada,
  not has_function_privilege('anon', 'empresarial.set_lead_document_payment(uuid,uuid,bigint,date,text)', 'execute') as pagamento_sem_login_fechado,
  not has_function_privilege('authenticated', 'empresarial._lead_sync_implantation_seal(uuid)', 'execute') as selo_interno_fechado;
