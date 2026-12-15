-- =============================================================================
-- 5000 — DOCUMENTOS (DOC1, passo 1): a função "Qualidade e Conformidade
-- (Franqueadora)"
-- -----------------------------------------------------------------------------
-- Faixa 5000+ = módulo Documentos (decisão 2 do dono, 15/12/2026; plano em
-- docs/documentos/DOCUMENTOS-PLANO.md e DOC1-PLANO.md, decisão D5).
--
-- Quem cuida da conformidade da rede: cadastra os tipos de documento, aprova
-- "não se aplica" e acompanha as unidades do seu alcance. Função da
-- Franqueadora, com escopo de unidades, como as outras de lá.
--
-- POR QUE UMA MIGRAÇÃO SÓ PARA ISTO: o Postgres não deixa ADICIONAR um valor de
-- enum e USAR esse valor na MESMA transação. A 5001 usa 'quality_franchisor',
-- então ele precisa estar gravado antes (mesmo motivo da 0184 e da 0238).
--
-- ORDEM: rodar esta ANTES da 5001. Idempotente ("if not exists").
-- =============================================================================

alter type public.user_role add value if not exists 'quality_franchisor';
