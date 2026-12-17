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

  beforeEach(() => {
    redis = new InMemoryRedis();
    api = {
      listAllCustomers: jest
        .fn()
        .mockResolvedValue([customer('A', '5511999990001')]),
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

  it('atualiza o cadastro quando um cliente novo compra', async () => {
    const service = build();
    await service.processDailySales(COMPANY_ID, '2026-12-17');

    api.listAllCustomers.mockResolvedValue([
      customer('A', '5511999990001'),
      customer('B', '5511999990002'),
    ]);
    api.listTicketsForDay.mockResolvedValue([ticket(1, 'A'), ticket(2, 'B')]);
    await service.processDailySales(COMPANY_ID, '2026-12-17');

    expect(api.listAllCustomers).toHaveBeenCalledTimes(2);
    expect(phonesEnqueued()).toContainEqual([2, '5511999990002']);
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

    expect(api.listAllCustomers).toHaveBeenCalledTimes(2);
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
