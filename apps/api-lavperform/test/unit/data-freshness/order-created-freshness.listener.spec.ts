import { OrderCreatedFreshnessListener } from 'src/data-freshness/listeners/order-created-freshness.listener';

describe('OrderCreatedFreshnessListener', () => {
  let freshness: { markReceived: jest.Mock };
  let listener: OrderCreatedFreshnessListener;

  beforeEach(() => {
    freshness = { markReceived: jest.fn().mockResolvedValue(undefined) };
    listener = new OrderCreatedFreshnessListener(freshness as any);
  });

  it('grava a chegada com empresa e parceiro', async () => {
    await listener.handle({ companyId: 'co1', partnerId: 'p1' });
    expect(freshness.markReceived).toHaveBeenCalledWith('co1', 'p1');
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
