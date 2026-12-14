-- =============================================================================
-- 0445 — FINALIZAR A APRESENTAÇÃO EXIGE O RESUMO (AP206, correção)
--
-- Pedido do dono (14/12/2026): o cliente tem de sair de "Em atendimento"
-- quando a apresentação comercial TERMINA, não só quando ele aceita o plano
-- (ele pode demorar a aceitar, e o lugar precisa ficar livre). E finalizar
-- exige SEMPRE o resumo da apresentação preenchido: "deixar para depois é
-- fácil ninguém preencher mais o resumo".
--
-- O banco já conclui o atendimento quando o cartão do funil vai para
-- "apresentado" (`commercial_set_stage`, 0293/0389). O que faltava era o botão
-- no cockpit (entrega de tela, versão 0.512.0) e esta trava.
--
-- A trava é um gatilho no CARTÃO, e não uma linha a mais no
-- `commercial_set_stage`: vale para todo caminho que leve o cartão a
-- "apresentado", e não obriga a recriar a função (que carrega a 0293 e a 0389).
--
-- O que conta como resumo: o da apresentação do cliente
-- (`commercial_presentations`) ou o da apresentação de um plano complementar
-- dele (`plan_complement_presentations`). O banco é o piso; a tela confere a
-- apresentação certa.
--
-- Só confere a PASSAGEM para "apresentado". Cartão que já está lá não é tocado,
-- e follow-up, cancelado e perdido continuam sem exigir o resumo.
--
-- O gatilho do aceite (0444) continua valendo como rede de segurança.
--
-- Não mexe em dado ao rodar. Nada apaga. Idempotente.
-- =============================================================================

create or replace function public.commercial_card_finish_requires_summary()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (new.stage = 'apresentado' and old.stage is distinct from 'apresentado') then
    return new;
  end if;

  if exists (
    select 1 from public.commercial_presentations p
     where p.client_id = new.client_id
       and coalesce(btrim(p.summary), '') <> ''
  ) or exists (
    select 1 from public.plan_complement_presentations c
     where c.client_id = new.client_id
       and coalesce(btrim(c.summary), '') <> ''
  ) then
    return new;
  end if;

  raise exception 'SUMMARY_REQUIRED';
end;
$$;

revoke execute on function public.commercial_card_finish_requires_summary()
  from public, anon, authenticated;

drop trigger if exists commercial_cards_finish_requires_summary on public.commercial_cards;
create trigger commercial_cards_finish_requires_summary
  before update of stage on public.commercial_cards
  for each row execute function public.commercial_card_finish_requires_summary();

notify pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- Conferência (só leitura). Esperado: 1 · 1 · false
-- A 4ª coluna é informação: quantas apresentações estão acontecendo agora sem
-- o resumo salvo (não vão finalizar até o consultor salvar o resumo).
-- -----------------------------------------------------------------------------
select
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'commercial_card_finish_requires_summary') as funcao,
  (select count(*) from pg_trigger t
    where t.tgname = 'commercial_cards_finish_requires_summary' and not t.tgisinternal) as gatilho,
  has_function_privilege('anon', 'public.commercial_card_finish_requires_summary()', 'execute') as aberta_sem_login,
  (select count(*) from public.commercial_cards k
    where k.stage = 'acontecendo_agora'
      and not exists (select 1 from public.commercial_presentations p
                       where p.client_id = k.client_id
                         and coalesce(btrim(p.summary), '') <> '')) as acontecendo_sem_resumo;
