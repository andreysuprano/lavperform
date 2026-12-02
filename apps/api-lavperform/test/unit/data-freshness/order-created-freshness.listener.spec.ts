import { OrderCreatedFreshnessListener } from 'src/data-freshness/listeners/order-created-freshness.listener';

describe('OrderCreatedFreshnessListener', () => {
  let freshness: { markReceived: jest.Mock; resolvePartnerIdForChannel: jest.Mock };
  let listener: OrderCreatedFreshnessListener;

  beforeEach(() => {
    freshness = {
      markReceived: jest.fn().mockResolvedValue(undefined),
      resolvePartnerIdForChannel: jest.fn().mockResolvedValue(null),
    };
    listener = new OrderCreatedFreshnessListener(freshness as any);
  });

  it('grava a chegada com empresa e parceiro', async () => {
    await listener.handle({ companyId: 'co1', partnerId: 'p1' });
    expect(freshness.markReceived).toHaveBeenCalledWith('co1', 'p1');
  });

  it('com partnerId não consulta o canal', async () => {
    await listener.handle({ companyId: 'co1', partnerId: 'p1', salesChannel: 'CICCLO' });
    expect(freshness.resolvePartnerIdForChannel).not.toHaveBeenCalled();
  });

  it('sem partnerId resolve o parceiro pelo canal da venda', async () => {
    freshness.resolvePartnerIdForChannel.mockResolvedValue('p-cicclo');
    await listener.handle({ companyId: 'co1', partnerId: null, salesChannel: 'CICCLO' });
    expect(freshness.resolvePartnerIdForChannel).toHaveBeenCalledWith('co1', 'CICCLO');
    expect(freshness.markReceived).toHaveBeenCalledWith('co1', 'p-cicclo');
  });

  it('sem partnerId grava como API aberta (null)', async () => {
    await listener.handle({ companyId: 'co1' });
    expect(freshness.markReceived).toHaveBeenCalledWith('co1', null);
  });

  it('não rejeita mesmo se markReceived rejeitar', async () => {
    freshness.markReceived.mockRejectedValue(new Error('boom'));
    await expect(listener.handle({ companyId: 'co1', partnerId: null })).resolves.toBeUndefined();
  });
});
