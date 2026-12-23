import { MessageStatus } from '@prisma/client';
import { CAMPAIGN_PAUSED_ABORT_ERROR } from 'src/automatic-campaign/automatic-campaign.constants';
import { MessageProcessor } from 'src/message-engine/processor/message-processor';

describe('MessageProcessor', () => {
  const prisma: any = {
    whatsappInstance: { findFirst: jest.fn() },
    message: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    campaignMetric: { updateMany: jest.fn() },
    customer: { updateMany: jest.fn() },
    automaticCampaign: { findUnique: jest.fn().mockResolvedValue(null) },
  };
  const whatsappService: any = {
    sendMessageWithImage: jest.fn(),
  };
  const instanceResolver: any = {
    resolveForCompany: jest.fn(),
  };
  const eventEmitter: any = {
    emit: jest.fn(),
  };
  const renitencyEvaluator: any = {
    shouldApplyRenitency: jest.fn().mockReturnValue(false),
    canContactCustomer: jest.fn().mockResolvedValue({ allowed: true }),
  };
  const slotRefill: any = {
    requestAfterAbort: jest.fn().mockResolvedValue(undefined),
  };
  const batch: any = {
    customerStillInBatch: jest.fn().mockResolvedValue(true),
    completeIfCovered: jest.fn().mockResolvedValue(false),
  };

  let processor: MessageProcessor;

  beforeEach(() => {
    jest.clearAllMocks();
    renitencyEvaluator.shouldApplyRenitency.mockReturnValue(false);
    renitencyEvaluator.canContactCustomer.mockResolvedValue({ allowed: true });
    slotRefill.requestAfterAbort.mockResolvedValue(undefined);
    batch.customerStillInBatch.mockResolvedValue(true);
    batch.completeIfCovered.mockResolvedValue(false);
    prisma.message.findUnique = jest.fn().mockResolvedValue({
      id: 'msg1',
      status: MessageStatus.PROCESSING,
      automaticCampaignId: 'ac1',
    });
    prisma.automaticCampaign.findUnique = jest.fn().mockResolvedValue({
      id: 'ac1',
      active: true,
      sendMode: 'CONTINUOUS',
    });
    instanceResolver.resolveForCompany = jest.fn().mockImplementation(async () => {
      const instance = await prisma.whatsappInstance.findFirst();
      return { role: instance ? 'owner' : 'none', instance };
    });
    processor = new MessageProcessor(
      prisma,
      whatsappService,
      instanceResolver,
      eventEmitter,
      renitencyEvaluator,
      slotRefill,
      batch,
    );
  });

  const baseJob = {
    data: {
      message: {
        id: 'msg1',
        phone: '5511999999999',
        messageText: 'Hello',
        mediaUrl: 'img.jpg',
        companyId: 'comp1',
        customerId: 'cust1',
        channel: 'WHATSAPP_WEB',
        campaignId: 'camp1',
        automaticCampaignId: 'ac1',
        weatherAlertHistoryId: null,
      },
      customer: { id: 'cust1', companyId: 'comp1' },
      campaign: { id: 'camp1' },
      automaticCampaign: { id: 'ac1' },
    },
  } as any;

  it('sends message and updates metrics/customer on success', async () => {
    prisma.message.findUnique = jest.fn().mockResolvedValue({
      id: 'msg1',
      status: MessageStatus.PROCESSING,
      automaticCampaignId: 'ac1',
    });
    prisma.automaticCampaign.findUnique = jest.fn().mockResolvedValue({
      id: 'ac1',
      active: true,
      sendMode: 'CONTINUOUS',
    });
    prisma.whatsappInstance.findFirst = jest.fn().mockResolvedValue({ name: 'instance', token: 'instance-token' });
    whatsappService.sendMessageWithImage = jest.fn().mockResolvedValue(undefined);
    prisma.message.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.campaignMetric.updateMany = jest.fn().mockResolvedValue({});
    prisma.customer.updateMany = jest.fn().mockResolvedValue({});

    await processor.process(baseJob);

    expect(whatsappService.sendMessageWithImage).toHaveBeenCalledWith(
      '5511999999999',
      'Hello',
      'img.jpg',
      'instance-token',
    );
    expect(prisma.message.updateMany).toHaveBeenCalledWith({
      where: { id: 'msg1', status: MessageStatus.PROCESSING },
      data: expect.objectContaining({ status: MessageStatus.SENT, attempts: 1 }),
    });
    expect(prisma.campaignMetric.updateMany).toHaveBeenCalledWith({
      where: { automaticCampaignId: 'ac1' },
      data: { messagesSent: { increment: 1 } },
    });
    expect(prisma.customer.updateMany).toHaveBeenCalledWith({
      where: { id: 'cust1' },
      data: { lastContactDate: expect.any(Date) },
    });
  });

  it('updates campaign metrics when no automatic campaign', async () => {
    prisma.message.findUnique = jest.fn().mockResolvedValue({
      id: 'msg1',
      status: MessageStatus.PROCESSING,
      automaticCampaignId: null,
    });
    prisma.whatsappInstance.findFirst = jest.fn().mockResolvedValue({ name: 'instance' });
    whatsappService.sendMessageWithImage = jest.fn().mockResolvedValue(undefined);
    prisma.message.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.campaignMetric.updateMany = jest.fn().mockResolvedValue({});
    prisma.customer.updateMany = jest.fn().mockResolvedValue({});

    await processor.process({
      data: {
        ...baseJob.data,
        message: { ...baseJob.data.message, automaticCampaignId: undefined },
      },
    } as any);

    expect(prisma.campaignMetric.updateMany).toHaveBeenCalledWith({
      where: { campaignId: 'camp1' },
      data: { messagesSent: { increment: 1 } },
    });
  });

  it('marks message as error and increments error metrics on failure', async () => {
    prisma.message.findUnique = jest.fn().mockResolvedValue({
      id: 'msg1',
      status: MessageStatus.PROCESSING,
      automaticCampaignId: null,
    });
    prisma.whatsappInstance.findFirst = jest.fn().mockResolvedValue(null); // triggers error
    prisma.message.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.campaignMetric.updateMany = jest.fn().mockResolvedValue({});

    await processor.process({
      data: {
        ...baseJob.data,
        message: { ...baseJob.data.message, automaticCampaignId: undefined },
      },
    } as any);

    expect(prisma.message.updateMany).toHaveBeenCalledWith({
      where: { id: 'msg1', status: MessageStatus.PROCESSING },
      data: expect.objectContaining({ status: MessageStatus.ERROR, error: expect.any(String) }),
    });
    expect(prisma.campaignMetric.updateMany).toHaveBeenCalledWith({
      where: { campaignId: 'camp1' },
      data: { messagesError: { increment: 1 } },
    });
  });

  it('increments automatic campaign error metrics when media is missing', async () => {
    prisma.whatsappInstance.findFirst = jest.fn().mockResolvedValue({ name: 'instance' });
    prisma.message.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.campaignMetric.updateMany = jest.fn().mockResolvedValue({});

    await processor.process({
      data: {
        ...baseJob.data,
        message: { ...baseJob.data.message, mediaUrl: undefined },
      },
    } as any);

    expect(prisma.campaignMetric.updateMany).toHaveBeenCalledWith({
      where: { automaticCampaignId: 'ac1' },
      data: { messagesError: { increment: 1 } },
    });
  });

  it('handles sendMessage failure with automatic campaign metrics', async () => {
    prisma.whatsappInstance.findFirst = jest.fn().mockResolvedValue({ name: 'instance' });
    whatsappService.sendMessageWithImage = jest.fn().mockRejectedValue(new Error('send-fail'));
    prisma.message.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.campaignMetric.updateMany = jest.fn().mockResolvedValue({});

    await processor.process(baseJob as any);

    expect(prisma.campaignMetric.updateMany).toHaveBeenCalledWith({
      where: { automaticCampaignId: 'ac1' },
      data: { messagesError: { increment: 1 } },
    });
  });

  it('invalidates customer whatsapp flag on definitive send failure', async () => {
    prisma.whatsappInstance.findFirst = jest.fn().mockResolvedValue({ name: 'instance', token: 'tok' });
    whatsappService.sendMessageWithImage = jest.fn().mockRejectedValue(
      new Error(
        'Erro ao enviar mensagem com imagem: the number 5522992519387@s.whatsapp.net is not on WhatsApp',
      ),
    );
    prisma.message.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.campaignMetric.updateMany = jest.fn().mockResolvedValue({});
    prisma.customer.updateMany = jest.fn().mockResolvedValue({ count: 1 });

    await processor.process(baseJob as any);

    expect(prisma.customer.updateMany).toHaveBeenCalledWith({
      where: { id: 'cust1', companyId: 'comp1' },
      data: {
        whatsappVerified: false,
        whatsappVerifiedAt: expect.any(Date),
      },
    });
  });

  it('does not mark ERROR or increment metrics when message was aborted before error update', async () => {
    prisma.whatsappInstance.findFirst = jest.fn().mockResolvedValue({ name: 'instance', token: 'instance-token' });
    whatsappService.sendMessageWithImage = jest.fn().mockRejectedValue(new Error('send-fail'));
    prisma.message.updateMany = jest.fn().mockResolvedValue({ count: 0 });
    prisma.campaignMetric.updateMany = jest.fn().mockResolvedValue({});

    await processor.process(baseJob);

    expect(prisma.message.updateMany).toHaveBeenCalledWith({
      where: { id: 'msg1', status: MessageStatus.PROCESSING },
      data: expect.objectContaining({ status: MessageStatus.ERROR }),
    });
    expect(prisma.campaignMetric.updateMany).not.toHaveBeenCalled();
  });

  it('aborts message when renitency blocks an automatic campaign message', async () => {
    renitencyEvaluator.shouldApplyRenitency.mockReturnValue(true);
    renitencyEvaluator.canContactCustomer.mockResolvedValue({
      allowed: false,
      reason: 'RENITENCY_BLOCKED: teste',
    });
    prisma.message.update = jest.fn().mockResolvedValue({});

    await processor.process(baseJob);

    expect(prisma.message.update).toHaveBeenCalledWith({
      where: { id: 'msg1' },
      data: expect.objectContaining({ status: MessageStatus.ABORTED, error: 'RENITENCY_BLOCKED: teste' }),
    });
    expect(whatsappService.sendMessageWithImage).not.toHaveBeenCalled();
  });

  it('skips renitency check for manual campaign messages', async () => {
    prisma.message.findUnique = jest.fn().mockResolvedValue({
      id: 'msg1',
      status: MessageStatus.PROCESSING,
      automaticCampaignId: null,
    });
    renitencyEvaluator.shouldApplyRenitency.mockReturnValue(false);
    prisma.whatsappInstance.findFirst = jest.fn().mockResolvedValue({ name: 'instance', token: 'tok' });
    whatsappService.sendMessageWithImage = jest.fn().mockResolvedValue(undefined);
    prisma.message.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.campaignMetric.updateMany = jest.fn().mockResolvedValue({});
    prisma.customer.updateMany = jest.fn().mockResolvedValue({});

    const manualJob = {
      data: {
        ...baseJob.data,
        message: { ...baseJob.data.message, automaticCampaignId: null },
      },
    } as any;

    await processor.process(manualJob);

    expect(renitencyEvaluator.canContactCustomer).not.toHaveBeenCalled();
    expect(whatsappService.sendMessageWithImage).toHaveBeenCalled();
  });

  it('does not send when message is no longer PROCESSING', async () => {
    prisma.message.findUnique = jest.fn().mockResolvedValue({
      id: 'msg1',
      status: MessageStatus.ABORTED,
      automaticCampaignId: 'ac1',
    });
    prisma.whatsappInstance.findFirst = jest.fn().mockResolvedValue({ name: 'instance', token: 'instance-token' });
    whatsappService.sendMessageWithImage = jest.fn().mockResolvedValue(undefined);
    prisma.message.update = jest.fn().mockResolvedValue({});

    await processor.process(baseJob);

    expect(whatsappService.sendMessageWithImage).not.toHaveBeenCalled();
    expect(prisma.message.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: MessageStatus.SENT }),
      }),
    );
  });

  it('aborts without sending when campaign is inactive', async () => {
    prisma.message.findUnique = jest.fn().mockResolvedValue({
      id: 'msg1',
      status: MessageStatus.PROCESSING,
      automaticCampaignId: 'ac1',
    });
    prisma.automaticCampaign.findUnique = jest.fn().mockResolvedValue({
      id: 'ac1',
      active: false,
    });
    prisma.message.update = jest.fn().mockResolvedValue({});

    await processor.process(baseJob);

    expect(whatsappService.sendMessageWithImage).not.toHaveBeenCalled();
    expect(prisma.message.update).toHaveBeenCalledWith({
      where: { id: 'msg1' },
      data: {
        status: MessageStatus.ABORTED,
        error: CAMPAIGN_PAUSED_ABORT_ERROR,
      },
    });
  });

  it('does not mark SENT or increment metrics when message was aborted after send', async () => {
    prisma.whatsappInstance.findFirst = jest.fn().mockResolvedValue({ name: 'instance', token: 'instance-token' });
    whatsappService.sendMessageWithImage = jest.fn().mockResolvedValue(undefined);
    prisma.message.updateMany = jest.fn().mockResolvedValue({ count: 0 });
    prisma.campaignMetric.updateMany = jest.fn().mockResolvedValue({});
    prisma.customer.updateMany = jest.fn().mockResolvedValue({});

    await processor.process(baseJob);

    expect(whatsappService.sendMessageWithImage).toHaveBeenCalled();
    expect(prisma.message.updateMany).toHaveBeenCalledWith({
      where: { id: 'msg1', status: MessageStatus.PROCESSING },
      data: expect.objectContaining({ status: MessageStatus.SENT }),
    });
    expect(prisma.campaignMetric.updateMany).not.toHaveBeenCalled();
    expect(prisma.customer.updateMany).not.toHaveBeenCalled();
  });

  it('sends automatic campaign messages without a cross-campaign daily identity lock', async () => {
    prisma.whatsappInstance.findFirst = jest.fn().mockResolvedValue({ name: 'instance', token: 'tok' });
    whatsappService.sendMessageWithImage = jest.fn().mockResolvedValue(undefined);
    prisma.message.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.campaignMetric.updateMany = jest.fn().mockResolvedValue({});
    prisma.customer.updateMany = jest.fn().mockResolvedValue({});

    await processor.process(baseJob);

    expect(whatsappService.sendMessageWithImage).toHaveBeenCalled();
    expect(slotRefill.requestAfterAbort).not.toHaveBeenCalled();
  });

  it('requests refill when renitency aborts without reschedule', async () => {
    renitencyEvaluator.shouldApplyRenitency.mockReturnValue(true);
    renitencyEvaluator.canContactCustomer.mockResolvedValue({
      allowed: false,
      reason: 'RENITENCY_BLOCKED: teste',
    });
    prisma.message.update = jest.fn().mockResolvedValue({});

    await processor.process(baseJob);

    expect(slotRefill.requestAfterAbort).toHaveBeenCalledWith({
      automaticCampaignId: 'ac1',
      abortedMessageId: 'msg1',
      reason: 'RENITENCY_BLOCKED: teste',
    });
  });

  it('does not request refill when campaign is inactive', async () => {
    prisma.automaticCampaign.findUnique.mockResolvedValue({ id: 'ac1', active: false });
    prisma.message.update = jest.fn().mockResolvedValue({});

    await processor.process(baseJob);

    expect(slotRefill.requestAfterAbort).not.toHaveBeenCalled();
  });

  it('does not request refill when renitency only reschedules', async () => {
    renitencyEvaluator.shouldApplyRenitency.mockReturnValue(true);
    renitencyEvaluator.canContactCustomer.mockResolvedValue({
      allowed: false,
      reason: 'RENITENCY_BLOCKED: teste',
      nextEligibleAt: new Date('2024-01-05T12:00:00.000Z'),
    });
    prisma.message.update = jest.fn().mockResolvedValue({});

    await processor.process(baseJob);

    expect(slotRefill.requestAfterAbort).not.toHaveBeenCalled();
  });

  it('sends messages without automaticCampaignId', async () => {
    prisma.message.findUnique = jest.fn().mockResolvedValue({
      id: 'msg1',
      status: MessageStatus.PROCESSING,
      automaticCampaignId: null,
    });
    prisma.whatsappInstance.findFirst = jest.fn().mockResolvedValue({ name: 'instance', token: 'tok' });
    whatsappService.sendMessageWithImage = jest.fn().mockResolvedValue(undefined);
    prisma.message.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.campaignMetric.updateMany = jest.fn().mockResolvedValue({});
    prisma.customer.updateMany = jest.fn().mockResolvedValue({});

    const manualJob = {
      data: {
        ...baseJob.data,
        message: { ...baseJob.data.message, automaticCampaignId: null },
      },
    } as any;

    await processor.process(manualJob);

    expect(whatsappService.sendMessageWithImage).toHaveBeenCalled();
  });

  it('aborts before WhatsApp when the customer left a cover-batch', async () => {
    prisma.automaticCampaign.findUnique.mockResolvedValue({
      id: 'ac1',
      active: true,
      sendMode: 'COVER_BATCH',
      batchSnapshottedAt: new Date('2026-09-28T12:00:00.000Z'),
    });
    batch.customerStillInBatch.mockResolvedValue(false);
    await processor.process(baseJob);
    expect(whatsappService.sendMessageWithImage).not.toHaveBeenCalled();
    expect(prisma.message.update).toHaveBeenCalledWith({
      where: { id: 'msg1' },
      data: {
        status: MessageStatus.ABORTED,
        error: 'Cliente saiu da leva da campanha',
      },
    });
    expect(slotRefill.requestAfterAbort).toHaveBeenCalledWith({
      automaticCampaignId: 'ac1',
      abortedMessageId: 'msg1',
      reason: 'Cliente saiu da leva da campanha',
    });
  });

  it('sends a queued message when the cover batch is not snapshotted yet', async () => {
    prisma.automaticCampaign.findUnique.mockResolvedValue({
      id: 'ac1',
      active: true,
      sendMode: 'COVER_BATCH',
      batchSnapshottedAt: null,
    });
    batch.customerStillInBatch.mockResolvedValue(false);
    prisma.whatsappInstance.findFirst.mockResolvedValue({ name: 'instance', token: 'instance-token' });
    whatsappService.sendMessageWithImage.mockResolvedValue(undefined);
    prisma.message.updateMany.mockResolvedValue({ count: 1 });
    prisma.campaignMetric.updateMany.mockResolvedValue({});
    prisma.customer.updateMany.mockResolvedValue({});
    await processor.process(baseJob);
    expect(whatsappService.sendMessageWithImage).toHaveBeenCalled();
    expect(prisma.message.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ error: 'Cliente saiu da leva da campanha' }),
      }),
    );
  });

  it('asks the batch service to complete after a successful automatic send', async () => {
    prisma.automaticCampaign.findUnique.mockResolvedValue({
      id: 'ac1',
      active: true,
      sendMode: 'COVER_BATCH',
    });
    batch.customerStillInBatch.mockResolvedValue(true);
    prisma.whatsappInstance.findFirst.mockResolvedValue({ name: 'instance', token: 'instance-token' });
    whatsappService.sendMessageWithImage.mockResolvedValue(undefined);
    prisma.message.updateMany.mockResolvedValue({ count: 1 });
    prisma.campaignMetric.updateMany.mockResolvedValue({});
    prisma.customer.updateMany.mockResolvedValue({});
    await processor.process(baseJob);
    expect(batch.completeIfCovered).toHaveBeenCalledWith('ac1');
  });
});
