import { HybexEssenceSalesService } from '../../../../src/integrations/hybex-essence/application/essence-sales.service';

const COMPANY_ID = 'company-1';
const ONE_DAY_SECONDS = 24 * 60 * 60;

const ticket = (Sequencia: number, Codigo: string) => ({
  Sequencia,
  DataCriacao: '2026-12-17T12:00:00.000Z',
  Cliente: { Codigo, Nome: `Cliente ${Codigo}` },
});

const customer = (Codigo: string, phone?: string) => ({
  Codigo,
  Nome: `Cliente ${Codigo}`,
  Telefones: phone ? [phone] : [],
});

class InMemoryRedis {
  readonly store = new Map<string, string>();
  readonly ttls: number[] = [];

  async getJson<T>(key: string): Promise<T | null> {
    const raw = this.store.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }

  async setJson(key: string, value: unknown, ttl: number): Promise<void> {
    this.store.set(key, JSON.stringify(value));
    this.ttls.push(ttl);
  }
}

describe('HybexEssenceSalesService — cache do cadastro de clientes', () => {
  let redis: InMemoryRedis;
  let api: {
    listAllCustomers: jest.Mock;
    listCustomersRegisteredBetween: jest.Mock;
    listCustomersByCodes: jest.Mock;
    listTicketsForDay: jest.Mock;
    listTicketsInDateRange: jest.Mock;
    listTicketsForEachDay: jest.Mock;
  };
  let saleQueue: { getJob: jest.Mock; add: jest.Mock };

  const build = (redisLike: unknown = redis) =>
    new HybexEssenceSalesService(
      api as never,
      {
        partner: { findFirst: jest.fn().mockResolvedValue({ id: 'p1' }) },
        company: {
          findUnique: jest.fn().mockResolvedValue({
            address: { city: 'São Paulo', state: 'SP' },
          }),
        },
      } as never,
      {
        findByCompanyAndPartner: jest.fn().mockResolvedValue({
          apiKey: 'key',
          password: 'pass',
          merchantId: 'store-guid',
        }),
      } as never,
      { resolveForSale: jest.fn().mockResolvedValue({ id: 'c1' }) } as never,
      {} as never,
      {} as never,
      saleQueue as never,
      redisLike as never,
    );

  const phonesEnqueued = () =>
    saleQueue.add.mock.calls.map(([, data]) => [
      data.ticket.Sequencia,
      data.clientePhone,
    ]);

  const setNow = (iso: string) =>
    jest.spyOn(Date, 'now').mockReturnValue(Date.parse(iso));

  afterEach(() => jest.restoreAllMocks());

  beforeEach(() => {
    setNow('2026-12-17T12:00:00.000Z');
    redis = new InMemoryRedis();
    api = {
      listAllCustomers: jest
        .fn()
        .mockResolvedValue([customer('A', '5511999990001')]),
      listCustomersRegisteredBetween: jest.fn().mockResolvedValue([]),
      listCustomersByCodes: jest.fn().mockResolvedValue([]),
      listTicketsForDay: jest.fn().mockResolvedValue([ticket(1, 'A')]),
      listTicketsInDateRange: jest.fn().mockResolvedValue([ticket(1, 'A')]),
      listTicketsForEachDay: jest.fn().mockResolvedValue([]),
    };
    saleQueue = {
      getJob: jest.fn().mockResolvedValue(null),
      add: jest.fn().mockResolvedValue({}),
    };
  });

  it('baixa o cadastro uma vez e reaproveita os telefones por 24h', async () => {
    const service = build();

    await service.processDailySales(COMPANY_ID, '2026-12-17');
    await service.processDailySales(COMPANY_ID, '2026-12-16');
    await service.processSalesBackfill(COMPANY_ID, '2026-12-17', '2026-12-17');

    expect(api.listAllCustomers).toHaveBeenCalledTimes(1);
    expect(redis.ttls).toEqual([ONE_DAY_SECONDS]);
    expect(phonesEnqueued()).toEqual([
      [1, '5511999990001'],
      [1, '5511999990001'],
      [1, '5511999990001'],
    ]);
  });

  it('não consulta o cadastro quando não há tickets no dia', async () => {
    api.listTicketsForDay.mockResolvedValue([]);

    await build().processDailySales(COMPANY_ID, '2026-12-17');

    expect(api.listAllCustomers).not.toHaveBeenCalled();
  });

  it('busca só os cadastros recentes quando um cliente novo compra', async () => {
    const service = build();
    await service.processDailySales(COMPANY_ID, '2026-12-17');

    setNow('2026-12-17T18:00:00.000Z');
    api.listCustomersRegisteredBetween.mockResolvedValue([
      customer('B', '5511999990002'),
    ]);
    api.listTicketsForDay.mockResolvedValue([ticket(1, 'A'), ticket(2, 'B')]);
    await service.processDailySales(COMPANY_ID, '2026-12-17');
    await service.processDailySales(COMPANY_ID, '2026-12-17');

    expect(api.listAllCustomers).toHaveBeenCalledTimes(1);
    expect(api.listCustomersByCodes).not.toHaveBeenCalled();
    expect(api.listCustomersRegisteredBetween).toHaveBeenCalledTimes(1);
    expect(api.listCustomersRegisteredBetween).toHaveBeenCalledWith(
      expect.anything(),
      '2026-12-16',
      '2026-12-17',
    );
    expect(phonesEnqueued().slice(1, 3)).toEqual([
      [1, '5511999990001'],
      [2, '5511999990002'],
    ]);
  });

  it('busca pelo código quem não está entre os cadastros recentes', async () => {
    const service = build();
    await service.processDailySales(COMPANY_ID, '2026-12-17');

    api.listCustomersByCodes.mockResolvedValue([
      customer('C', '5511999990003'),
    ]);
    api.listTicketsForDay.mockResolvedValue([ticket(3, 'C'), ticket(4, 'C')]);
    await service.processDailySales(COMPANY_ID, '2026-12-17');

    expect(api.listAllCustomers).toHaveBeenCalledTimes(1);
    expect(api.listCustomersByCodes).toHaveBeenCalledWith(expect.anything(), [
      'C',
    ]);
    expect(phonesEnqueued()).toContainEqual([3, '5511999990003']);
  });

  it('volta para a carga completa se a busca filtrada falhar', async () => {
    const service = build();
    await service.processDailySales(COMPANY_ID, '2026-12-17');

    api.listCustomersRegisteredBetween.mockRejectedValue(new Error('filtro'));
    api.listAllCustomers.mockResolvedValue([customer('B', '5511999990002')]);
    api.listTicketsForDay.mockResolvedValue([ticket(2, 'B')]);
    await service.processDailySales(COMPANY_ID, '2026-12-17');

    expect(api.listAllCustomers).toHaveBeenCalledTimes(2);
    expect(phonesEnqueued()).toContainEqual([2, '5511999990002']);
  });

  it('a busca filtrada não adia a carga completa diária', async () => {
    const service = build();
    await service.processDailySales(COMPANY_ID, '2026-12-17');

    setNow('2026-12-18T06:00:00.000Z');
    api.listTicketsForDay.mockResolvedValue([ticket(2, 'B')]);
    await service.processDailySales(COMPANY_ID, '2026-12-18');

    expect(redis.ttls).toEqual([ONE_DAY_SECONDS, 6 * 60 * 60]);
  });

  it('não baixa de novo por cliente sem telefone', async () => {
    api.listAllCustomers.mockResolvedValue([customer('A')]);
    const service = build();

    await service.processDailySales(COMPANY_ID, '2026-12-17');
    await service.processDailySales(COMPANY_ID, '2026-12-17');

    expect(api.listAllCustomers).toHaveBeenCalledTimes(1);
  });

  it('não alterna downloads entre clientes que não existem no cadastro', async () => {
    const service = build();
    for (const code of ['X', 'Z', 'X', 'Z']) {
      api.listTicketsForDay.mockResolvedValue([ticket(9, code)]);
      await service.processDailySales(COMPANY_ID, '2026-12-17');
    }

    expect(api.listAllCustomers).toHaveBeenCalledTimes(1);
    expect(api.listCustomersByCodes).toHaveBeenCalledTimes(1);
  });

  it('não guarda cadastro vazio', async () => {
    api.listAllCustomers.mockResolvedValue([]);

    await build().processDailySales(COMPANY_ID, '2026-12-17');

    expect(redis.store.size).toBe(0);
  });

  it('importa normalmente quando o Redis falha', async () => {
    const broken = {
      getJson: jest.fn().mockRejectedValue(new Error('redis fora')),
      setJson: jest.fn().mockRejectedValue(new Error('redis fora')),
    };

    await build(broken).processDailySales(COMPANY_ID, '2026-12-17');

    expect(phonesEnqueued()).toEqual([[1, '5511999990001']]);
  });

  it('aproveita na rotina o cadastro baixado na importação histórica', async () => {
    const service = build();

    await service.processHistoricalImport(
      COMPANY_ID,
      '2026-12-17',
      '2026-12-17',
    );
    await service.processDailySales(COMPANY_ID, '2026-12-17');

    expect(api.listAllCustomers).toHaveBeenCalledTimes(1);
  });
});
