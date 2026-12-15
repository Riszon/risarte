-- DESFAZER a 4032 (só se precisar). Roda inteiro, de uma vez, no SQL Editor.
-- O cartão do contrato volta a ficar fora do Asaas, o parcelado na maquininha
-- volta a ser aceito e o "pagamento confirmado" volta a poder ser marcado à mão.
-- Antes, volte o código para a versão anterior: senão a tela esconde o que o banco aceita.
-- A coluna plan_negotiations.method_rule FICA (não apaga dado); só perde o padrão.

do $do$
declare d text := pg_get_functiondef('public._commercial_close_step_raw(uuid,text,boolean,uuid,text,uuid)'::regprocedure); orig text; a integer; b integer;
begin
  orig := d;
  a := position('  if p_source = ''manual'' and p_value and p_step in (''payment'', ''payment_confirmed'') and not public.is_admin_master()' in d);
  if a > 0 then
    b := position('-- 4032' in substr(d, a)) + a + length('-- 4032');
    d := substr(d, 1, a - 1) || ltrim(substr(d, b), chr(13) || chr(10));
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

do $do$
declare d text := pg_get_functiondef('public._auto_charge_billing(uuid)'::regprocedure); orig text; a integer; b integer;
begin
  orig := d;
  a := position('    when i.negotiation_id is not null and pn.method_rule = ''asa4''' in d);
  if a > 0 then
    b := position('-- 4032: o cartão do contrato novo' in d) + length('-- 4032: o cartão do contrato novo');
    d := substr(d, 1, a - 1) || ltrim(substr(d, b), chr(13) || chr(10));
  end if;
  a := position('    left join public.plan_negotiations pn on pn.id = i.negotiation_id -- 4032' in d);
  if a > 0 then
    b := a + length('    left join public.plan_negotiations pn on pn.id = i.negotiation_id -- 4032');
    d := substr(d, 1, a - 1) || ltrim(substr(d, b), chr(13) || chr(10));
  end if;
  if d <> orig then execute d; end if;
end;
$do$;

drop trigger if exists plan_negotiations_method_rule on public.plan_negotiations;
drop function if exists public.plan_negotiations_method_rule();
drop function if exists public.commercial_closing_mode(uuid);
drop function if exists public._negotiation_asaas_confirms(uuid);
alter table public.plan_negotiations alter column method_rule drop default;

-- Conferência (esperado: false · false · false)
select
  position('pn.method_rule' in (select prosrc from pg_proc where oid = 'public._auto_charge_billing(uuid)'::regprocedure)) > 0 as cartao_do_contrato,
  position('ASAAS_CONFIRMS' in (select prosrc from pg_proc
     where oid = 'public._commercial_close_step_raw(uuid,text,boolean,uuid,text,uuid)'::regprocedure)) > 0 as recusa_a_mao,
  exists (select 1 from pg_trigger where tgname = 'plan_negotiations_method_rule' and not tgisinternal) as gatilho;
