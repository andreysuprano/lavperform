-- GLM 5.3 Flash (via OpenRouter) passa a ser o modelo de todo agente já criado e o padrão dos novos.
UPDATE "agent_model_configs"
SET "model_name" = 'z-ai/glm-5.3-flash';

ALTER TABLE "agent_model_configs"
  ALTER COLUMN "model_name" SET DEFAULT 'z-ai/glm-5.3-flash';
