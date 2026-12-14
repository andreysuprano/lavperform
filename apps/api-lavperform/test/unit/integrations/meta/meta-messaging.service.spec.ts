import {
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { MetaTemplateStatus } from '@prisma/client';
import { MetaMessagingService } from 'src/integrations/meta/application/meta-messaging.service';

const readyIntegration = {
  status: 'ACTIVE',
  accessToken: 'token',
  phoneNumberId: 'pn-1',
  phoneNumberRegistered: true,
};

function metaAxiosError(code: number, message: string, subcode?: number) {
  return Object.assign(new Error('Request failed'), {
    response: {
      status: 400,
      data: { error: { code, message, error_subcode: subcode } },
    },
  });
}

function build(options: { integration?: object; template?: object | null } = {}) {
  const prisma = {
    metaIntegration: {
      findUnique: jest.fn().mockResolvedValue(options.integration ?? readyIntegration),
    },
    metaMessageTemplate: {
      findFirst: jest.fn().mockResolvedValue(options.template ?? null),
    },
  };
  const client = {
    sendTextMessage: jest.fn(),
    sendTemplateMessage: jest
      .fn()
      .mockResolvedValue({ messaging_product: 'whatsapp', messages: [{ id: 'wamid.1' }] }),
    uploadMediaFromUrl: jest.fn().mockResolvedValue({ id: 'media-1' }),
  };
  const paymentIssues = { report: jest.fn().mockResolvedValue(undefined) };
  const accessIssues = { reportIfAccessError: jest.fn().mockResolvedValue(undefined) };
  const service = new MetaMessagingService(
    prisma as never,
    client as never,
    paymentIssues as never,
    accessIssues as never,
  );
  return { service, client, paymentIssues, accessIssues };
}

const imageHeaderTemplate = (overrides: object = {}) => ({
  id: 'tpl-1',
  name: 'promo_lavagem',
  language: 'pt_BR',
  status: MetaTemplateStatus.APPROVED,
  components: [
    { type: 'HEADER', format: 'IMAGE' },
    { type: 'BODY', text: 'Oi' },
  ],
  headerMediaUrl: null,
  automaticCampaignCreative: null,
  ...overrides,
});

describe('MetaMessagingService', () => {
  it('não chama a Meta quando a integração foi desconectada', async () => {
    const { service, client } = build({
      integration: { ...readyIntegration, status: 'REVOKED' },
    });

    await expect(
      service.sendTextMessage('company-1', '5541999999999', 'oi'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(client.sendTextMessage).not.toHaveBeenCalled();
  });

  it('abre o alerta de acesso quando a Meta não reconhece mais a conta', async () => {
    const { service, client, accessIssues, paymentIssues } = build();
    const error = metaAxiosError(190, 'Error validating access token');
    client.sendTextMessage.mockRejectedValue(error);

    await expect(
      service.sendTextMessage('company-1', '5541999999999', 'oi'),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(accessIssues.reportIfAccessError).toHaveBeenCalledWith('company-1', error);
    expect(paymentIssues.report).not.toHaveBeenCalled();
  });

  describe('sendTestTemplateMessage com header IMAGE', () => {
    it('usa o headerMediaUrl do template quando não há criativo', async () => {
      const { service, client } = build({
        template: imageHeaderTemplate({ headerMediaUrl: 'https://cdn.test/promo.jpg' }),
      });

      await service.sendTestTemplateMessage('company-1', '5541999999999', 'tpl-1');

      expect(client.uploadMediaFromUrl).toHaveBeenCalledWith(
        'pn-1',
        'https://cdn.test/promo.jpg',
        'token',
      );
      expect(client.sendTemplateMessage).toHaveBeenCalledWith(
        'pn-1',
        '5541999999999',
        'promo_lavagem',
        'pt_BR',
        [{ type: 'header', parameters: [{ type: 'image', image: { id: 'media-1' } }] }],
        'token',
      );
    });

    it('prefere a imagem do criativo à do template', async () => {
      const { service, client } = build({
        template: imageHeaderTemplate({
          headerMediaUrl: 'https://cdn.test/antiga.jpg',
          automaticCampaignCreative: { imageUrls: ['https://cdn.test/nova.jpg'] },
        }),
      });

      await service.sendTestTemplateMessage('company-1', '5541999999999', 'tpl-1');

      expect(client.uploadMediaFromUrl).toHaveBeenCalledWith(
        'pn-1',
        'https://cdn.test/nova.jpg',
        'token',
      );
    });

    it('recusa antes de chamar a Meta quando não há imagem nenhuma', async () => {
      const { service, client } = build({ template: imageHeaderTemplate() });

      await expect(
        service.sendTestTemplateMessage('company-1', '5541999999999', 'tpl-1'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(client.sendTemplateMessage).not.toHaveBeenCalled();
    });
  });
});
