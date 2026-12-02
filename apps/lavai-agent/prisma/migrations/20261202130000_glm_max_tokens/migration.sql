-- Teto de tokens da resposta no máximo do GLM 5.3 Flash, para todo agente já criado e como padrão dos novos.
UPDATE "agent_model_configs"
SET "max_tokens" = 943718;

ALTER TABLE "agent_model_configs"
  ALTER COLUMN "max_tokens" SET DEFAULT 943718;
