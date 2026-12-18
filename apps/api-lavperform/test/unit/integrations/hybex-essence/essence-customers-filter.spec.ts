import { of } from 'rxjs';
import { EssenceService } from '../../../../src/integrations/hybex-essence/api/essence.service';

jest.mock('../../../../src/integrations/sales-import/partner-http-pace', () => ({
  ...jest.requireActual(
    '../../../../src/integrations/sales-import/partner-http-pace',
  ),
  sleep: jest.fn().mockResolvedValue(undefined),
}));

const credentials = {
  apiPassword: 'pass',
  storeGuid: 'store-guid',
  integrationKey: 'key',
};

describe('EssenceService — filtros de pAPI_Clientes', () => {
  const post = jest.fn();
  const service = new EssenceService({ post } as never);
  const sentParameters = () => post.mock.calls.map(([, body]) => body.parameters);

  beforeEach(() => post.mockReset());

  it('filtra pela data de cadastro e mantém o filtro em todas as páginas', async () => {
    const fullPage = Array.from({ length: 50 }, (_, i) => ({ Codigo: `${i}` }));
    post
      .mockReturnValueOnce(of({ data: fullPage }))
      .mockReturnValueOnce(of({ data: [{ Codigo: '50' }] }));

    const rows = await service.listCustomersRegisteredBetween(
      credentials,
      '2026-12-17',
      '2026-12-18',
    );

    const filter = ['', '', '2026-12-17 00:00:00', '2026-12-19 00:00:00'];
    expect(rows).toHaveLength(51);
    expect(sentParameters()).toEqual([
      ['store-guid', 'key', 1, 50, ...filter],
      ['store-guid', 'key', 2, 50, ...filter],
    ]);
  });

  it('busca cada código e descarta cliente que não foi pedido', async () => {
    post
      .mockReturnValueOnce(of({ data: [{ Codigo: 'B' }, { Codigo: 'OUTRO' }] }))
      .mockReturnValueOnce(of({ data: [] }));

    const rows = await service.listCustomersByCodes(credentials, ['B', 'C']);

    expect(rows).toEqual([{ Codigo: 'B' }]);
    expect(sentParameters()).toEqual([
      ['store-guid', 'key', 1, 50, 'B'],
      ['store-guid', 'key', 1, 50, 'C'],
    ]);
  });
});
