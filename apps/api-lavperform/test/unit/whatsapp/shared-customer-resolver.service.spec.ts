import { SharedCustomerResolver } from 'src/whatsapp/application/shared-customer-resolver.service';

describe('SharedCustomerResolver', () => {
  const prisma: any = {
    customer: {
      findMany: jest.fn(),
    },
  };

  const instanceResolver: any = {
    resolveForCompany: jest.fn(),
    listGroupCompanyIds: jest.fn(),
  };

  let resolver: SharedCustomerResolver;

  beforeEach(() => {
    jest.clearAllMocks();
    resolver = new SharedCustomerResolver(prisma, instanceResolver);
  });

  it('returns the only matching customer in the group', async () => {
    instanceResolver.resolveForCompany.mockResolvedValue({
      role: 'owner',
      instance: { id: 'inst-1', companyId: 'owner-1' },
      ownerCompany: { id: 'owner-1', name: 'Dona' },
    });
    instanceResolver.listGroupCompanyIds.mockResolvedValue(['owner-1', 'store-2']);
    prisma.customer.findMany.mockResolvedValue([
      {
        id: 'c2',
        companyId: 'store-2',
        phone: '5511999990000',
        lastOrderDate: null,
        createdAt: new Date('2026-01-01'),
      },
    ]);

    const result = await resolver.resolveByPhone('owner-1', '11999990000');

    expect(result?.id).toBe('c2');
  });

  it('picks the customer with the most recent lastOrderDate', async () => {
    instanceResolver.resolveForCompany.mockResolvedValue({
      role: 'owner',
      instance: { id: 'inst-1', companyId: 'owner-1' },
      ownerCompany: { id: 'owner-1', name: 'Dona' },
    });
    instanceResolver.listGroupCompanyIds.mockResolvedValue(['owner-1', 'store-2']);
    prisma.customer.findMany.mockResolvedValue([
      {
        id: 'owner-customer',
        companyId: 'owner-1',
        phone: '5511999990000',
        lastOrderDate: new Date('2026-01-10'),
        createdAt: new Date('2025-01-01'),
      },
      {
        id: 'store-customer',
        companyId: 'store-2',
        phone: '5511999990000',
        lastOrderDate: new Date('2026-03-01'),
        createdAt: new Date('2025-06-01'),
      },
    ]);

    const result = await resolver.resolveByPhone('owner-1', '5511999990000');

    expect(result?.id).toBe('store-customer');
  });

  it('falls back to the owner customer when nobody has a purchase', async () => {
    instanceResolver.resolveForCompany.mockResolvedValue({
      role: 'owner',
      instance: { id: 'inst-1', companyId: 'owner-1' },
      ownerCompany: { id: 'owner-1', name: 'Dona' },
    });
    instanceResolver.listGroupCompanyIds.mockResolvedValue(['owner-1', 'store-2']);
    prisma.customer.findMany.mockResolvedValue([
      {
        id: 'store-customer',
        companyId: 'store-2',
        phone: '5511999990000',
        lastOrderDate: null,
        createdAt: new Date('2024-01-01'),
      },
      {
        id: 'owner-customer',
        companyId: 'owner-1',
        phone: '5511999990000',
        lastOrderDate: null,
        createdAt: new Date('2025-01-01'),
      },
    ]);

    const result = await resolver.resolveByPhone('owner-1', '5511999990000');

    expect(result?.id).toBe('owner-customer');
  });

  it('falls back to the oldest customer when the owner has no match and nobody purchased', async () => {
    instanceResolver.resolveForCompany.mockResolvedValue({
      role: 'owner',
      instance: { id: 'inst-1', companyId: 'owner-1' },
      ownerCompany: { id: 'owner-1', name: 'Dona' },
    });
    instanceResolver.listGroupCompanyIds.mockResolvedValue(['owner-1', 'store-2', 'store-3']);
    prisma.customer.findMany.mockResolvedValue([
      {
        id: 'newer',
        companyId: 'store-3',
        phone: '5511999990000',
        lastOrderDate: null,
        createdAt: new Date('2025-06-01'),
      },
      {
        id: 'older',
        companyId: 'store-2',
        phone: '5511999990000',
        lastOrderDate: null,
        createdAt: new Date('2024-01-01'),
      },
    ]);

    const result = await resolver.resolveByPhone('owner-1', '5511999990000');

    expect(result?.id).toBe('older');
  });
});
