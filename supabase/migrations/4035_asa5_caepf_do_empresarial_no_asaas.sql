-- =============================================================================
-- 4035 — ASA5: O CAEPF DO EMPRESARIAL NO ASAAS (relato OC-00052, AP224)
-- =============================================================================
-- O caso: a mensalidade de uma empresa de produtor rural não saía no Asaas
-- ("O CPF/CNPJ informado é inválido"). O documento era um CAEPF cadastrado com
-- o tipo CNPJ (o padrão da tela, que só conferia o tamanho). A regra do CAEPF
-- (decisão 4 da 4023: CNPJ da matriz, senão o CPF do responsável) só vale para
-- documento com o tipo CAEPF, então o número foi ao Asaas como CNPJ.
--
-- O que muda aqui (o cadastro passou a conferir os dígitos no app):
--   1. `_cnpj_ok`: o CNPJ pelos dígitos verificadores, no banco.
--   2. `corporate_charge_prepare`: com um CNPJ que não confere, para com o
--      motivo `documento_invalido` em vez de mandar ao Asaas (a geração no
--      Empresarial continua nunca falhando por causa do Asaas). Inserido por
--      âncora, sem reescrever a função (como a 4023 fez nas dela).
--   3. `corporate_charge_retry` ("Tentar de novo"): LÊ DE NOVO quem paga pelo
--      cadastro atual. Antes reenviava o documento gravado na cobrança, então
--      corrigir o cadastro não adiantava.
--
-- Idempotente. Rodar no treino antes (npm run treino:sql -- ensaiar/aplicar).
-- ⚠️ Rodar DEPOIS da 4034 (MED do Pix): a linha da lista da Central vem depois da dela.
-- =============================================================================

-- 1) O CNPJ pelos dígitos verificadores (o mesmo cálculo de `isValidCnpj`).
create or replace function public._cnpj_ok(p text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  d text := regexp_replace(coalesce(p, ''), '\D', '', 'g');
  w1 int[] := array[5,4,3,2,9,8,7,6,5,4,3,2];
  w2 int[] := array[6,5,4,3,2,9,8,7,6,5,4,3,2];
  s integer;
  r integer;
  dv1 integer;
  dv2 integer;
  i integer;
begin
  if length(d) <> 14 or d ~ '^(\d)\1{13}$' then return false; end if;
  s := 0;
  for i in 1..12 loop s := s + substr(d, i, 1)::int * w1[i]; end loop;
  r := s % 11;
  dv1 := case when r < 2 then 0 else 11 - r end;
  s := 0;
  for i in 1..13 loop
    s := s + (case when i = 13 then dv1 else substr(d, i, 1)::int end) * w2[i];
  end loop;
  r := s % 11;
  dv2 := case when r < 2 then 0 else 11 - r end;
  return dv1 = substr(d, 13, 1)::int and dv2 = substr(d, 14, 1)::int;
end;
$$;
revoke execute on function public._cnpj_ok(text) from public, anon, authenticated;

-- 2) A preparação para antes do Asaas quando o CNPJ não confere.
-- A função pode ter sido gravada com fim de linha do Windows (CRLF) — é o caso
-- do treino, aplicado do PC: a âncora é procurada nas duas formas.
do $do$
declare
  d text := pg_get_functiondef('public.corporate_charge_prepare(uuid, boolean)'::regprocedure);
  nl text := chr(10);
  anchor text;
  extra text;
begin
  if position('documento_invalido' in d) > 0 then
    return; -- já aplicada
  end if;
  if position(chr(13) || chr(10) in d) > 0 then nl := chr(13) || chr(10); end if;
  anchor := '    return jsonb_build_object(''motivo'', ''sem_documento_aceito'');' || nl || '  end if;';
  if position(anchor in d) = 0 then
    raise exception '4035: não achei a âncora em corporate_charge_prepare (a função mudou depois da 4023); nada foi alterado';
  end if;
  extra := replace($n$  -- 4035 (OC-00052): CNPJ que não confere (um CAEPF com o tipo CNPJ, por exemplo)
  -- para aqui, com o motivo, em vez de ir ao Asaas e voltar recusado.
  if length(py.doc) = 14 and not public._cnpj_ok(py.doc) then
    return jsonb_build_object('motivo', 'documento_invalido');
  end if;$n$, chr(10), nl);
  d := replace(d, anchor, anchor || nl || extra);
  execute d;
end;
$do$;

-- 3) "Tentar de novo" lê de novo quem paga.
create or replace function public.corporate_charge_retry(p_charge_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  cc public.corporate_charges%rowtype;
  b empresarial.adhesion_billing%rowtype;
  py record;
  v_desc text;
begin
  if not public._corporate_can_manage() then raise exception 'NOT_ALLOWED'; end if;
  perform 1 from public.charges
   where id = p_charge_id and status = 'erro_emissao' and source_type in ('corporate_implementation', 'corporate_monthly')
   for update;
  if not found then raise exception 'CHARGE_NOT_RETRYABLE'; end if;
  select * into cc from public.corporate_charges where charge_id = p_charge_id;
  if cc.charge_id is null then raise exception 'CHARGE_NOT_RETRYABLE'; end if;

  -- Quem paga, pelo cadastro de AGORA (a mesma regra da preparação).
  select * into py from public._corporate_payer_of(cc.billing_id);
  if py.doc is null or py.doc !~ '^([0-9]{11}|[0-9]{14})$'
     or (length(py.doc) = 11 and not public._cpf_ok(py.doc)) then
    raise exception 'PAYER_NO_DOCUMENT';
  end if;
  if length(py.doc) = 14 and not public._cnpj_ok(py.doc) then
    raise exception 'PAYER_DOCUMENT_INVALID';
  end if;
  if py.email is null and py.phone is null then raise exception 'PAYER_NO_CONTACT'; end if;

  update public.corporate_charges
     set payer_document = py.doc, payer_name = left(py.name, 200),
         payer_email = py.email, payer_phone = py.phone, payer_source = py.source
   where charge_id = p_charge_id;

  -- A descrição leva o "referente ao CAEPF…" quando o pagador mudou para a
  -- matriz ou para o responsável (a mesma conta da preparação).
  select * into b from empresarial.adhesion_billing where id = cc.billing_id;
  v_desc := left(coalesce(nullif(btrim(coalesce(b.description, '')), ''),
                          case when cc.kind = 'implantacao' then 'Implantação — Risarte Empresarial' else 'Mensalidade — Risarte Empresarial' end)
                 || coalesce(' (' || py.note || ')', ''), 400);

  update public.charges set status = 'emitindo', error_code = null, description = v_desc
   where id = p_charge_id;

  if py.doc is distinct from cc.payer_document then
    insert into public.audit_logs (user_id, clinic_id, action, entity_type, entity_id, details)
    values ((select auth.uid()), null, 'update', 'corporate_charge', p_charge_id::text,
            jsonb_build_object('payer_source_before', cc.payer_source, 'payer_source', py.source, 'retry', true));
  end if;
  return p_charge_id;
end;
$$;
revoke execute on function public.corporate_charge_retry(uuid) from public, anon, authenticated;
grant execute on function public.corporate_charge_retry(uuid) to authenticated;

-- 4) A lista "Antes de ligar: o cadastro das empresas" (Central › Empresarial)
-- passa a mostrar a empresa cujo documento do tipo CNPJ não confere — é como
-- se acham as outras empresas na situação do OC-00052. Recriada inteira: só a
-- 4023 a tinha escrito; as três partes antigas não mudaram.
create or replace function public._corporate_pending_registrations()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x->>'empresa', x->>'problema'), '[]'::jsonb) from (
    select jsonb_build_object('company_id', co.id, 'empresa', coalesce(co.trade_name, co.legal_name),
             'problema', 'sem_documento_aceito', 'detalhe', d.doc_type || ' ' || d.doc_formatted) x
      from empresarial.companies co
      join empresarial.company_documents d on d.company_id = co.id and d.doc_type in ('CAEPF', 'CNO', 'NIF')
     where co.status = 'ACTIVE'
       and not exists (select 1 from empresarial.company_documents m where m.company_id = co.id and m.is_primary and m.doc_type = 'CNPJ')
       and not coalesce(public._cpf_ok(public.cpf_digits(co.responsible_cpf)), false)
    union all
    select jsonb_build_object('company_id', co.id, 'empresa', coalesce(co.trade_name, co.legal_name),
             'problema', 'documento_invalido', 'detalhe', 'CNPJ ' || coalesce(d.doc_formatted, d.doc_number))
      from empresarial.companies co
      join empresarial.company_documents d on d.company_id = co.id and d.doc_type = 'CNPJ'
     where co.status = 'ACTIVE'
       and not public._cnpj_ok(d.doc_number)
    union all
    select jsonb_build_object('company_id', co.id, 'empresa', coalesce(co.trade_name, co.legal_name),
             'problema', 'documento_invalido', 'detalhe', 'CNPJ ' || co.cnpj)
      from empresarial.companies co
     where co.status = 'ACTIVE'
       and not exists (select 1 from empresarial.company_documents d where d.company_id = co.id)
       and length(public.cpf_digits(co.cnpj)) = 14
       and not public._cnpj_ok(co.cnpj)
    union all
    select jsonb_build_object('company_id', co.id, 'empresa', coalesce(co.trade_name, co.legal_name),
             'problema', 'sem_contato', 'detalhe', 'Sem e-mail e sem celular do responsável')
      from empresarial.companies co
     where co.status = 'ACTIVE'
       and nullif(btrim(coalesce(co.responsible_email, '')), '') is null
       and nullif(btrim(coalesce(co.responsible_phone, '')), '') is null
    union all
    select jsonb_build_object('company_id', co.id, 'empresa', coalesce(co.trade_name, co.legal_name),
             'problema', 'outro_pagador_sem_contato', 'detalhe', e.full_name)
      from empresarial.employees e join empresarial.companies co on co.id = e.company_id
     where co.status = 'ACTIVE' and e.status = 'ACTIVE' and e.dependents_payer = 'OUTRO'
       and nullif(btrim(coalesce(e.dependents_payer_email, '')), '') is null
       and nullif(btrim(coalesce(e.dependents_payer_phone, '')), '') is null
  ) s;
$$;
revoke execute on function public._corporate_pending_registrations() from public, anon, authenticated;

-- A lista da Central (uma linha a mais, por âncora, logo depois da 4034).
-- ⚠️ Esta migração nasceu como 4034 e foi renumerada: a 4034 é o MED do Pix.
do $do$
declare d text := pg_get_functiondef('public.gateway_asaas_migrations()'::regprocedure); orig text;
begin
  orig := d;
  if position($n$('4035',$n$ in d) = 0 then
    if position($v$('4034', 'O MED do Pix', 'table', 'gateway_balance_blocks', 40)$v$ in d) = 0 then
      raise notice '4035: a lista da Central não tem a linha da 4034; a 4035 não entrou na lista';
    else
      d := replace(d,
        $v$('4034', 'O MED do Pix', 'table', 'gateway_balance_blocks', 40)$v$,
        $v$('4034', 'O MED do Pix', 'table', 'gateway_balance_blocks', 40),$v$ || chr(10) ||
        $n$    ('4035', 'O CAEPF do Empresarial no Asaas', 'fn', '_cnpj_ok', 41)$n$);
    end if;
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

-- Conferência (esperado: true · true · true · 0 · true)
select
  public._cnpj_ok('11222333000181') and not public._cnpj_ok('11222333000193') as cnpj_confere,
  position('documento_invalido' in pg_get_functiondef('public.corporate_charge_prepare(uuid, boolean)'::regprocedure)) > 0 as preparo_para,
  position('_corporate_payer_of' in pg_get_functiondef('public.corporate_charge_retry(uuid)'::regprocedure)) > 0 as tentar_de_novo_le_de_novo,
  (select count(*) from pg_proc p where p.oid in (
     'public._cnpj_ok(text)'::regprocedure,
     'public.corporate_charge_retry(uuid)'::regprocedure,
     'public.corporate_charge_prepare(uuid, boolean)'::regprocedure)
     and has_function_privilege('anon', p.oid, 'execute')) as abertas_sem_login,
  exists (select 1 from public.gateway_asaas_migrations() g where g.code = '4035') as na_lista_da_central;
