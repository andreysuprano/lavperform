import axios from 'axios';
import { fetchLaundrykitClientCatalog } from 'src/scripts/laundrykit/laundrykit-client-catalog';
import { fetchLaundrykitOperations } from 'src/scripts/laundrykit/laundrykit-operations.client';

const args = { laundrykitUrl: 'http://lk', accessToken: 't', storeId: 'S', fetchRetries: 1 };

describe('paginação da Laundry Kit', () => {
  afterEach(() => jest.restoreAllMocks());

  it('busca todas as páginas de clientes', async () => {
    const client = (id: string) => ({ ID: `S.${id}`, USER_ID: id, USER: { USER_ID: id } });
    const post = jest
      .spyOn(axios, 'post')
      .mockResolvedValueOnce({
        data: { clients: [client('A')], LAST_EVALUATED_KEY_CLIENT_ID: 'p2' },
      })
      .mockResolvedValueOnce({ data: { clients: [client('B')] } });

    expect((await fetchLaundrykitClientCatalog(args)).size).toBe(2);
    expect(post.mock.calls[1][1]).toEqual({
      FUNCTION: 'LKO_STORE_CLIENTS_LIST',
      DATA: { STORE_ID: 'S', LAST_EVALUATED_KEY_CLIENT_ID: 'p2' },
    });
  });

  it('busca todas as páginas de vendas e para se a página se repetir', async () => {
    const page = {
      operations: [{ OP_ID: 'T1' }],
      LAST_EVALUATED_KEY_OP_ID: 'T1',
      LAST_EVALUATED_KEY_TIMESTAMP: 10,
    };
    const post = jest
      .spyOn(axios, 'post')
      .mockResolvedValueOnce({ data: page })
      .mockResolvedValueOnce({ data: { operations: [{ OP_ID: 'T2' }] } });
    expect(await fetchLaundrykitOperations(args, 0, 99)).toHaveLength(2);

    post.mockResolvedValue({ data: page });
    await expect(fetchLaundrykitOperations(args, 0, 99)).rejects.toThrow('repetiu a página');
  });
});
