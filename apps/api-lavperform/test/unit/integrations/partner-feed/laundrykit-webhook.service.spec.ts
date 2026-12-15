import { LaundryKitWebhookService } from 'src/integrations/partner-feed/laundrykit-webhook.service';

const TOTEM_SALE = {
  body: {
    opList: [
      {
        OP_ID: 'T1797303795152_TOTEM_419367_0',
        PAYMENT_ID: 'T1797303795218_TOTEM_419367_PAY',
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
        },
        SOURCE: { ID: 'TOTEM_419367', TYPE: 'TOTEM' },
      },
    ],
  },
};

describe('LaundryKitWebhookService', () => {
  function harness() {
    const prisma = {
      digitalMenuIntegration: { findFirst: jest.fn() },
    };
    const webhooks = { create: jest.fn().mockResolvedValue({}) };
    const ingestion = {
      enqueue: jest.fn().mockResolvedValue({ status: 'queued', externalOrderId: 'x' }),
    };
    const service = new LaundryKitWebhookService(
      prisma as never,
      webhooks as never,
      ingestion as never,
    );
    return { prisma, webhooks, ingestion, service };
  }

  const integration = {
    companyId: 'company-1',
    merchantId: 'STORE_ID_728',
    active: true,
    partner: { id: 'partner-laundrykit' },
  };

  it('grava o payload e enfileira a secagem paga do totem', async () => {
    const { prisma, webhooks, ingestion, service } = harness();
    prisma.digitalMenuIntegration.findFirst.mockResolvedValue(integration);

    const result = await service.receive(TOTEM_SALE, 'company-1');

    expect(result).toEqual({ status: 'ok', queued: 1 });
    expect(webhooks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        companyId: 'company-1',
        partnerId: 'partner-laundrykit',
      }),
    );
    expect(ingestion.enqueue).toHaveBeenCalledWith(
      { apiKeyId: 'laundrykit-webhook', companyId: 'company-1' },
      expect.objectContaining({
        externalOrderId: 'T1797303795152_TOTEM_419367_0',
        total: 35,
        partnerId: 'partner-laundrykit',
        salesChannel: 'laundrykit_totem',
        customer: expect.objectContaining({ name: 'Cliente LaundryKit' }),
      }),
    );
  });

  it('grava a Gabi com CPF do Identifier e telefone do Cellphone', async () => {
    const { prisma, ingestion, service } = harness();
    prisma.digitalMenuIntegration.findFirst.mockResolvedValue({
      ...integration,
      merchantId: 'STORE_ID_535',
    });
    const payload = {
      body: {
        opList: [
          {
            ...TOTEM_SALE.body.opList[0],
            STORE_ID: 'STORE_ID_535',
            ACTION_DONE: false,
            USER_IDENTIFIER: '42016356863',
          },
        ],
        userClient: {
          USER_ID: 'e2481a0d-214d-434a-be4b-b5b56a1c237e_1780761756720',
          Details: {
            Cellphone: '16994114973',
            CellphoneCode: '55',
            Identifier: '42016356863',
            Name: 'Gabi',
          },
        },
      },
    };

    const result = await service.receive(payload, 'company-1');

    expect(result).toEqual({ status: 'ok', queued: 1 });
    expect(ingestion.enqueue).toHaveBeenCalledWith(
      { apiKeyId: 'laundrykit-webhook', companyId: 'company-1' },
      expect.objectContaining({
        status: 'closed',
        customer: {
          name: 'Gabi',
          phone: '5516994114973',
          cpf: '42016356863',
          email: undefined,
          birthDate: undefined,
        },
      }),
    );
  });

  it('encontra a empresa pelo STORE_ID quando a URL não traz companyId', async () => {
    const { prisma, ingestion, service } = harness();
    prisma.digitalMenuIntegration.findFirst.mockResolvedValue(integration);

    await service.receive(TOTEM_SALE);

    expect(prisma.digitalMenuIntegration.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ merchantId: 'STORE_ID_728' }),
      }),
    );
    expect(ingestion.enqueue).toHaveBeenCalled();
  });

  it('não cria pedido quando o pagamento não foi aprovado', async () => {
    const { prisma, ingestion, service } = harness();
    prisma.digitalMenuIntegration.findFirst.mockResolvedValue(integration);
    const pending = {
      body: {
        opList: [
          {
            ...TOTEM_SALE.body.opList[0],
            PAYMENT: { ...TOTEM_SALE.body.opList[0].PAYMENT, ACQUIRER_STATUS: false },
          },
        ],
      },
    };

    const result = await service.receive(pending, 'company-1');

    expect(result).toEqual({ status: 'ok', queued: 0 });
    expect(ingestion.enqueue).not.toHaveBeenCalled();
  });

  it('não cria pedido quando o STORE_ID não é o da empresa', async () => {
    const { prisma, ingestion, service } = harness();
    prisma.digitalMenuIntegration.findFirst.mockResolvedValue({
      ...integration,
      merchantId: 'STORE_ID_999',
    });

    const result = await service.receive(TOTEM_SALE, 'company-1');

    expect(result).toEqual({ status: 'ok', queued: 0 });
    expect(ingestion.enqueue).not.toHaveBeenCalled();
  });
});
