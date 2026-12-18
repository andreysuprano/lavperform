import { LaundryKitClientCatalog } from 'src/scripts/laundrykit/laundrykit-client-catalog';
import {
  indexOrderOwners,
  parseClientsCsv,
  parseCsvPhone,
  planFromCsv,
  planOrders,
} from 'src/scripts/laundrykit/laundrykit-customer-repair';

const customers = [
  { id: 'caio', name: 'caio', cpf: '22222222222', phone: '553192222222' },
  { id: 'ana', name: 'Ana', cpf: '11111111111', phone: null },
];

describe('reparo de clientes Laundry Kit', () => {
  it.each([
    ['55 31988256954', '5531988256954'],
    ['55 031988256954', '5531988256954'],
    ['5531 31987124268', '5531987124268'],
    ['55 3191212004', null],
    ['54 3513869844', null],
    ['', null],
  ])('lê o telefone %s', (raw, expected) => {
    expect(parseCsvPhone(raw)).toBe(expected);
  });

  it('separa telefones a preencher, conflitos e pessoas ausentes', () => {
    const clients = parseClientsCsv(
      [
        '\uFEFFNome,Identificador,Telefone,E-mail,Primeira Visita,Última Visita,Visitas',
        'Ana,11111111111,55 31911111111,,01/06/2026,01/06/2026,2',
        '"Silva, Bia",33333333333,55 31933333333,,01/10/2026,01/10/2026,1',
        'caio 2,44444444444,55 31992222222,,01/10/2026,01/10/2026,1',
      ].join('\r\n'),
    );
    const plan = planFromCsv(clients, customers);

    expect(plan.phonesToFill).toEqual([
      { customerId: 'ana', name: 'Ana', phone: '5531911111111' },
    ]);
    expect(plan.missingPeople.map((person) => person.name)).toEqual(['Silva, Bia']);
  });

  it('não repete o telefone que já é de outro cliente', () => {
    const plan = planFromCsv(
      [{ name: 'Ana', identifier: '11111111111', phone: '5531992222222', visits: 1 }],
      customers,
    );
    expect(plan.phonesToFill).toEqual([]);
    expect(plan.phoneConflicts).toHaveLength(1);
  });

  it('acha o dono certo de cada pedido e não chuta quando há dúvida', () => {
    const op = (OP_ID: string, NAME: string, IDENTIFIER?: string) => ({
      OP_ID,
      USER: { NAME, IDENTIFIER },
    });
    const owners = indexOrderOwners(
      [
        op('T1_TOTEM_9_0', 'Ana', '11111111111'),
        op('T2_TOTEM_9_0', 'Bia', '33333333333'),
        op('T3_TOTEM_9_0', 'caio', '22222222222'),
        op('T4_TOTEM_9_0', 'Ana', '11111111111'),
        op('T4_TOTEM_9_1', 'Bia', '33333333333'),
        op('T5_TOTEM_9_0', 'Sem dados'),
      ],
      LaundryKitClientCatalog.fromClients([]),
    );
    const order = (id: string, externalOrderId: string) => ({
      id,
      externalOrderId,
      customerId: 'caio',
    });
    const plan = planOrders(
      [
        order('o1', 'T1'),
        order('o2', 'T2_TOTEM_9_0'),
        order('o3', 'T3_TOTEM_9_0'),
        order('o4', 'T4'),
        order('o5', 'T5_TOTEM_9_0'),
      ],
      customers,
      owners,
    );

    expect(plan.moveToExisting).toEqual([{ orderId: 'o1', from: 'caio', to: 'ana' }]);
    expect(plan.moveToNew.map((move) => move.orderId)).toEqual(['o2']);
    expect(plan.correct).toBe(1);
    expect(plan.notFoundAtPartner).toEqual(['o4']);
    expect(plan.withoutIdentity).toEqual(['o5']);
  });
});
