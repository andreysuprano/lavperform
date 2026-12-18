import {
  LaundryKitClientCatalog,
  type LaundryKitStoreClient,
} from 'src/scripts/laundrykit/laundrykit-client-catalog';
import type { LaundryKitOperation } from 'src/scripts/laundrykit/laundrykit-operation.mapper';

const UUID = 'e2481a0d-214d-434a-be4b-b5b56a1c237e';

function client(userId: string, name: string, cpf: string, phone: string): LaundryKitStoreClient {
  return {
    ID: `STORE_ID_1.${cpf}`,
    USER_ID: userId,
    USER: {
      USER_ID: userId,
      Details: { Name: name, Identifier: cpf, Cellphone: phone, CellphoneCode: '55' },
    },
  };
}

function operation(userId: string, name: string, cpf: string): LaundryKitOperation {
  return { OP_ID: 'T1_x', USER_ID: userId, USER: { ID: userId, NAME: name, IDENTIFIER: cpf } };
}

describe('LaundryKitClientCatalog', () => {
  it('não junta clientes diferentes cujo ID começa com o mesmo prefixo', () => {
    const catalog = LaundryKitClientCatalog.fromClients([
      client('TOTEM_419367_1', 'Ana', '11111111111', '31911111111'),
      client('TOTEM_419367_2', 'Caio', '22222222222', '31922222222'),
    ]);

    expect(catalog.size).toBe(2);
    expect(
      catalog.resolveCustomer(operation('TOTEM_419367_1', 'Ana', '11111111111')),
    ).toEqual(
      expect.objectContaining({ name: 'Ana', cpf: '11111111111', phone: '5531911111111' }),
    );
  });

  it('continua ignorando o sufixo de data do ID antigo (uuid_timestamp)', () => {
    const catalog = LaundryKitClientCatalog.fromClients([
      client(`${UUID}_1780761756720`, 'Gabi', '33333333333', '31933333333'),
    ]);

    expect(catalog.resolveCustomer({ OP_ID: 'T1_x', USER_ID: UUID }).cpf).toBe('33333333333');
    expect(
      catalog.resolveCustomer({ OP_ID: 'T1_x', USER_ID: `${UUID}_1799999999999` }).cpf,
    ).toBe('33333333333');
  });

  it('usa o CPF da venda quando o mesmo ID vem em clientes diferentes', () => {
    const catalog = LaundryKitClientCatalog.fromClients([
      client('TOTEM', 'Ana', '11111111111', '31911111111'),
      client('TOTEM', 'Caio', '22222222222', '31922222222'),
    ]);

    expect(catalog.resolveCustomer(operation('TOTEM', 'Ana', '11111111111'))).toEqual(
      expect.objectContaining({ name: 'Ana', phone: '5531911111111' }),
    );
    expect(catalog.resolveCustomer(operation('TOTEM', 'Bia', '44444444444'))).toEqual({
      name: 'Bia',
      cpf: '44444444444',
      phone: undefined,
    });
  });
});
