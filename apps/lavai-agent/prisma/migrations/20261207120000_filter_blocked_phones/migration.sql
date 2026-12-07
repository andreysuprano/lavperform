-- Telefones bloqueados: o agente não responde nada a esses contatos.
ALTER TABLE "agent_filter_configs"
  ADD COLUMN "blocked_phones" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
