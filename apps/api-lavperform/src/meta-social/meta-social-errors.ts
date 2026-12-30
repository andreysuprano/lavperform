import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

export type MetaFailure = { code?: number | null; subcode?: number | null };

/** Falha devolvida pelo meta-scheduler. */
export class MetaSocialApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly path = '',
    readonly meta?: MetaFailure,
  ) {
    super(message);
  }
}

export type MetaSocialErrorBody = {
  statusCode: number;
  code: string;
  message: string;
  action: 'retry' | 'connection' | 'none';
};

const RECONNECT =
  'O acesso à conta da Meta expirou. Reconecte a conta em Conexão.';
const PERMISSION =
  'A conta conectada não tem permissão para esta ação. Reconecte a conta e libere todos os acessos.';
const LIMIT =
  'A Meta atingiu o limite de publicações por agora. Tente novamente mais tarde.';
const MEDIA =
  'A Meta não conseguiu processar o arquivo. Confira o formato e tente com outra mídia.';

const isAuth = (code?: number | null) => code === 190 || code === 102;
const isPermission = (code?: number | null) =>
  code === 10 || (typeof code === 'number' && code >= 200 && code <= 299);
const isLimit = (code?: number | null) =>
  [4, 9, 17, 32, 613, 80001, 80002].includes(code ?? -1);

/** Traduz o motivo de uma publicação que falhou. */
export function translatePublishError(
  message: string | null | undefined,
  code?: number | null,
): string | null {
  if (!message) return null;
  if (isAuth(code) || /access token|session has expired/i.test(message)) {
    return RECONNECT;
  }
  if (isLimit(code) || /limit/i.test(message)) return LIMIT;
  if (isPermission(code) || /permission/i.test(message)) return PERMISSION;
  if (/aspect ratio/i.test(message)) {
    return 'A proporção da imagem não é aceita. Use um formato entre 4:5 (retrato) e 1,91:1 (paisagem).';
  }
  if (/ausente/i.test(message)) {
    return 'A conta deste post foi desconectada. Conecte de novo e duplique o post.';
  }
  if (/duration/i.test(message)) {
    return 'A duração do vídeo não é aceita neste formato.';
  }
  if (/container|media|image|video|vídeo|upload|format|fetch/i.test(message)) {
    return MEDIA;
  }
  if (/duplicate/i.test(message)) {
    return 'A Meta recusou este post por ser igual a outro recente.';
  }
  return 'A Meta não conseguiu publicar este post. Tente novamente.';
}

function body(
  statusCode: number,
  code: string,
  message: string,
  action: MetaSocialErrorBody['action'],
): MetaSocialErrorBody {
  return { statusCode, code, message, action };
}

/** Nunca devolve 401, porque o app trata esse status como sessão expirada. */
export function describeMetaSocialError(
  error: MetaSocialApiError,
): MetaSocialErrorBody {
  const metaCode = error.meta?.code;
  if (isAuth(metaCode)) {
    return body(422, 'RECONNECT_REQUIRED', RECONNECT, 'connection');
  }
  if (error.status === 429 || isLimit(metaCode)) {
    return body(HttpStatus.TOO_MANY_REQUESTS, 'RATE_LIMITED', LIMIT, 'retry');
  }
  if (isPermission(metaCode)) {
    return body(422, 'PERMISSION_DENIED', PERMISSION, 'connection');
  }
  if (error.meta && error.status < 500) {
    return body(
      422,
      'META_REJECTED',
      'A Meta recusou esta ação. Confira o post direto na rede social e tente de novo.',
      'none',
    );
  }
  if (error.status === 413) {
    return body(
      HttpStatus.PAYLOAD_TOO_LARGE,
      'FILE_TOO_LARGE',
      'O arquivo é grande demais. Envie um arquivo de até 100 MB.',
      'none',
    );
  }
  if (error.status === 404 && !error.message.startsWith('Cannot ')) {
    return body(
      HttpStatus.NOT_FOUND,
      'NOT_FOUND',
      'Não encontramos este item. Ele pode ter sido excluído.',
      'none',
    );
  }
  if (
    (error.status === 400 || error.status === 403) &&
    !error.path.startsWith('/auth/') &&
    !error.path.startsWith('/internal/')
  ) {
    return body(error.status, 'INVALID_REQUEST', error.message, 'none');
  }
  return body(
    HttpStatus.BAD_GATEWAY,
    'UNAVAILABLE',
    'Não foi possível falar com as redes sociais agora. Tente novamente em instantes.',
    'retry',
  );
}

@Catch(MetaSocialApiError)
export class MetaSocialErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('MetaSocial');

  catch(error: MetaSocialApiError, host: ArgumentsHost) {
    const response = describeMetaSocialError(error);
    this.logger.warn(
      `${error.path} -> ${error.status} ${response.code}${
        error.meta?.code ? ` (meta ${error.meta.code})` : ''
      }: ${error.message}`,
    );
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(response.statusCode)
      .json(response);
  }
}
