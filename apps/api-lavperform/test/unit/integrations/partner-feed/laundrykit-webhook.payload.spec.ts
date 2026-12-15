import {
  customerFromLaundryKitWebhook,
  extractLaundryKitWebhookOperations,
} from 'src/integrations/partner-feed/laundrykit-webhook.payload';
import {
  groupLaundryKitOperations,
  mapLaundryKitGroupToIngestDto,
} from 'src/scripts/laundrykit/laundrykit-operation.mapper';

const TOTEM_SALE = {
  body: {
    opList: [
      {
        OP_ID: 'T1797303795152_TOTEM_419367_0',
        PAYMENT_ID: 'T1797303795218_TOTEM_419367_PAY',
        ACTION_EXTRA: false,
        TIMESTAMP: 1797303822253,
        STORE_ID: 'STORE_ID_728',
        PAYMENT: {
          ACQUIRER_STATUS: true,
          ACQUIRER_STATUS_MESSAGE: 'Pagamento efetuado',
          ID: 'T1797303795218_TOTEM_419367_PAY',
          TYPE: 'CREDIT',
          VALUE: { DISCOUNT: 0, INITIAL: 35, FINAL: 35 },
        },
        SERVICE: {
          DETAILS: {
            IOT_ID: 'Laundry_IOT_M_2246',
            MACHINE_NAME: 'Secadora 1',
            OP_TYPE: 'DRY',
          },
          STEPS: { STARTED: 0, WORKING: 0, FINISHED: 0, STARTED_BUSY: 0 },
        },
        SOURCE: { ID: 'TOTEM_419367', TYPE: 'TOTEM' },
      },
    ],
  },
};

describe('extractLaundryKitWebhookOperations', () => {
  it('lê a venda no formato body.opList do webhook', () => {
    const operations = extractLaundryKitWebhookOperations(TOTEM_SALE);

    expect(operations).toHaveLength(1);
    expect(operations[0].OP_ID).toBe('T1797303795152_TOTEM_419367_0');
    expect(operations[0].STORE_ID).toBe('STORE_ID_728');
    expect(operations[0].PAYMENT?.VALUE?.FINAL).toBe(35);
  });

  it('lê opList na raiz e operations da consulta antiga', () => {
    const operation = TOTEM_SALE.body.opList[0];
    expect(extractLaundryKitWebhookOperations({ opList: [operation] })).toHaveLength(1);
    expect(extractLaundryKitWebhookOperations({ operations: [operation] })).toHaveLength(1);
  });

  it('lê o corpo quando body chega como JSON em string', () => {
    const operations = extractLaundryKitWebhookOperations({
      body: JSON.stringify(TOTEM_SALE.body),
    });
    expect(operations[0].PAYMENT_ID).toBe('T1797303795218_TOTEM_419367_PAY');
  });

  it('transforma a secagem paga no totem em um pedido de R$ 35', () => {
    const [operation] = extractLaundryKitWebhookOperations(TOTEM_SALE);
    const [group] = groupLaundryKitOperations([operation]);
    const order = mapLaundryKitGroupToIngestDto(group);

    expect(order.externalOrderId).toBe('T1797303795152_TOTEM_419367_0');
    expect(order.total).toBe(35);
    expect(order.status).toBe('closed');
    expect(order.orderType).toBe('pickup');
    expect(order.salesChannel).toBe('laundrykit_totem');
    expect(order.payments?.[0]).toEqual(
      expect.objectContaining({
        total: 35,
        paymentMethod: 'credit_card',
        status: 'paid',
        observation: 'Pagamento efetuado',
      }),
    );
    expect(order.items?.[0]).toEqual(
      expect.objectContaining({
        name: 'Secagem',
        externalCode: 'Laundry_IOT_M_2246',
        observation: 'Secadora 1',
      }),
    );
  });

  it('agrupa duas máquinas pelo PAYMENT_ID do totem', () => {
    const first = TOTEM_SALE.body.opList[0];
    const second = {
      ...first,
      OP_ID: 'T1797303795300_TOTEM_419367_1',
      SERVICE: {
        DETAILS: {
          IOT_ID: 'Laundry_IOT_M_2247',
          MACHINE_NAME: 'Lavadora 1',
          OP_TYPE: 'WASH',
        },
      },
      PAYMENT: { ...first.PAYMENT, ID: undefined },
    };

    const groups = groupLaundryKitOperations([first, second]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toHaveLength(2);
  });

  it('lê o cliente do userClient: Identifier é CPF e Cellphone é telefone', () => {
    const payload = {
      body: {
        opList: [
          {
            ...TOTEM_SALE.body.opList[0],
            ACTION_DONE: false,
            USER: {
              ID: 'e2481a0d-214d-434a-be4b-b5b56a1c237e_1780761756720',
              IDENTIFIER: '42016356863',
              NAME: 'Gabi',
            },
            USER_ID: 'e2481a0d-214d-434a-be4b-b5b56a1c237e_1780761756720',
            USER_IDENTIFIER: '42016356863',
          },
        ],
        userClient: {
          USER_ID: 'e2481a0d-214d-434a-be4b-b5b56a1c237e_1780761756720',
          Details: {
            Cellphone: '16994114973',
            CellphoneCode: '55',
            CellphoneValidated: false,
            Identifier: '42016356863',
            Name: 'Gabi',
            Location: 'BR',
            Language: 'PT',
          },
          Details_ID: '42016356863',
          Stores: ['STORE_ID_535'],
        },
      },
      webhookUrl: 'https://n8n.foodcrm.com.br/webhook/laundykit',
      executionMode: 'production',
    };

    const [operation] = extractLaundryKitWebhookOperations(payload);
    const customer = customerFromLaundryKitWebhook(payload, operation);

    expect(customer).toEqual(
      expect.objectContaining({
        name: 'Gabi',
        cpf: '42016356863',
        phone: '5516994114973',
      }),
    );
  });
});
