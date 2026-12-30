import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';

/** Falha devolvida pela API de integração com o Google. */
export class GmbApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: unknown,
    readonly path = '',
  ) {
    super(message);
  }
}

/** O que a tela deve oferecer: tentar de novo, ir para Conexão ou nada. */
export type GmbErrorAction = 'retry' | 'connection' | 'none';

export type GmbErrorBody = {
  statusCode: number;
  code: string;
  message: string;
  action: GmbErrorAction;
};

type GoogleFailure = {
  error?: {
    message?: string;
    status?: string;
    details?: Array<{
      reason?: string;
      errors?: Array<{ errorCode?: Record<string, string>; message?: string }>;
    }>;
  };
};

function googleReasons(details: unknown): Set<string> {
  const reasons = new Set<string>();
  const root = (Array.isArray(details) ? details[0] : details) as
    | GoogleFailure
    | undefined;
  const error = root?.error;
  if (!error || typeof error !== 'object') return reasons;
  if (error.status) reasons.add(error.status);
  for (const detail of Array.isArray(error.details) ? error.details : []) {
    if (detail?.reason) reasons.add(detail.reason);
    for (const item of Array.isArray(detail?.errors) ? detail.errors : []) {
      for (const code of Object.values(item?.errorCode ?? {})) {
        reasons.add(String(code));
      }
    }
  }
  return reasons;
}

function body(
  statusCode: number,
  code: string,
  message: string,
  action: GmbErrorAction,
): GmbErrorBody {
  return { statusCode, code, message, action };
}

/**
 * Traduz a falha para uma mensagem que o dono da loja entende.
 * Nunca devolve 401, porque o app trata esse status como sessão expirada.
 */
export function describeGmbError(error: GmbApiError): GmbErrorBody {
  const reasons = googleReasons(error.details);
  const has = (...codes: string[]) => codes.some((code) => reasons.has(code));
  const fromGoogle = error.details !== undefined && error.details !== null;
  const isAds = error.path.startsWith('/v1/reports/google-ads');

  if (!fromGoogle) {
    if (error.status === 404 && error.message.startsWith('Cannot ')) {
      return body(
        HttpStatus.SERVICE_UNAVAILABLE,
        'FEATURE_UNAVAILABLE',
        'Este recurso ainda não está disponível. Tente novamente mais tarde.',
        'none',
      );
    }
    if (error.status === 404 && /\/(reviews|posts)\/[^/?]+/.test(error.path)) {
      return body(
        HttpStatus.NOT_FOUND,
        'NOT_FOUND',
        'Este item não foi encontrado. Atualize a página e tente de novo.',
        'none',
      );
    }
    if (error.status === 404) {
      return body(
        HttpStatus.NOT_FOUND,
        'SELECTION_NOT_FOUND',
        'Não encontramos a conta ou o perfil selecionado. Confira a seleção em Conexão.',
        'connection',
      );
    }
    return body(
      HttpStatus.BAD_GATEWAY,
      'INTEGRATION_ERROR',
      'Não foi possível falar com o Google agora. Tente novamente em instantes.',
      'retry',
    );
  }

  if (
    has(
      'CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION',
      'DEVELOPER_TOKEN_NOT_APPROVED',
      'SERVICE_DISABLED',
    )
  ) {
    return body(
      HttpStatus.SERVICE_UNAVAILABLE,
      'INTEGRATION_NOT_APPROVED',
      isAds
        ? 'Os relatórios do Google Ads ainda estão sendo liberados. Seus anúncios continuam funcionando normalmente no Google.'
        : 'Este recurso do Google ainda está sendo liberado. Tente novamente mais tarde.',
      'none',
    );
  }
  if (has('REQUESTED_METRICS_FOR_MANAGER')) {
    return body(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'ADS_MANAGER_ACCOUNT',
      'A conta escolhida é uma conta de administrador e não tem métricas próprias. Selecione a conta do Google Ads da loja.',
      'connection',
    );
  }
  if (has('CUSTOMER_NOT_ENABLED')) {
    return body(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'ADS_ACCOUNT_INACTIVE',
      'Esta conta do Google Ads está desativada ou ainda não foi ativada. Ative a conta no Google Ads ou escolha outra em Conexão.',
      'connection',
    );
  }
  if (error.status === 401 || has('ACCESS_TOKEN_SCOPE_INSUFFICIENT')) {
    return body(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'RECONNECT_REQUIRED',
      'O acesso à conta Google expirou ou está incompleto. Conecte a conta novamente.',
      'connection',
    );
  }
  if (error.status === 403) {
    return body(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'PERMISSION_DENIED',
      isAds
        ? 'A conta Google conectada não tem permissão para ver esta conta do Google Ads. Confira a seleção em Conexão.'
        : 'A conta Google conectada não tem permissão para acessar estes dados. Confira a seleção em Conexão.',
      'connection',
    );
  }
  if (error.status === 429) {
    return body(
      HttpStatus.TOO_MANY_REQUESTS,
      'RATE_LIMITED',
      'O Google recebeu muitas consultas agora. Aguarde alguns minutos e tente novamente.',
      'retry',
    );
  }
  if (error.status === 404) {
    return body(
      HttpStatus.NOT_FOUND,
      'NOT_FOUND',
      'O Google não encontrou estes dados. Eles podem ter sido removidos.',
      'none',
    );
  }
  if (error.status === 400) {
    return body(
      HttpStatus.BAD_REQUEST,
      'INVALID_REQUEST',
      error.path.startsWith('/v1/reports/')
        ? 'O Google não conseguiu gerar os dados deste período. Escolha outro período e tente de novo.'
        : 'O Google recusou os dados enviados. Revise as informações e tente de novo.',
      'none',
    );
  }
  return body(
    HttpStatus.BAD_GATEWAY,
    'GOOGLE_UNAVAILABLE',
    'O Google não respondeu agora. Tente novamente em instantes.',
    'retry',
  );
}

@Catch(GmbApiError)
export class GmbApiErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('GoogleMeuNegocio');

  catch(error: GmbApiError, host: ArgumentsHost) {
    const response = describeGmbError(error);
    this.logger.warn(
      `${error.path.split('?')[0]} -> ${error.status} ${response.code}: ${
        error.details ? JSON.stringify(error.details) : error.message
      }`,
    );
    host
      .switchToHttp()
      .getResponse()
      .status(response.statusCode)
      .json(response);
  }
}
