-- GLM 5.3 Flash passa a ser o modelo de texto salvo no painel admin, acima da variável de ambiente.
-- O modelo de imagem fica como está: o GLM 5.3 Flash não gera imagem.
INSERT INTO "ai_model_settings" ("id", "textModel", "createdAt", "updatedAt")
VALUES ('default', 'z-ai/glm-5.3-flash', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO UPDATE
SET "textModel" = EXCLUDED."textModel",
    "updatedAt" = CURRENT_TIMESTAMP;
