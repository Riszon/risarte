-- =============================================================================
-- 0444 — O ACEITE DA NEGOCIAÇÃO ENCERRA A APRESENTAÇÃO (AP206)
--
-- Relato do dono (11/12/2026, produção, Cambé): uma apresentação comercial
-- iniciada em 09/12 seguia "Em atendimento há 49h" no quadro de Atendimento,
-- com a negociação aceita desde o mesmo dia.
--
-- Por quê: o atendimento da apresentação só era encerrado quando o cartão ia
-- para apresentado, follow-up, cancelado ou perdido (`commercial_set_stage`,
-- 0293/0389) ou quando a VENDA era concluída (gatilho da 0293). O aceite não
-- mexe no cartão: a coluna "Fechamento" do quadro é calculada, e a etapa
-- gravada continua "acontecendo agora". Enquanto o contrato não é assinado e
-- pago, o atendimento ficava aberto e o consultor "ocupado".
--
-- Decisão do dono (11/12/2026): o aceite encerra o atendimento da
-- apresentação, como a venda concluída. Se a negociação voltar para "em
-- negociação" depois, o atendimento NÃO reabre: a apresentação aconteceu.
--
-- Um gatilho na NEGOCIAÇÃO, e não uma linha a mais no `accept_negotiation`:
-- vale para todo caminho que leva a negociação a "aceita" (o aceite direto e
-- a autorização do Gerente), e não obriga a recriar a função do aceite.
--
-- ⚠️ ESTE GATILHO NUNCA DERRUBA O ACEITE. Qualquer erro vira aviso no log do
-- banco (mesma regra do gatilho da venda, 0293).
--
-- Não mexe em dado ao rodar: o atendimento que já está preso se encerra pelo
-- botão Concluir do quadro. Nada apaga. Idempotente.
-- =============================================================================

create or replace function public.negotiation_accept_ends_presentation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appt record;
begin
  if not (new.status = 'aceita' and old.status is distinct from 'aceita') then
    return new;
  end if;

  for v_appt in
    select a.id
    from public.appointments a
    where a.client_id = new.client_id
      and a.type = 'commercial_presentation'
      and a.attendance = 'in_service'
  loop
    begin
      perform public.update_attendance(v_appt.id, 'done');
    exception
      when others then
        -- "Quem chamou conclui": quem aceita pode não ser quem chamou (o
        -- Gerente que autoriza, o Admin). O aceite É o fim da apresentação.
        if sqlerrm like '%NOT_CALLER%' then
          update public.appointments
             set attendance = 'done',
                 status = 'completed',
                 done_at = now(),
                 done_by = (select auth.uid())
           where id = v_appt.id
             and attendance = 'in_service';
        else
          raise warning 'negotiation_accept_ends_presentation (%): %', v_appt.id, sqlerrm;
        end if;
    end;
  end loop;
  return new;
exception
  when others then
    raise warning 'negotiation_accept_ends_presentation: %', sqlerrm;
    return new;
end;
$$;

revoke execute on function public.negotiation_accept_ends_presentation()
  from public, anon, authenticated;

drop trigger if exists plan_negotiations_accept_ends_presentation on public.plan_negotiations;
create trigger plan_negotiations_accept_ends_presentation
  after update of status on public.plan_negotiations
  for each row execute function public.negotiation_accept_ends_presentation();

notify pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- Conferência (só leitura). Esperado: 1 · 1 · false
-- A 4ª coluna é informação: quantas apresentações estão presas hoje com a
-- negociação já aceita (encerre pelo botão Concluir do Atendimento).
-- -----------------------------------------------------------------------------
select
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'negotiation_accept_ends_presentation') as funcao,
  (select count(*) from pg_trigger t
    where t.tgname = 'plan_negotiations_accept_ends_presentation' and not t.tgisinternal) as gatilho,
  has_function_privilege('anon', 'public.negotiation_accept_ends_presentation()', 'execute') as aberta_sem_login,
  (select count(*) from public.appointments a
    where a.type = 'commercial_presentation' and a.attendance = 'in_service'
      and exists (select 1 from public.plan_negotiations g
                   where g.client_id = a.client_id and g.status = 'aceita')) as presas_hoje;
