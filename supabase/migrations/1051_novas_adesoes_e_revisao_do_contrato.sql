-- =============================================================================
-- 1051 — NOVAS ADESÕES PAGAM A IMPLANTAÇÃO + REVISÃO DO CONTRATO E DA PROPOSTA
--        (Empresarial 0.113.0, 30/11/2026)
--
-- Pedido do dono: "Deve ficar claro que toda nova adesão será pago primeiro a
-- implantação e posteriormente as mensalidades. Aproveite e faça uma revisão
-- no contrato e na proposta que é enviado para empresa."
--
-- Decisões dele (30/11/2026; plano e texto aprovados em
-- docs/risarte-empresarial/NOVAS-ADESOES-E-REVISAO-PLANO.md e
-- CONTRATO-TEXTO-PROPOSTO.md):
--   N1/N2. a implantação cobra titulares e dependentes SEMPRE; a opção "só os
--          titulares" saiu da proposta;
--   N3.    vale para contratos NOVOS: proposta assinada e empresa já criada
--          continuam com o que combinaram (mudam pela revisão de contrato);
--   N5.    dependente que entra sem mudar o valor do pacote não paga;
--   N6.    o atraso da cobrança À PARTE (dependentes pagos pelo titular ou
--          por outro pagador) atinge só aqueles dependentes, não a empresa.
--
-- O QUE MUDA NO BANCO:
--   1. lead_qualification.implantation_includes_dependents: padrão TRUE, e as
--      propostas AINDA NÃO ASSINADAS com dependentes passam a TRUE;
--   2. employees.dependents_suspended_at: os dependentes deste titular estão
--      suspensos por atraso da cobrança à parte;
--   3. mark_overdue_and_suspend / refresh_company_suspension / reverse_billing:
--      a cobrança à parte não suspende mais a empresa — suspende os
--      dependentes dela (_sync_dependents_suspension);
--   4. o modelo de contrato DA REDE recebe o texto aprovado (16 cláusulas, com
--      os campos novos {{valores}}, {{base_de_cobranca}} e
--      {{carencia_do_programa}}); dois blocos do texto da proposta da rede.
--
-- Nada é apagado. O texto anterior do contrato fica na trilha de auditoria
-- (audit_capture) e em docs/risarte-empresarial/CONTRATO-TEXTO-PROPOSTO.md.
-- Idempotente.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. A implantação cobra os dependentes sempre (propostas novas e abertas)
-- -----------------------------------------------------------------------------
alter table empresarial.lead_qualification
  alter column implantation_includes_dependents set default true;

-- Só as propostas ainda NÃO assinadas (a assinada está travada pela 1041 e
-- segue o que combinou — N3).
update empresarial.lead_qualification q
   set implantation_includes_dependents = true
  from empresarial.commercial_leads l
 where l.id = q.lead_id
   and l.contract_signed_at is null
   and q.includes_dependents is true
   and q.implantation_includes_dependents is distinct from true;

-- -----------------------------------------------------------------------------
-- 2. Os dependentes suspensos pelo atraso da cobrança à parte
-- -----------------------------------------------------------------------------
alter table empresarial.employees
  add column if not exists dependents_suspended_at timestamptz;

comment on column empresarial.employees.dependents_suspended_at is
  'Preenchido pelo SISTEMA quando a cobrança à parte dos dependentes deste '
  'titular (adhesion_billing.employee_id, 1049) está em atraso além da '
  'carência (1051). Os benefícios dos dependentes dele ficam bloqueados; o '
  'titular e a empresa não. Volta a nulo quando não há mais cobrança em atraso.';

-- Põe e tira a suspensão dos dependentes, pela mesma régua da empresa:
-- suspende com atraso além da carência; libera quando não resta nenhuma
-- cobrança à parte em atraso.
create or replace function empresarial._sync_dependents_suspension(
  p_company_id uuid default null,
  p_grace_days int default 5
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare v_suspensos int := 0;
begin
  update empresarial.employees e
     set dependents_suspended_at = now()
   where e.dependents_suspended_at is null
     and (p_company_id is null or e.company_id = p_company_id)
     and exists (
       select 1 from empresarial.adhesion_billing b
        where b.employee_id = e.id
          and b.status = 'OVERDUE'
          and b.due_date is not null
          and b.due_date < public.today_br() - coalesce(p_grace_days, 5)
     );
  get diagnostics v_suspensos = row_count;

  update empresarial.employees e
     set dependents_suspended_at = null
   where e.dependents_suspended_at is not null
     and (p_company_id is null or e.company_id = p_company_id)
     and not exists (
       select 1 from empresarial.adhesion_billing b
        where b.employee_id = e.id
          and b.status = 'OVERDUE'
     );

  return v_suspensos;
end $$;

revoke execute on function empresarial._sync_dependents_suspension(uuid, int) from public, anon, authenticated;
grant execute on function empresarial._sync_dependents_suspension(uuid, int) to service_role;

-- -----------------------------------------------------------------------------
-- 3. A rotina de inadimplência: a cobrança à parte não suspende a empresa
--    (recriada a partir da 1029; só mudam o filtro employee_id e a chamada)
-- -----------------------------------------------------------------------------
create or replace function empresarial.mark_overdue_and_suspend(p_grace_days integer default 5)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_suspended int := 0;
begin
  -- AP16: suspender empresa por atraso é ato do gestor do programa (ou rotina).
  if auth.uid() is not null
     and not (public.is_admin_master() or empresarial.is_program_finance()) then
    raise exception 'NOT_ALLOWED';
  end if;

  update empresarial.adhesion_billing
    set status = 'OVERDUE'
  where status = 'PENDING'
    and due_date is not null
    and due_date < current_date;

  -- 1051: só a cobrança DA EMPRESA (employee_id nulo) suspende a empresa.
  with overdue as (
    select distinct b.company_id
    from empresarial.adhesion_billing b
    where b.status = 'OVERDUE'
      and b.employee_id is null
      and b.due_date is not null
      and b.due_date < current_date - p_grace_days
  )
  update empresarial.companies c
    set status = 'SUSPENDED',
        auto_suspended_at = now()
  from overdue o
  where c.id = o.company_id and c.status = 'ACTIVE';
  get diagnostics v_suspended = row_count;

  -- 1051: a cobrança à parte suspende só os dependentes dela.
  perform empresarial._sync_dependents_suspension(null, p_grace_days);

  return v_suspended;
end $$;

revoke execute on function empresarial.mark_overdue_and_suspend(integer) from public, anon, authenticated;
grant execute on function empresarial.mark_overdue_and_suspend(integer) to authenticated, service_role;

-- (recriada a partir da 1005; só mudam o filtro employee_id e a chamada)
create or replace function empresarial.refresh_company_suspension(p_company_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Só desfaz a suspensão que o SISTEMA aplicou por inadimplência.
  update empresarial.companies c
    set status = 'ACTIVE',
        auto_suspended_at = null
  where c.id = p_company_id
    and c.status = 'SUSPENDED'
    and c.auto_suspended_at is not null
    and not exists (
      select 1 from empresarial.adhesion_billing b
      where b.company_id = p_company_id
        and b.employee_id is null
        and b.status = 'OVERDUE'
    );

  -- 1051: e os dependentes da cobrança à parte, nos dois sentidos.
  perform empresarial._sync_dependents_suspension(p_company_id, 5);
end $$;

revoke execute on function empresarial.refresh_company_suspension(uuid) from public, anon, authenticated;
grant execute on function empresarial.refresh_company_suspension(uuid) to service_role;

-- O estorno (reverse_billing, 1029) volta a suspender a empresa que continua
-- devendo. O trecho ganha o mesmo filtro, por âncora, sem reescrever a função
-- (como a 4023 fez com guard_lead_signatures). Âncora não achada = erro.
do $$
declare
  v_def text;
  v_novo text;
begin
  select pg_get_functiondef(p.oid) into v_def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'empresarial' and p.proname = 'reverse_billing';
  if v_def is null then
    raise exception '1051: reverse_billing não encontrada';
  end if;
  if v_def ~ 'b\.employee_id is null\s+and b\.status = ''OVERDUE''' then
    return; -- já aplicada
  end if;
  v_novo := regexp_replace(
    v_def,
    '(where b\.company_id = v_bill\.company_id\s+)(and b\.status = ''OVERDUE'')',
    '\1and b.employee_id is null and b.status = ''OVERDUE'''
  );
  if v_novo = v_def then
    raise exception '1051: âncora do estorno não encontrada em reverse_billing';
  end if;
  execute v_novo;
end $$;

-- Acerto do que já existe: empresa suspensa SÓ por cobrança à parte volta a
-- ativa, e os dependentes dela ficam suspensos no lugar.
do $$
declare r record;
begin
  for r in
    select id from empresarial.companies
     where status = 'SUSPENDED' and auto_suspended_at is not null
  loop
    perform empresarial.refresh_company_suspension(r.id);
  end loop;
  perform empresarial._sync_dependents_suspension(null, 5);
end $$;

-- -----------------------------------------------------------------------------
-- 4. O texto aprovado no modelo de contrato DA REDE
--    Só entra se o modelo ainda não tem o texto novo e não foi editado depois
--    da aprovação (30/11/2026). Editado depois = não mexe; a conferência diz.
-- -----------------------------------------------------------------------------
update empresarial.contract_templates
   set title = 'INSTRUMENTO PARTICULAR DE PARCERIA PARA ADESÃO AO PROGRAMA RISARTE EMPRESARIAL – BENEFÍCIOS E DESCONTOS EM SERVIÇOS ODONTOLÓGICOS',
       sections = $modelo$[
 {
  "titulo": "CLÁUSULA PRIMEIRA",
  "corpo": "o presente contrato tem como objeto a prestação continuada de tratamentos no âmbito odontológico pelo CONTRATADO, por meio do **PROGRAMA RISARTE EMPRESARIAL (PRE)**, com abrangência {{abrangencia}}, nas clínicas da rede RISARTE, compreendendo os procedimentos sem custo e os procedimentos com desconto relacionados no Anexo I do presente instrumento, conforme a proposta comercial aceita pela CONTRATANTE;\nParágrafo primeiro: a participação no Programa Risarte Empresarial se dá por adesão, tornando-se beneficiários os Titulares indicados pela CONTRATANTE, bem como os seus dependentes que aderirem ao Programa;\nParágrafo segundo: o benefício de cada procedimento (sem custo ou com desconto), para quem ele vale (Titular e/ou Dependente), o limite de uso e a carência são os definidos no Anexo I;\nParágrafo terceiro: não será aplicado desconto sobre os custos de laboratório de próteses, aparelhos ortopédicos e ortodônticos (exceto aparelhos ortodônticos tradicionais), alinhadores invisíveis (Invisalign) e/ou produtos e medicações para harmonização orofacial;\nParágrafo quarto: os custos de laboratório de próteses e/ou de produtos de harmonização orofacial poderão ser divididos em até 6 (seis) pagamentos, por boleto bancário;\nParágrafo quinto: o Programa Risarte Empresarial é um programa de benefícios e descontos em serviços odontológicos prestados nas clínicas da rede RISARTE; não é plano de saúde nem seguro, e os benefícios são os relacionados no Anexo I, nas condições ali descritas;"
 },
 {
  "titulo": "CLÁUSULA SEGUNDA",
  "corpo": "a CONTRATANTE disponibilizará a adesão ao Programa Risarte Empresarial aos seus sócios e Titulares, e aos respectivos dependentes;\nParágrafo primeiro: poderão ser inscritos como dependentes do Titular todos aqueles que fizerem parte do seu grupo familiar (ex.: genitores, cônjuge, filhos e netos) ou que tenham, devidamente comprovada, dependência econômica do Titular;\nParágrafo segundo: para a inclusão de Titulares ou dependentes, deverão ser apresentados à RISARTE, no ato da adesão, os seguintes documentos: cópia do RG e do CPF (que poderão ser substituídos pela CNH) e comprovante de residência; para dependentes menores de idade, cópia da certidão de nascimento e dos documentos dos genitores, ou do genitor que detiver a guarda; e, para pessoas com deficiência sob curatela, cópia do RG e do CPF da pessoa curatelada e do curador, bem como o termo de curatela;"
 },
 {
  "titulo": "CLÁUSULA TERCEIRA",
  "corpo": "as inclusões e exclusões de Titulares e dependentes deverão ser comunicadas à RISARTE, por escrito, até o dia 10 (dez) de cada mês; as comunicadas até essa data valem para a mensalidade do mês seguinte;\nParágrafo primeiro: para a inclusão, a CONTRATANTE fornecerá a relação escrita, com assinatura gerencial, contendo o nome completo, o CPF, a data de nascimento e o contato de cada Titular e/ou dependente, assumindo a responsabilidade pelas declarações prestadas, ficando assegurada à RISARTE a faculdade de solicitar a comprovação quando julgar necessário;\nParágrafo segundo: toda inclusão está sujeita ao pagamento da taxa de implantação prevista na cláusula quarta, e o novo beneficiário só passa a usufruir do Programa depois desse pagamento;\nParágrafo terceiro: após a exclusão do Titular ou do dependente, não será liberado novo tratamento, sendo concluídos somente os tratamentos já autorizados;\nParágrafo quarto: a CONTRATANTE poderá solicitar a suspensão do atendimento de um Titular afastado temporariamente da empresa, ficando também interrompida a cobrança relativa a ele; para tanto, deverá informar a RISARTE e comprovar documentalmente o afastamento, na forma da legislação previdenciária;\nParágrafo quinto: a suspensão mencionada acima atinge, também, os dependentes do Titular;\nParágrafo sexto: mensalmente, a RISARTE enviará à CONTRATANTE o relatório dos Titulares e dependentes vinculados a ela, junto com a cobrança da mensalidade; havendo divergência, cabe à CONTRATANTE solicitar a correção à RISARTE;"
 },
 {
  "titulo": "CLÁUSULA QUARTA",
  "corpo": "{{valores}};\nParágrafo primeiro: é devida a taxa de implantação, em pagamento único, no valor correspondente a 1 (uma) mensalidade de cada adesão, de Titulares e de dependentes, a ser paga no ato da assinatura do presente instrumento; a taxa de implantação não se confunde com a mensalidade e não a quita;\nParágrafo segundo: toda nova adesão ao Programa feita depois da assinatura do presente instrumento, de Titular ou de dependente, paga primeiro a taxa de implantação, no valor de 1 (uma) mensalidade da respectiva adesão, e somente depois as mensalidades; o novo beneficiário passa a usufruir do Programa após o pagamento da implantação, observadas as carências; quando a inclusão de dependente alterar o pacote da família, da adesão individual para a familiar ou para além do pacote familiar, a implantação devida é a do novo pacote, em seu valor integral; o dependente incluído sem alteração do valor do pacote familiar já contratado não paga nova implantação;\nParágrafo terceiro: paga a implantação, as mensalidades vencem todo dia {{dia_vencimento}} de cada mês e quitam os serviços do mês seguinte;\nParágrafo quarto: {{base_de_cobranca}};\nParágrafo quinto: as adesões que ultrapassarem a quantidade contratada serão formalizadas por termo de inclusão, que indicará a quantidade incluída, o novo valor mensal e a taxa de implantação correspondente, e passará a integrar o presente instrumento;\nParágrafo sexto: o atraso superior a 15 (quinze) dias no pagamento de qualquer valor devido dá à RISARTE o direito de suspender os serviços prestados aos beneficiários vinculados à cobrança em atraso, após a comunicação da inadimplência, até a efetiva regularização, sem prejuízo das providências para a cobrança do débito; o atraso superior a 30 (trinta) dias autoriza a rescisão, na forma da cláusula décima terceira;\nParágrafo sétimo: na hipótese de regularização do pagamento após a suspensão dos serviços por atraso nas mensalidades, a RISARTE terá o prazo de 10 (dez) dias para atualizar no sistema a situação do beneficiário;\nParágrafo oitavo: o valor poderá ser descontado da folha de pagamento de cada Titular, tanto a mensalidade do próprio Titular quanto a de seus dependentes, de acordo com a política interna da CONTRATANTE, que repassará tais valores diretamente ao CONTRATADO;\nParágrafo nono: as cobranças previstas neste instrumento poderão ser emitidas pelo CONTRATADO ou por empresa parceira por ele indicada, inclusive por meio de instituição de pagamento, valendo a quitação dada por qualquer deles; a taxa de implantação poderá ser faturada diretamente pela empresa parceira responsável pela implantação do Programa;\nParágrafo décimo: por indicação da CONTRATANTE, a taxa de implantação e a mensalidade dos dependentes de um Titular poderão ser cobradas à parte, em nome do próprio Titular ou de outro pagador por ele indicado, permanecendo as demais condições deste instrumento; o atraso dessa cobrança sujeita às medidas do parágrafo sexto somente os dependentes a que ela se refere, sem atingir o Titular nem os demais beneficiários da CONTRATANTE;"
 },
 {
  "titulo": "CLÁUSULA QUINTA",
  "corpo": "{{fidelidade}};\nParágrafo primeiro: a exclusão de Titulares, por requerimento da CONTRATANTE ou pela perda do vínculo com ela, será comunicada na forma da cláusula terceira, sem multa e sem prazo mínimo de permanência do Titular, deixando o Titular de ser cobrado a partir da mensalidade do mês seguinte; a taxa de implantação já paga não é devolvida;\nParágrafo segundo: a exclusão do Titular exclui, também, os seus dependentes;"
 },
 {
  "titulo": "CLÁUSULA SEXTA",
  "corpo": "as mensalidades do Programa Risarte Empresarial serão reajustadas anualmente, na data de aniversário da assinatura do presente instrumento, pela variação acumulada do Índice Nacional de Preços ao Consumidor Amplo (IPCA/IBGE) nos 12 (doze) meses anteriores, acrescida de 3% (três por cento);\nParágrafo primeiro: se a variação acumulada do IPCA no período for negativa, ela será considerada igual a zero, aplicando-se somente o acréscimo de 3% (três por cento);\nParágrafo segundo: na extinção do IPCA, será adotado o índice oficial que vier a substituí-lo;\nParágrafo terceiro: a taxa de implantação das novas adesões é calculada pela mensalidade vigente na data da inclusão;"
 },
 {
  "titulo": "CLÁUSULA SÉTIMA",
  "corpo": "a RISARTE poderá emitir documento individualizado para cada Titular e dependente cadastrados, servindo para a identificação no uso dos serviços;\nParágrafo primeiro: o documento é pessoal e intransferível a terceiros;\nParágrafo segundo: a utilização do documento por terceiros tornará o Titular responsável pelas despesas, que deverão ser custeadas como atendimento particular, sem nenhum benefício do Programa Risarte Empresarial;"
 },
 {
  "titulo": "CLÁUSULA OITAVA",
  "corpo": "são assegurados aos beneficiários do Programa Risarte Empresarial, na abrangência indicada na cláusula primeira do presente instrumento, os procedimentos odontológicos relacionados no Anexo I, nas condições ali descritas;\nParágrafo único: os beneficiários com mais de 60 (sessenta) anos de idade, as gestantes, as lactantes e as crianças de até 8 (oito) anos têm prioridade na marcação de consultas, exames e quaisquer outros procedimentos;"
 },
 {
  "titulo": "CLÁUSULA NONA",
  "corpo": "a CONTRATANTE e seus beneficiários passarão a usufruir os serviços prestados pela RISARTE após o pagamento da taxa de implantação e o cumprimento dos prazos de carência indicados no Anexo I; {{carencia_do_programa}};"
 },
 {
  "titulo": "CLÁUSULA DÉCIMA",
  "corpo": "os benefícios em procedimentos odontológicos do Programa Risarte Empresarial, sejam procedimentos sem custo ou procedimentos com desconto, para o Titular e/ou para o Dependente, são exclusivamente os relacionados no Anexo I do presente instrumento, que reproduz a lista de benefícios da proposta comercial aceita pela CONTRATANTE;\nParágrafo primeiro: nos procedimentos com desconto, o beneficiário paga o valor da tabela da unidade com o desconto indicado no Anexo I, e a forma de pagamento é acordada no momento do fechamento do tratamento;\nParágrafo segundo: o desconto vale para as parcelas pagas em dia; a parcela paga com atraso perde o desconto do Programa naquela parcela, permanecendo o desconto nas demais;\nParágrafo terceiro: os procedimentos não relacionados no Anexo I não fazem parte do Programa e, se realizados na RISARTE, serão pagos integralmente pelo beneficiário, pelo valor da tabela da unidade;\nParágrafo quarto: as demais vantagens do Programa e a participação no Riso+ Social, quando constarem da proposta comercial aceita pela CONTRATANTE, integram o presente instrumento nas condições nela descritas;"
 },
 {
  "titulo": "CLÁUSULA DÉCIMA PRIMEIRA",
  "corpo": "as documentações e os exames complementares, tais como tomografias, radiografias panorâmicas, documentações ortodônticas e exames laboratoriais, são realizados fora da RISARTE, em clínicas de radiologia e laboratórios, e os seus custos são de responsabilidade do Titular ou do Dependente, ainda que a RISARTE mantenha condições especiais com parceiros para esses serviços;\nParágrafo primeiro: também não fazem parte do Programa Risarte Empresarial: cirurgias buco-maxilo-faciais que necessitem de ambiente hospitalar; tratamentos clínicos experimentais; tratamentos ilícitos ou antiéticos, assim definidos sob o aspecto odontológico ou não reconhecidos pelas autoridades competentes; atendimentos em casos de cataclismos, guerras e comoções internas, quando declarados pela autoridade competente; e consultas domiciliares;\nParágrafo segundo: a contratação de qualquer destes serviços entre o beneficiário e outro profissional ou prestador não obriga a RISARTE ao seu pagamento, devendo os custos e a forma de pagamento ser acertados diretamente entre eles;"
 },
 {
  "titulo": "CLÁUSULA DÉCIMA SEGUNDA",
  "corpo": "o presente instrumento vigorará pelo prazo de 12 (doze) meses, com renovação automática por iguais períodos;\nParágrafo primeiro: a rescisão por iniciativa da CONTRATANTE observará o disposto na cláusula quinta do presente instrumento;\nParágrafo segundo: constituem causas de rescisão as hipóteses de omissão, inexatidão ou erro que tenham influído na aceitação deste contrato, bem como a fraude ou o dolo de qualquer das partes, independentemente de sua consumação ou da obtenção de vantagem ilícita por terceiros;"
 },
 {
  "titulo": "CLÁUSULA DÉCIMA TERCEIRA",
  "corpo": "o atraso superior a 30 (trinta) dias no pagamento de qualquer valor devido autoriza a rescisão do contrato de pleno direito, por cláusula resolutiva expressa, mediante comunicação à CONTRATANTE, sem prejuízo da cobrança do débito;"
 },
 {
  "titulo": "CLÁUSULA DÉCIMA QUARTA",
  "corpo": "o presente instrumento é reconhecido como título executivo extrajudicial, visto a sua certeza de exigibilidade e liquidez, conforme o art. 784, III do Código de Processo Civil;"
 },
 {
  "titulo": "CLÁUSULA DÉCIMA QUINTA",
  "corpo": "as partes tratarão os dados pessoais dos Titulares e dependentes exclusivamente para a execução do presente instrumento, na forma da Lei nº 13.709/2018 (LGPD);\nParágrafo primeiro: a CONTRATANTE declara que está autorizada a compartilhar com a RISARTE os dados dos Titulares e dependentes que indicar, e que os informou desse compartilhamento;\nParágrafo segundo: os dados de saúde decorrentes do atendimento odontológico pertencem ao prontuário do beneficiário, são protegidos por sigilo profissional e não serão compartilhados com a CONTRATANTE, que receberá apenas a relação de beneficiários e as informações necessárias à cobrança;\nParágrafo terceiro: cada parte responde pelos incidentes de segurança ocorridos em seus próprios sistemas e comunicará a outra, sem demora, o incidente que possa afetar os dados tratados em razão deste instrumento;"
 },
 {
  "titulo": "CLÁUSULA DÉCIMA SEXTA",
  "corpo": "para dirimir quaisquer dúvidas oriundas do presente contrato, é eleito o foro da comarca de Cambé/PR, com renúncia de qualquer outro;"
 }
]$modelo$::jsonb
 where lead_id is null
   and sections::text not like '%{{valores}}%'
   and updated_at < timestamptz '2026-12-01 00:00:00-03';

-- Os dois blocos do texto da proposta da rede — só quando o texto ainda é o
-- antigo, letra por letra (bloco editado pelo dono não é tocado).
update empresarial.proposal_templates t
   set sections = (
     select jsonb_agg(
       case
         when s->>'titulo' = 'O que está incluído' and s->>'corpo' = 'Avaliação clínica completa e plano de tratamento para cada titular e dependente, procedimentos preventivos cobertos pelo programa e desconto em todo o tratamento realizado na rede Risarte Odontologia.'
           then jsonb_set(s, '{corpo}', to_jsonb('Avaliação clínica completa e plano de tratamento para cada titular e dependente, procedimentos preventivos sem custo e desconto nos procedimentos relacionados no anexo desta proposta, realizados na rede Risarte Odontologia. O desconto não vale para os custos de laboratório.'::text))
         when s->>'titulo' = 'Como começa' and s->>'corpo' = 'A empresa envia a lista de titulares, nós fazemos o pré-cadastro e entramos em contato com cada pessoa para agendar a primeira consulta. A empresa não precisa administrar nada.'
           then jsonb_set(s, '{corpo}', to_jsonb('A empresa envia a lista de titulares, nós fazemos o pré-cadastro e entramos em contato com cada pessoa para agendar a primeira consulta. No dia a dia, a empresa só precisa avisar quem entra e quem sai, até o dia 10 de cada mês, e conferir o relatório mensal.'::text))
         else s
       end
       order by ord
     )
     from jsonb_array_elements(t.sections) with ordinality as x(s, ord)
   )
 where t.lead_id is null
   and jsonb_typeof(t.sections) = 'array'
   and exists (
     select 1 from jsonb_array_elements(t.sections) s
      where (s->>'titulo' = 'O que está incluído' and s->>'corpo' = 'Avaliação clínica completa e plano de tratamento para cada titular e dependente, procedimentos preventivos cobertos pelo programa e desconto em todo o tratamento realizado na rede Risarte Odontologia.')
         or (s->>'titulo' = 'Como começa' and s->>'corpo' = 'A empresa envia a lista de titulares, nós fazemos o pré-cadastro e entramos em contato com cada pessoa para agendar a primeira consulta. A empresa não precisa administrar nada.')
   );

-- CONFERÊNCIA (só leitura). Esperado: true · true · 16 · 0 · 3 · true
select
  (select column_default = 'true' from information_schema.columns
    where table_schema = 'empresarial' and table_name = 'lead_qualification'
      and column_name = 'implantation_includes_dependents') as padrao_com_dependentes,
  (select sections::text like '%{{valores}}%' and sections::text like '%{{base_de_cobranca}}%'
          and sections::text like '%{{carencia_do_programa}}%'
     from empresarial.contract_templates where lead_id is null) as modelo_com_o_texto_novo,
  (select jsonb_array_length(sections)
     from empresarial.contract_templates where lead_id is null) as clausulas,
  (select count(*) from empresarial.lead_qualification q
     join empresarial.commercial_leads l on l.id = q.lead_id
    where l.contract_signed_at is null and q.includes_dependents is true
      and q.implantation_includes_dependents is distinct from true) as abertas_so_titulares,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'empresarial'
      and p.proname in ('mark_overdue_and_suspend', 'refresh_company_suspension', 'reverse_billing')
      and pg_get_functiondef(p.oid) like '%employee_id is null%') as rotinas_com_o_filtro,
  (select exists (select 1 from information_schema.columns
    where table_schema = 'empresarial' and table_name = 'employees'
      and column_name = 'dependents_suspended_at')) as coluna_da_suspensao;
