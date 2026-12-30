import { GmbApiClient } from 'src/google-meu-negocio/gmb-api.client';
import { describeGmbError, GmbApiError } from 'src/google-meu-negocio/gmb-errors';
import {
  closedMonthRange,
  earlierMonthRange,
  isMonthRange,
} from 'src/google-meu-negocio/keyword-months';

const ADS = '/v1/reports/google-ads?customerId=1';

function adsError(status: number, errorCode: Record<string, string>) {
  return new GmbApiError(
    'Falha na API do Google',
    status,
    {
      error: {
        status: 'PERMISSION_DENIED',
        details: [{ errors: [{ errorCode }] }],
      },
    },
    ADS,
  );
}

describe('describeGmbError', () => {
  it('explica quando o projeto ainda não foi liberado no Google Ads', () => {
    const result = describeGmbError(
      adsError(403, {
        authorizationError: 'CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION',
      }),
    );
    expect(result).toMatchObject({
      code: 'INTEGRATION_NOT_APPROVED',
      action: 'none',
    });
  });

  it('manda para Conexão em contas de administrador ou inativas', () => {
    expect(
      describeGmbError(
        adsError(400, { queryError: 'REQUESTED_METRICS_FOR_MANAGER' }),
      ),
    ).toMatchObject({ code: 'ADS_MANAGER_ACCOUNT', action: 'connection' });
    expect(
      describeGmbError(
        adsError(403, { authorizationError: 'CUSTOMER_NOT_ENABLED' }),
      ),
    ).toMatchObject({ code: 'ADS_ACCOUNT_INACTIVE', action: 'connection' });
  });

  it('nunca repassa 401 para o app', () => {
    const google = describeGmbError(
      new GmbApiError('x', 401, { error: { status: 'UNAUTHENTICATED' } }),
    );
    expect(google.code).toBe('RECONNECT_REQUIRED');
    expect(google.statusCode).not.toBe(401);
    expect(describeGmbError(new GmbApiError('x', 401)).statusCode).toBe(502);
  });

  it('trata rota ausente na integração como recurso indisponível', () => {
    expect(
      describeGmbError(
        new GmbApiError('Cannot GET /v1/reports/search-keywords', 404),
      ),
    ).toMatchObject({ code: 'FEATURE_UNAVAILABLE', action: 'none' });
  });

  it('permite tentar de novo em falhas temporárias', () => {
    expect(
      describeGmbError(new GmbApiError('Internal server error', 500)),
    ).toMatchObject({ code: 'INTEGRATION_ERROR', action: 'retry' });
    expect(
      describeGmbError(new GmbApiError('x', 429, { error: {} })),
    ).toMatchObject({ code: 'RATE_LIMITED', action: 'retry' });
  });
});

describe('GmbApiClient', () => {
  const client = new GmbApiClient({ get: () => 'http://gmb' } as never);
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('guarda os detalhes do erro do Google', async () => {
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({ message: 'Falha', details: { error: {} } }),
        { status: 403 },
      ),
    ) as never;
    await expect(client.request('k', 'GET', ADS)).rejects.toMatchObject({
      status: 403,
      details: { error: {} },
      path: ADS,
    });
  });

  it('converte resposta em HTML e queda de rede em GmbApiError', async () => {
    global.fetch = jest.fn(
      async () => new Response('<html>', { status: 502 }),
    ) as never;
    await expect(client.request('k', 'GET', ADS)).rejects.toBeInstanceOf(
      GmbApiError,
    );
    global.fetch = jest.fn(async () => {
      throw new TypeError('fetch failed');
    }) as never;
    await expect(client.request('k', 'GET', ADS)).rejects.toMatchObject({
      status: 503,
    });
  });
});

describe('keyword months', () => {
  const now = new Date('2027-01-10T12:00:00Z');

  it('usa só meses encerrados', () => {
    expect(closedMonthRange('2027-01', '2027-01', now)).toEqual({
      startMonth: '2026-12',
      endMonth: '2026-12',
    });
    expect(closedMonthRange('2026-11', '2027-01', now)).toEqual({
      startMonth: '2026-11',
      endMonth: '2026-12',
    });
    expect(closedMonthRange('2026-08', '2026-09', now)).toEqual({
      startMonth: '2026-08',
      endMonth: '2026-09',
    });
  });

  it('recua um mês', () => {
    expect(
      earlierMonthRange({ startMonth: '2027-01', endMonth: '2027-01' }),
    ).toEqual({ startMonth: '2026-12', endMonth: '2026-12' });
  });

  it('valida o intervalo', () => {
    expect(isMonthRange('2026-11', '2026-12')).toBe(true);
    expect(isMonthRange('2026-12', '2026-11')).toBe(false);
    expect(isMonthRange(undefined as never, '2026-11')).toBe(false);
  });
});
