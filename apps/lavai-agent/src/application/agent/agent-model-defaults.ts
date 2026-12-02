/** Modelo padrão de todo agente (slug do OpenRouter). Também é o fallback quando o agente não tem modelo salvo. */
export const AGENT_MODEL = 'z-ai/glm-5.3-flash';

/** Acima disso o atendimento começa a variar preço, prazo e regra. */
export const AGENT_TEMPERATURE = 0.3;

/** Teto da API para a janela de mensagens. Também é o padrão de toda criação. */
export const AGENT_CONTEXT_WINDOW = 100;

/** Teto de tokens da resposta: o máximo que o GLM 5.3 Flash aceita no OpenRouter. Também é o padrão de toda criação. */
export const AGENT_MAX_TOKENS = 943_718;

/**
 * Contexto do GLM 5.3 Flash (1M).
 * O histórico ocupa o que sobra depois do sistema, da mensagem atual e da resposta (~100k com o teto de resposta).
 */
export const AGENT_MODEL_CONTEXT_TOKENS = 1_048_576;
