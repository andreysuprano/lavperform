/** Modelo padrão de todo agente (slug do OpenRouter). Também é o fallback quando o agente não tem modelo salvo. */
export const AGENT_MODEL = 'z-ai/glm-5.3-flash';

/** Acima disso o atendimento começa a variar preço, prazo e regra. */
export const AGENT_TEMPERATURE = 0.3;

/** Teto da API para a janela de mensagens. Também é o padrão de toda criação. */
export const AGENT_CONTEXT_WINDOW = 100;

/** Teto de tokens da resposta aceito pela API. Cabe em todos os modelos de atendimento (gpt-4o é o menor). */
export const AGENT_MAX_TOKENS = 16_384;

/**
 * Piso de contexto dos modelos de atendimento (128k do gpt-4o; o GLM 5.3 Flash tem 1M).
 * O histórico ocupa o que sobra depois do sistema, da mensagem atual e da resposta.
 */
export const AGENT_MODEL_CONTEXT_TOKENS = 128_000;
