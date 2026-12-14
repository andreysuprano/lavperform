type GraphErrorBody = {
  message?: string;
  code?: number;
  error_subcode?: number;
};

/**
 * A Graph API responde assim quando o token não alcança mais o objeto
 * (WABA removida, permissão retirada ou token inválido). Criar template e
 * enviar mensagem falham do mesmo jeito, e o cliente precisa reconectar.
 */
export function readMetaGraphError(error: unknown): GraphErrorBody | null {
  if (!error || typeof error !== 'object') return null;
  const response = (error as { response?: { data?: { error?: GraphErrorBody } } }).response;
  const graph = response?.data?.error;
  if (!graph || (graph.code == null && !graph.message)) return null;
  return graph;
}

export function isMetaAssetAccessError(error: unknown): boolean {
  const graph = readMetaGraphError(error);
  if (graph?.code == null) return false;
  if (graph.code === 190) return true;
  return graph.code === 100 && graph.error_subcode === 33;
}

export function metaGraphErrorMessage(error: unknown): string {
  const message = readMetaGraphError(error)?.message?.trim();
  if (!message) return 'A Meta recusou o acesso à conta de WhatsApp.';
  return message.slice(0, 500);
}
