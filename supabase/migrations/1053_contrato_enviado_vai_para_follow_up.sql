-- 1053 — O CONTRATO ENVIADO TAMBÉM LEVA A EMPRESA PARA FOLLOW-UP
--
-- Relato do dono (01/12/2026): a empresa recebeu proposta e contrato e o
-- cartão ficou em "Apresentado". Causa: o gatilho da 1010 só avançava com a
-- PROPOSTA marcada no envio, e o envio pela assinatura digital registra só
-- "Contrato" e "Documentos adicionais" (decisão de 02/11/2026).
--
-- Decisão do dono (01/12/2026): quem recebeu o contrato para assinar está em
-- negociação. Enviar a proposta OU o contrato leva o cartão para Follow-up.
-- Continua valendo: nunca para trás; quem já está em Follow-up ou fechado não
-- muda; mandar só a apresentação, o boleto ou outro documento não avança.
--
-- Espelho no app: `moveParaFollowUp` (src/lib/empresarial/envio.ts). A régua
-- `envio-empresarial.test.ts` lê ESTA migração.
--
-- Idempotente. Não cria tabela.

create or replace function empresarial.advance_lead_on_dispatch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  fase text;
begin
  -- Mandar só a apresentação é conversa, não negociação. A proposta ou o
  -- contrato na mão da empresa é negociação.
  if not ('PROPOSAL' = any (new.items) or 'CONTRACT' = any (new.items)) then
    return new;
  end if;

  select l.stage into fase
  from empresarial.commercial_leads l
  where l.id = new.lead_id;

  -- Nunca para trás: quem já está fechado não volta a negociar porque alguém
  -- registrou um envio antigo.
  if fase in ('CAPTURE','CONTACT','MEETING_SCHEDULED','PRESENTED','PROPOSAL_SENT') then
    update empresarial.commercial_leads
       set stage = 'FOLLOW_UP'
     where id = new.lead_id;
  end if;

  return new;
end;
$fn$;
revoke execute on function empresarial.advance_lead_on_dispatch() from public, anon, authenticated;

-- O gatilho já existe desde a 1010; recriado para a migração se bastar.
drop trigger if exists lead_dispatches_advance on empresarial.lead_dispatches;
create trigger lead_dispatches_advance
  after insert on empresarial.lead_dispatches
  for each row execute function empresarial.advance_lead_on_dispatch();

-- Quem já recebeu o contrato e ficou parado antes do Follow-up vai para lá
-- (o mesmo que o gatilho faria). Não apaga nada; só muda a fase.
update empresarial.commercial_leads l
   set stage = 'FOLLOW_UP'
 where l.stage in ('CAPTURE','CONTACT','MEETING_SCHEDULED','PRESENTED','PROPOSAL_SENT')
   and exists (
     select 1 from empresarial.lead_dispatches d
      where d.lead_id = l.id
        and 'CONTRACT' = any (d.items)
   );

notify pgrst, 'reload schema';

-- Conferência (só leitura): esperado true · 1 · 0 · true
select
  position('''CONTRACT'' = any (new.items)' in
    pg_get_functiondef('empresarial.advance_lead_on_dispatch()'::regprocedure)) > 0 as regra_nova,
  (select count(*) from pg_trigger where tgname = 'lead_dispatches_advance') as gatilho,
  (select count(*) from empresarial.commercial_leads l
    where l.stage in ('CAPTURE','CONTACT','MEETING_SCHEDULED','PRESENTED','PROPOSAL_SENT')
      and exists (select 1 from empresarial.lead_dispatches d
                   where d.lead_id = l.id and 'CONTRACT' = any (d.items))) as parados_com_contrato,
  not has_function_privilege('anon', 'empresarial.advance_lead_on_dispatch()', 'execute') as sem_login_fechada;
